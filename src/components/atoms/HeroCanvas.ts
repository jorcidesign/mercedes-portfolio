import { BasePage } from '../BasePage';

interface TextureEntry {
  texture: WebGLTexture;
  aspect: number;
}

interface GlState {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  buffer: WebGLBuffer;
  progressLoc: WebGLUniformLocation | null;
  ratioLoc: WebGLUniformLocation | null;
}

const DISPLACEMENT_MAP =
  'https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?auto=format&fit=crop&w=800&q=80';
const SLIDE_INTERVAL_MS = 5000;
const PROGRESS_SPEED = 0.00042;

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform sampler2D u_texture1;
  uniform sampler2D u_texture2;
  uniform sampler2D u_disp;
  uniform float u_progress;
  uniform vec2 u_ratio;

  void main() {
    vec2 uv = (v_uv - 0.5) * u_ratio + 0.5;
    vec4 disp = texture2D(u_disp, uv);
    float intensity = 0.3;
    float displacement = (disp.r - 0.5) * intensity;
    vec2 uv1 = uv + vec2(displacement * u_progress, 0.0);
    vec2 uv2 = uv + vec2(displacement * (u_progress - 1.0), 0.0);
    vec4 t1 = texture2D(u_texture1, uv1);
    vec4 t2 = texture2D(u_texture2, uv2);
    gl_FragColor = mix(t1, t2, u_progress);
  }
