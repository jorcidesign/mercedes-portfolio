import Lenis from 'lenis';
import { prefersReducedMotion } from '@utils/motion';

type UpdateCallback = (current: number) => void;

/**
 * Singleton wrapper around Lenis.
 * With `prefers-reduced-motion` Lenis is not created: native scroll is used and
 * `current`/`target` mirror `window.scrollY`.
 */
class ScrollController {
  private lenis: Lenis | null = null;
  private callbacks = new Set<UpdateCallback>();
  private rafId = 0;
  private running = false;
  private locks = 0;

  get current(): number {
    return this.lenis ? this.lenis.animatedScroll : window.scrollY;
  }

  get target(): number {
    return this.lenis ? this.lenis.targetScroll : window.scrollY;
  }

  get limit(): number {
    return this.lenis
      ? this.lenis.limit
      : Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  init(): void {
    if (this.running) return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    if (!prefersReducedMotion()) {
      this.lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 0.9, autoRaf: false });
    }
    this.start();
  }

  destroy(): void {
    this.stop();
    this.lenis?.destroy();
    this.lenis = null;
    this.callbacks.clear();
    this.locks = 0;
    document.documentElement.classList.remove('is-scroll-locked');
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  lock(): void {
    this.locks += 1;
    this.lenis?.stop();
    document.documentElement.classList.add('is-scroll-locked');
  }

  unlock(): void {
    this.locks = Math.max(0, this.locks - 1);
    if (this.locks > 0) return;
    this.lenis?.start();
    document.documentElement.classList.remove('is-scroll-locked');
  }

  scrollTo(y: number, options: { immediate?: boolean } = {}): void {
    const clamped = Math.max(0, Math.min(y, this.limit));
    if (this.lenis) {
      this.lenis.scrollTo(clamped, { immediate: options.immediate ?? false, force: true });
    } else {
      window.scrollTo({ top: clamped, behavior: 'auto' });
    }
  }

  /** Jumps to the top without animation and clears any pending inertia. */
  reset(): void {
    if (this.lenis) {
      this.lenis.stop();
      this.lenis.scrollTo(0, { immediate: true, force: true });
      if (this.locks === 0) this.lenis.start();
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /** Recomputes the scroll limit after the layout changed. */
  resize(): void {
    this.lenis?.resize();
  }

  onUpdate(callback: UpdateCallback): void {
    this.callbacks.add(callback);
  }

  offUpdate(callback: UpdateCallback): void {
    this.callbacks.delete(callback);
  }

  private tick = (time: number): void => {
    if (!this.running) return;
    this.lenis?.raf(time);
    const current = this.current;
    this.callbacks.forEach((cb) => cb(current));
    this.rafId = requestAnimationFrame(this.tick);
  };
}

export const scroll = new ScrollController();
