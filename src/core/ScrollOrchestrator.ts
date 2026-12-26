/**
 * ScrollOrchestrator
 * Scroll math for the "tube and lid" effect: the sticky box stays pinned natively
 * via `position: sticky; top: 0`, while the hero rises and the track slides horizontally.
 * Driven by Lenis (`scroll.ts`) with zero JS vertical compensation (no vertical wobble).
 */

import { scroll } from './scroll';

export interface OrchestratorElements {
  root: HTMLElement; // .o-work-gallery-scroll
  stickyBox: HTMLElement; // .o-work-gallery-scroll__sticky
  heroLid: HTMLElement; // #work-gallery-hero-slot
  track: HTMLElement; // .o-work-gallery-scroll__track
}

export interface OrchestratorOptions {
  onTrackEnd?: () => void;
  onTrackEndThreshold?: number;
}

const roundPx = (value: number): number => Math.round(value * 100) / 100;

export class ScrollOrchestrator {
  private els: OrchestratorElements;
  private opts: Required<OrchestratorOptions>;

  private componentTopStart = 0;
  private heroRiseDistance = 0;
  private trackMoveDistance = 0;
  private hasTriggeredEnd = false;
  private destroyed = false;

  private resizeObserver: ResizeObserver | null = null;
  private recalcTimer: number | null = null;
  private imageListeners: Array<{ img: HTMLImageElement; handler: () => void }> = [];

  // Horizontal touch friction
  private touchStartX = 0;
  private touchStartY = 0;
  private lastTouchX = 0;
  private isHorizontalSwipe: boolean | null = null;
  private touchVelocityX = 0;
  private lastTouchTime = 0;

  constructor(els: OrchestratorElements, opts: OrchestratorOptions = {}) {
    this.els = els;
    this.opts = {
      onTrackEnd: opts.onTrackEnd ?? (() => {}),
      onTrackEndThreshold: opts.onTrackEndThreshold ?? 5,
    };
  }

  init(): void {
    this.calculateDimensions();
    // Always sync immediately so entering a slug never shows stale/mid-track offsets.
    this.syncWithScroll(scroll.current);
    this.bindResize();
    this.bindImages();
    this.bindEvents();
    scroll.onUpdate(this.syncWithScroll);

    if ('fonts' in document) {
      void document.fonts.ready.then(() => this.scheduleRecalc(0));
    }
  }