`;

const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clampDpr = (): number => Math.min(2, Math.max(1, window.devicePixelRatio || 1));

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/** `<c-hero-canvas>`: WebGL displacement slideshow. Fully released on disconnect. */
export class HeroCanvas extends BasePage {
  /** Resolves when textures are loaded (or WebGL is unavailable). */
  readonly ready: Promise<void>;
  private resolveReady: () => void = () => {};

  private canvas: HTMLCanvasElement | null = null;
  private state: GlState | null = null;
  private slides: TextureEntry[] = [];
  private blackTexture: WebGLTexture | null = null;
  private dispTexture: WebGLTexture | null = null;

  private rafId = 0;
  private intervalId = 0;
  private destroyed = false;
  private waitingForIntro = true;
  private introReveal = false;
  private resolveFadeIn: (() => void) | null = null;
  private currentIndex = 0;
  private nextIndex = 1;
  private progress = 0;
  private transitioning = false;
  private lastTime = 0;

  constructor() {
    super();
    this.ready = new Promise<void>((resolve) => {
      this.resolveReady = resolve;
    });
  }

  protected override onEnter(): void {
    this.addCleanup(() => this.release());
    this.canvas = this.querySelector('canvas');
    const gl = this.canvas?.getContext('webgl') ?? null;
    if (!this.canvas || !gl) {
      this.resolveReady();
      return;
    }

    const state = this.setupWebGL(gl);
    if (!state) {
      this.resolveReady();
      return;
    }
    this.state = state;
    this.blackTexture = this.createSolidTexture(gl, 0, 0, 0, 255);
    void this.loadAll(gl).then(() => {
      if (!this.destroyed) {
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this.render);
      }
      this.resolveReady();
    });
  }

  /** Fades from black into the first slide, then starts the slideshow. */
  async playFadeIn(): Promise<void> {
    await this.ready;
    if (this.destroyed || !this.state || this.slides.length === 0) return;
    await new Promise<void>((resolve) => {
      this.resolveFadeIn = resolve;
      this.waitingForIntro = false;
      this.introReveal = true;
      this.progress = 0;
      this.lastTime = performance.now();
    });
  }

  private readImages(): string[] {
    try {
      const parsed: unknown = JSON.parse(this.dataset.images ?? '[]');
      return isStringArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private setupWebGL(gl: WebGLRenderingContext): GlState | null {
    const vertex = this.compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = this.compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    if (!vertex || !fragment || !program || !buffer) return null;

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const positionLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    gl.uniform1i(gl.getUniformLocation(program, 'u_texture1'), 0);
    gl.uniform1i(gl.getUniformLocation(program, 'u_texture2'), 1);
    gl.uniform1i(gl.getUniformLocation(program, 'u_disp'), 2);

    return {
      gl,
      program,
      buffer,
      progressLoc: gl.getUniformLocation(program, 'u_progress'),
      ratioLoc: gl.getUniformLocation(program, 'u_ratio'),
    };
  }

  private compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private createSolidTexture(gl: WebGLRenderingContext, r: number, g: number, b: number, a: number): WebGLTexture | null {
    const texture = gl.createTexture();
    if (!texture) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
    return texture;
  }

  private async loadAll(gl: WebGLRenderingContext): Promise<void> {
    const urls = this.readImages();
    const loaded = await Promise.all([...urls, DISPLACEMENT_MAP].map((url) => this.loadTexture(gl, url)));
    if (this.destroyed) {
      loaded.forEach((entry) => entry && gl.deleteTexture(entry.texture));
      return;
    }
    const entries = loaded.filter((entry): entry is TextureEntry => entry !== null);
    // The displacement map is always last; if it failed, fall back to a flat map.
    const disp = loaded[loaded.length - 1] ?? null;
    this.dispTexture = disp ? disp.texture : this.createSolidTexture(gl, 128, 128, 128, 255);
    this.slides = entries.filter((entry) => entry !== disp);
  }

  private loadTexture(gl: WebGLRenderingContext, url: string): Promise<TextureEntry | null> {
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        const texture = gl.createTexture();
        if (!texture || this.destroyed) {
          if (texture) gl.deleteTexture(texture);
          resolve(null);
          return;
        }
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        resolve({ texture, aspect: image.width / image.height });
      };
      image.onerror = () => resolve(null);
      image.src = url;
    });
  }

  private computeRatio(gl: WebGLRenderingContext, imageAspect: number): [number, number] {
    const canvasAspect = gl.canvas.width / gl.canvas.height;
    return canvasAspect > imageAspect ? [1, imageAspect / canvasAspect] : [canvasAspect / imageAspect, 1];
  }

  private startTransition(): void {
    if (this.transitioning || this.slides.length < 2) return;
    this.transitioning = true;
    this.nextIndex = (this.currentIndex + 1) % this.slides.length;
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;
    const dpr = clampDpr();
    const width = Math.floor(this.clientWidth * dpr);
    const height = Math.floor(this.clientHeight * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  private render = (time: number): void => {
    const state = this.state;
    const first = this.slides[0];
    if (this.destroyed || !state || !first) return;
    const { gl } = state;

    this.resizeCanvas();
    const delta = time - this.lastTime;
    this.lastTime = time;

    if (this.introReveal || this.transitioning) {
      this.progress += delta * PROGRESS_SPEED;
      if (this.progress >= 1) {
        this.progress = 0;
        if (this.introReveal) {
          this.introReveal = false;
          this.currentIndex = 0;
          this.resolveFadeIn?.();
          this.resolveFadeIn = null;
          if (this.slides.length > 1) {
            this.intervalId = window.setInterval(() => this.startTransition(), SLIDE_INTERVAL_MS);
          }
        } else {
          this.currentIndex = this.nextIndex;
          this.transitioning = false;
        }
      }
    }

    const eased = easeInOutCubic(Math.min(this.progress, 1));
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

    let ratioX = 1;
    let ratioY = 1;
    const current = this.slides[this.currentIndex] ?? first;
    const next = this.slides[this.nextIndex] ?? current;
    if (this.introReveal) {
      const [tx, ty] = this.computeRatio(gl, first.aspect);
      ratioX = 1 + (tx - 1) * eased;
      ratioY = 1 + (ty - 1) * eased;
    } else if (!this.waitingForIntro) {
      const [ax, ay] = this.computeRatio(gl, current.aspect);
      const [bx, by] = this.computeRatio(gl, next.aspect);
      ratioX = ax + (bx - ax) * eased;
      ratioY = ay + (by - ay) * eased;
    }

    gl.uniform2f(state.ratioLoc, ratioX, ratioY);
    gl.uniform1f(state.progressLoc, eased);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.waitingForIntro || this.introReveal ? this.blackTexture : current.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.waitingForIntro ? this.blackTexture : this.introReveal ? first.texture : next.texture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.dispTexture);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.rafId = requestAnimationFrame(this.render);
  };

  /** Releases rAF, timers, textures, buffer, program and the GL context. */
  private release(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.clearInterval(this.intervalId);
    this.resolveFadeIn?.();
    this.resolveFadeIn = null;
    this.resolveReady();

    const state = this.state;
    if (!state) return;
    const { gl, program, buffer } = state;
    this.slides.forEach((entry) => gl.deleteTexture(entry.texture));
    if (this.dispTexture) gl.deleteTexture(this.dispTexture);
    if (this.blackTexture) gl.deleteTexture(this.blackTexture);
    gl.deleteBuffer(buffer);
    gl.getAttachedShaders(program)?.forEach((shader) => {
      gl.detachShader(program, shader);
      gl.deleteShader(shader);
    });
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    this.slides = [];
    this.dispTexture = null;
    this.blackTexture = null;
    this.state = null;
  }
}

if (!customElements.get('c-hero-canvas')) customElements.define('c-hero-canvas', HeroCanvas);
