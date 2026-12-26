/**
 * Subtle liquid ripple + chromatic shift over a photo on hover (desktop only,
 * loaded with `import()`). The real <img> stays in place: a single shared
 * WebGL canvas is laid over the hovered frame and released on page swaps.
 */
import { Mesh, Program, Renderer, Texture, Triangle } from 'ogl';
import { CONTENT_REPLACE_EVENT } from '@core/events';

const TARGET_SELECTOR = '.o-hero-main__photo, .m-work-card__media';

const vertex = /* glsl */ `
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - uv.y);
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uTexture;
  uniform vec2 uBoxOffset;
  uniform vec2 uBoxSize;
  uniform vec2 uCover;
  uniform vec2 uMouse;
  uniform float uAspect;
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;

  // Frame coordinates -> texture coordinates (same crop as the <img> underneath).
  vec2 toTexture(vec2 p) {
    vec2 box = (p - uBoxOffset) / uBoxSize;
    vec2 uv = (box - 0.5) * uCover + 0.5;
    return vec2(uv.x, 1.0 - uv.y);
  }

  void main() {
    vec2 toMouse = (vUv - uMouse) * vec2(uAspect, 1.0);
    float dist = length(toMouse);
    float falloff = exp(-dist * 5.0) * uStrength;
    float wave = sin(dist * 34.0 - uTime * 4.0) * falloff;
    vec2 dir = dist > 0.0001 ? toMouse / dist : vec2(0.0);
    vec2 p = vUv + dir * wave * 0.012;
    vec2 shift = dir * falloff * 0.004;

    float r = texture2D(uTexture, toTexture(p + shift)).r;
    float g = texture2D(uTexture, toTexture(p)).g;
    float b = texture2D(uTexture, toTexture(p - shift)).b;
    gl_FragColor = vec4(r, g, b, 1.0);
  }
`;

interface Uniforms {
  uTexture: { value: Texture };
  uBoxOffset: { value: [number, number] };
  uBoxSize: { value: [number, number] };
  uCover: { value: [number, number] };
  uMouse: { value: [number, number] };
  uAspect: { value: number };
  uTime: { value: number };
  uStrength: { value: number };
}

interface Stage {
  renderer: Renderer;
  mesh: Mesh;
  uniforms: Uniforms;
}

let stage: Stage | null = null;
let target: Element | null = null;
let frame: HTMLElement | null = null;
let img: HTMLImageElement | null = null;
let rafId = 0;
let strength = 0;
let hovering = false;
let pointer = { x: 0, y: 0 };
/** Bumped on every attach/detach so late texture loads are discarded. */
let generation = 0;
const failedSources = new Set<string>();

function createStage(): Stage | null {
  try {
    const renderer = new Renderer({
      dpr: Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
      alpha: true,
      antialias: false,
    });
    const gl = renderer.gl;
    const uniforms: Uniforms = {
      uTexture: { value: new Texture(gl, { generateMipmaps: false }) },
      uBoxOffset: { value: [0, 0] },
      uBoxSize: { value: [1, 1] },
      uCover: { value: [1, 1] },
      uMouse: { value: [0.5, 0.5] },
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uStrength: { value: 0 },
    };
    const program = new Program(gl, { vertex, fragment, uniforms: { ...uniforms } });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    Object.assign(gl.canvas.style, { position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0' });
    gl.canvas.setAttribute('aria-hidden', 'true');
    return { renderer, mesh, uniforms };
  } catch {
    return null; // No WebGL: the plain image remains.
  }
}

function detach(): void {
  generation += 1;
  cancelAnimationFrame(rafId);
  rafId = 0;
  stage?.renderer.gl.canvas.remove();
  target = null;
  frame = null;
  img = null;
  strength = 0;
}

/** Releases the WebGL context (the next hover creates a new one). */
function release(): void {
  detach();
  stage?.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
  stage = null;
}

function attach(next: Element): void {
  detach();
  const nextFrame = next.querySelector<HTMLElement>('.a-image-reveal__frame');
  const nextImg = nextFrame?.querySelector('img') ?? null;
  const src = nextImg?.currentSrc;
  if (!nextFrame || !nextImg || !src || failedSources.has(src)) return;

  stage ??= createStage();
  if (!stage) return;
  target = next;
  frame = nextFrame;
  img = nextImg;

  const ticket = generation;
  const source = new Image();
  source.crossOrigin = 'anonymous';
  source.onload = () => {
    if (ticket !== generation || !stage || !frame) return;
    const gl = stage.renderer.gl;
    stage.uniforms.uTexture.value.image = source;
    stage.uniforms.uTexture.value.needsUpdate = true;
    frame.appendChild(gl.canvas);
    rafId = requestAnimationFrame(render);
  };
  // CORS or network failure: stay silent and keep the HTML image.
  source.onerror = () => {
    failedSources.add(src);
  };
  source.src = src;
}

function render(time: number): void {
  if (!stage || !frame || !img) return;
  strength += ((hovering ? 1 : 0) - strength) * 0.08;
  if (!hovering && strength < 0.01) {
    detach();
    return;
  }

  const { renderer, mesh, uniforms } = stage;
  const frameRect = frame.getBoundingClientRect();
  const imgRect = img.getBoundingClientRect();
  if (frameRect.width === 0 || frameRect.height === 0) return;
  renderer.setSize(frameRect.width, frameRect.height);

  const boxAspect = imgRect.width / imgRect.height;
  const imageAspect = img.naturalWidth / img.naturalHeight || boxAspect;
  uniforms.uBoxOffset.value = [
    (imgRect.left - frameRect.left) / frameRect.width,
    (imgRect.top - frameRect.top) / frameRect.height,
  ];
  uniforms.uBoxSize.value = [imgRect.width / frameRect.width, imgRect.height / frameRect.height];
  uniforms.uCover.value = boxAspect > imageAspect ? [1, imageAspect / boxAspect] : [boxAspect / imageAspect, 1];
  uniforms.uMouse.value = [(pointer.x - frameRect.left) / frameRect.width, (pointer.y - frameRect.top) / frameRect.height];
  uniforms.uAspect.value = frameRect.width / frameRect.height;
  uniforms.uTime.value = time / 1000;
  uniforms.uStrength.value = strength;

  renderer.gl.canvas.style.opacity = String(strength);
  renderer.render({ scene: mesh });
  rafId = requestAnimationFrame(render);
}

let started = false;

/** Delegated listeners, so it keeps working across Swup page swaps. */
export function initHoverDistortion(): void {
  if (started) return;
  started = true;

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
    const next = e.target.closest(TARGET_SELECTOR);
    if (!next) return;
    pointer = { x: e.clientX, y: e.clientY };
    hovering = true;
    if (next !== target) attach(next);
  });
  document.addEventListener('pointerout', (e) => {
    if (!target) return;
    if (e.relatedTarget instanceof Node && target.contains(e.relatedTarget)) return;
    hovering = false;
  });
  document.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.addEventListener(CONTENT_REPLACE_EVENT, release);
}