  destroy(): void {
    this.destroyed = true;
    scroll.offUpdate(this.syncWithScroll);
    this.unbindEvents();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onWindowResize);
    this.imageListeners.forEach(({ img, handler }) => {
      img.removeEventListener('load', handler);
      img.removeEventListener('error', handler);
    });
    this.imageListeners = [];
    if (this.recalcTimer !== null) window.clearTimeout(this.recalcTimer);
    this.recalcTimer = null;
    // Leave no desktop layout behind (e.g. rotating into the vertical gallery).
    this.els.root.style.height = '';
    this.els.heroLid.style.transform = '';
    this.els.track.style.transform = '';
  }

  // ── Dimensions ────────────────────────────────────────────

  private getViewportHeight(): number {
    return this.els.stickyBox.clientHeight || window.innerHeight;
  }

  private calculateDimensions(): void {
    const { root, track } = this.els;
    const vh = this.getViewportHeight();
    const rect = root.getBoundingClientRect();

    // Use the exact same coordinate space as `syncWithScroll`.
    this.componentTopStart = rect.top + scroll.current;
    this.heroRiseDistance = vh;
    this.trackMoveDistance = Math.max(track.scrollWidth - window.innerWidth, 0);

    const nextHeight = Math.round(this.heroRiseDistance + this.trackMoveDistance + vh);
    if (root.style.height !== `${nextHeight}px`) {
      root.style.height = `${nextHeight}px`;
      scroll.resize();
    }
  }

  private scheduleRecalc(delay: number): void {
    if (this.destroyed) return;
    if (this.recalcTimer !== null) window.clearTimeout(this.recalcTimer);
    this.recalcTimer = window.setTimeout(() => {
      if (this.destroyed) return;
      this.hasTriggeredEnd = false;
      this.calculateDimensions();
      this.syncWithScroll(scroll.current);
    }, delay);
  }

  private onWindowResize = (): void => this.scheduleRecalc(120);

  private bindResize(): void {
    // Only observe the track — observing `root` would loop on `root.style.height`.
    this.resizeObserver = new ResizeObserver(() => this.scheduleRecalc(120));
    this.resizeObserver.observe(this.els.track);
    window.addEventListener('resize', this.onWindowResize, { passive: true });
  }

  private bindImages(): void {
    const handler = (): void => this.scheduleRecalc(50);
    this.els.track.querySelectorAll('img').forEach((img) => {
      if (img.complete) return;
      img.addEventListener('load', handler, { once: true });
      img.addEventListener('error', handler, { once: true });
      this.imageListeners.push({ img, handler });
    });
  }

  // ── Horizontal touch / wheel ──────────────────────────────

  private bindEvents(): void {
    const target = this.els.stickyBox;
    target.addEventListener('touchstart', this.onTouchStart, { passive: true });
    target.addEventListener('touchmove', this.onTouchMove, { passive: false });
    target.addEventListener('touchend', this.onTouchEnd, { passive: true });
    target.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindEvents(): void {
    const target = this.els.stickyBox;
    target.removeEventListener('touchstart', this.onTouchStart);
    target.removeEventListener('touchmove', this.onTouchMove);
    target.removeEventListener('touchend', this.onTouchEnd);
    target.removeEventListener('wheel', this.onWheel);
  }

  private onTouchStart = (e: TouchEvent): void => {
    const touch = e.touches[0];
    if (!touch) return;
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.lastTouchX = touch.clientX;
    this.isHorizontalSwipe = null;
    this.touchVelocityX = 0;
    this.lastTouchTime = performance.now();
  };

  private onTouchMove = (e: TouchEvent): void => {
    const touch = e.touches[0];
    if (!touch) return;
    const deltaX = this.lastTouchX - touch.clientX;
    const now = performance.now();
    const totalX = Math.abs(touch.clientX - this.touchStartX);
    const totalY = Math.abs(touch.clientY - this.touchStartY);

    if (this.isHorizontalSwipe === null && (totalX > 5 || totalY > 5)) {
      this.isHorizontalSwipe = totalX > totalY;
    }
    if (!this.isHorizontalSwipe) return;

    if (e.cancelable) e.preventDefault();
    const dt = Math.max(now - this.lastTouchTime, 8);
    this.touchVelocityX = this.touchVelocityX * 0.6 + ((deltaX / dt) * (1000 / 60)) * 0.4;

    scroll.scrollTo(scroll.target + deltaX * 1.8, { immediate: true });
    this.lastTouchX = touch.clientX;
    this.lastTouchTime = now;
  };

  private onTouchEnd = (): void => {
    if (!this.isHorizontalSwipe) return;
    scroll.scrollTo(scroll.target + this.touchVelocityX * 5);
  };

  private onWheel = (e: WheelEvent): void => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    if (e.cancelable) e.preventDefault();
    scroll.scrollTo(scroll.target + e.deltaX, { immediate: true });
  };

  // ── Per-frame sync ────────────────────────────────────────

  private syncWithScroll = (currentScroll: number): void => {
    const { heroLid, track } = this.els;
    const progress = currentScroll - this.componentTopStart;

    if (progress <= 0) {
      heroLid.style.transform = 'translate3d(0, 0, 0)';
      track.style.transform = 'translate3d(0, 0, 0)';
      return;
    }

    const heroY = roundPx(Math.min(progress, this.heroRiseDistance));
    heroLid.style.transform = `translate3d(0, -${heroY}px, 0)`;

    const trackX = Math.max(progress - this.heroRiseDistance, 0);
    const trackXClamped = roundPx(Math.min(trackX, this.trackMoveDistance));
    track.style.transform = `translate3d(-${trackXClamped}px, 0, 0)`;

    if (!this.hasTriggeredEnd && trackX >= this.trackMoveDistance - this.opts.onTrackEndThreshold) {
      this.hasTriggeredEnd = true;
      this.opts.onTrackEnd();
    }
  };
}
