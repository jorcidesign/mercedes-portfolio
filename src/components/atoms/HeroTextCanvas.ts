import { BasePage } from '../BasePage';
import { HERO_TEXT_PATHS, HERO_TEXT_VIEWBOX } from './HeroTextCanvas.data';

interface Segment {
  path: Path2D;
  length: number;
}

const DURATION_MS = 3000;
const SVG_NS = 'http://www.w3.org/2000/svg';
const TOKEN_REGEX = /([MLCQZlcqz])([^MLCQZlcqz]*)/g;

const easeOutExpo = (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
const clampDpr = (): number => Math.min(2, Math.max(1, window.devicePixelRatio || 1));

/** Splits an SVG path into one sub-path per vertex so each can be stroked separately. */
function splitPath(d: string): string[] {
  const results: string[] = [];
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  for (const match of d.matchAll(TOKEN_REGEX)) {
    const cmd = match[1] ?? '';
    const raw = (match[2] ?? '').trim();
    const a = raw.length > 0 ? raw.split(/[\s,]+/).filter(Boolean).map(Number) : [];
    const n = (i: number): number => a[i] ?? 0;

    if (cmd === 'M') {
      curX = n(0);
      curY = n(1);
      startX = curX;
      startY = curY;
      for (let j = 2; j < a.length; j += 2) {
        results.push(`M${curX},${curY}L${n(j)},${n(j + 1)}`);
        curX = n(j);
        curY = n(j + 1);
      }
    } else if (cmd === 'm') {
      curX += n(0);
      curY += n(1);
      startX = curX;
      startY = curY;
    } else if (cmd === 'L' || cmd === 'l') {
      const rel = cmd === 'l';
      for (let j = 0; j < a.length; j += 2) {
        const x = rel ? curX + n(j) : n(j);
        const y = rel ? curY + n(j + 1) : n(j + 1);
        results.push(`M${curX},${curY}L${x},${y}`);
        curX = x;
        curY = y;
      }
    } else if (cmd === 'C' || cmd === 'c') {
      const rx = cmd === 'c' ? curX : 0;
      const ry = cmd === 'c' ? curY : 0;
      for (let j = 0; j < a.length; j += 6) {
        const x = rx + n(j + 4);
        const y = ry + n(j + 5);
        results.push(`M${curX},${curY}C${rx + n(j)},${ry + n(j + 1)} ${rx + n(j + 2)},${ry + n(j + 3)} ${x},${y}`);
        curX = x;
        curY = y;
      }
    } else if (cmd === 'Z' || cmd === 'z') {
      if (curX !== startX || curY !== startY) results.push(`M${curX},${curY}L${startX},${startY}`);
      curX = startX;
      curY = startY;
    }
  }
  return results;
}

/** `<c-hero-text-canvas>`: draws the intro wordmark stroke by stroke on a 2D canvas. */
export class HeroTextCanvas extends BasePage {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private segments: Segment[] = [];
  private width = 0;
  private height = 0;
  private dpr = 1;
  private rafId = 0;
  private startTime = 0;
  private progress = 0;
  private resolveIntro: (() => void) | null = null;

  protected override onEnter(): void {
    this.canvas = this.querySelector('canvas');
    this.ctx = this.canvas?.getContext('2d') ?? null;
    if (!this.canvas || !this.ctx) return;

    this.prepareSegments();
    window.addEventListener('resize', this.onResize);
    const firstFrame = requestAnimationFrame(() => this.onResize());
    this.addCleanup(() => {
      window.removeEventListener('resize', this.onResize);
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(this.rafId);
      this.resolveIntro?.();
      this.resolveIntro = null;
    });
  }

  playIntro(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.ctx) {
        resolve();
        return;
      }
      this.resolveIntro = resolve;
      this.startTime = performance.now();
      this.rafId = requestAnimationFrame(this.render);
    });
  }

  private prepareSegments(): void {
    const probe = document.createElementNS(SVG_NS, 'path');
    this.segments = [];
    for (const d of HERO_TEXT_PATHS) {
      for (const segmentD of splitPath(d)) {
        probe.setAttribute('d', segmentD);
        const length = probe.getTotalLength();
        if (length > 0) this.segments.push({ path: new Path2D(segmentD), length });
      }
    }
  }

  private onResize = (): void => {
    if (!this.canvas) return;
    const rect = this.getBoundingClientRect();
    this.dpr = clampDpr();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    if (this.progress >= 1) this.draw();
  };

  private render = (timestamp: number): void => {
    this.progress = easeOutExpo(Math.min((timestamp - this.startTime) / DURATION_MS, 1));
    this.draw();

    if (this.progress < 1) {
      this.rafId = requestAnimationFrame(this.render);
      return;
    }
    this.resolveIntro?.();
    this.resolveIntro = null;
  };

  private draw(): void {
    const { ctx, canvas } = this;
    if (!ctx || !canvas) return;
    if (this.width === 0 || this.height === 0) this.onResize();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const { width: ow, height: oh } = HERO_TEXT_VIEWBOX;
    const cssWidth = document.documentElement.clientWidth;
    const cssHeight = document.documentElement.clientHeight;
    const contained = cssWidth <= 850 || cssHeight > cssWidth;

    let scaleX = this.width / ow;
    let scaleY = this.height / oh;
    let offsetX = 0;
    let offsetY = 0;
    if (contained) {
      const scale = Math.min(scaleX, scaleY);
      scaleX = scale;
      scaleY = scale;
      offsetX = (this.width - ow * scale) / 2;
      offsetY = (this.height - oh * scale) / 2;
    }

    ctx.setTransform(this.dpr * scaleX, 0, 0, this.dpr * scaleY, this.dpr * offsetX, this.dpr * offsetY);
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const avgScale = (scaleX + scaleY) / 2;
    ctx.lineWidth = (window.innerWidth <= 768 ? 0.9 : 1.8) / avgScale;

    for (const seg of this.segments) {
      ctx.setLineDash([seg.length, seg.length]);
      ctx.lineDashOffset = seg.length * (1 - this.progress);
      ctx.stroke(seg.path);
    }
  }
}

if (!customElements.get('c-hero-text-canvas')) customElements.define('c-hero-text-canvas', HeroTextCanvas);
