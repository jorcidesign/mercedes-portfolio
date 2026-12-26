import { prefersReducedMotion } from '@utils/motion';

const OVERLAY_CLASS = 'global-transition-overlay';
const EASE_LINE = 'cubic-bezier(0.76, 0, 0.24, 1)';
const EASE_FADE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FADE_MS = 200;
const LINE_MS = 300;

/** White curtain with an expanding black line. Reused singleton, never duplicated. */
export class TransitionManager {
  private static instance: TransitionManager | null = null;

  private overlay: HTMLElement;
  private line: HTMLElement;
  private isAnimating = false;
  private timers: number[] = [];

  private constructor() {
    const existing = document.querySelector<HTMLElement>(`.${OVERLAY_CLASS}`);
    if (existing && existing.firstElementChild instanceof HTMLElement) {
      this.overlay = existing;
      this.line = existing.firstElementChild;
      return;
    }

    this.overlay = document.createElement('div');
    this.overlay.className = OVERLAY_CLASS;
    this.overlay.setAttribute('aria-hidden', 'true');
    Object.assign(this.overlay.style, {
      position: 'fixed',
      inset: '0',
      backgroundColor: '#ffffff',
      zIndex: '9999',
      opacity: '0',
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: `opacity ${FADE_MS}ms ${EASE_FADE}`,
    });

    this.line = document.createElement('div');
    Object.assign(this.line.style, {
      width: '0vw',
      height: '2px',
      backgroundColor: '#000000',
      transition: `width ${LINE_MS}ms ${EASE_LINE}`,
    });

    this.overlay.appendChild(this.line);
    document.body.appendChild(this.overlay);
  }

  static getInstance(): TransitionManager {
    if (!TransitionManager.instance) TransitionManager.instance = new TransitionManager();
    return TransitionManager.instance;
  }

  get active(): boolean {
    return this.isAnimating;
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.timers.push(window.setTimeout(resolve, ms));
    });
  }

  private clearTimers(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
  }

  async startLoading(): Promise<void> {
    if (prefersReducedMotion() || this.isAnimating) return;
    this.isAnimating = true;
    this.overlay.style.pointerEvents = 'all';
    this.overlay.style.opacity = '1';
    this.line.style.width = '0vw';
    await this.wait(FADE_MS);
    this.line.style.width = '70vw';
  }

  async finishLoading(): Promise<void> {
    if (!this.isAnimating) return;
    this.line.style.width = '100vw';
    await this.wait(LINE_MS);
    this.overlay.style.opacity = '0';
    this.overlay.style.pointerEvents = 'none';
    await this.wait(FADE_MS);
    this.line.style.width = '0vw';
    this.isAnimating = false;
  }

  /** Immediately hides the curtain (error paths). */
  reset(): void {
    this.clearTimers();
    this.overlay.style.opacity = '0';
    this.overlay.style.pointerEvents = 'none';
    this.line.style.width = '0vw';
    this.isAnimating = false;
  }
}
