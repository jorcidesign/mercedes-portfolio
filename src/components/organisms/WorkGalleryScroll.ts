import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';
import { ScrollOrchestrator } from '@core/ScrollOrchestrator';
import { GhostManager } from '@core/GhostManager';
import { navigateTo } from '@core/router';
import { MOBILE_GALLERY_QUERY } from '@utils/viewport';

const OVERSCROLL_THRESHOLD = 150;
/** Trackpad inertia from the previous page must not chain into the next one. */
const MOUNT_GRACE_MS = 600;
const PULL_RESET_DELAY_MS = 260;

/**
 * `<c-work-gallery-scroll>`: on desktop the hero lid rises, then the track moves horizontally,
 * and overscrolling past the end shows pull progress and navigates to the next work.
 * On `MOBILE_GALLERY_QUERY` it does nothing: the layout is a native vertical page.
 */
export class WorkGalleryScroll extends BasePage {
  private orchestrator: ScrollOrchestrator | null = null;
  private root: HTMLElement | null = null;
  private nextTrigger: HTMLElement | null = null;
  private navigating = false;
  private mountedAt = 0;
  private overscroll = 0;
  private pullResetTimer: number | null = null;
  private touchX = 0;
  private touchY = 0;

  protected override onEnter(): void {
    this.root = this.querySelector<HTMLElement>('.o-work-gallery-scroll');
    this.nextTrigger = this.querySelector<HTMLElement>('#next-work-trigger');

    const mobile = window.matchMedia(MOBILE_GALLERY_QUERY);
    const sync = (): void => {
      this.teardownTrack();
      if (!mobile.matches) this.setupTrack();
      scroll.resize();
    };
    mobile.addEventListener('change', sync);
    sync();

    this.addCleanup(() => {
      mobile.removeEventListener('change', sync);
      this.teardownTrack();
    });
  }

  private setupTrack(): void {
    const stickyBox = this.querySelector<HTMLElement>('#work-gallery-sticky');
    const heroLid = this.querySelector<HTMLElement>('#work-gallery-hero-slot');
    const track = this.querySelector<HTMLElement>('#work-gallery-track');
    if (!this.root || !stickyBox || !heroLid || !track) return;

    this.mountedAt = performance.now();
    this.orchestrator = new ScrollOrchestrator(
      { root: this.root, stickyBox, heroLid, track },
      { onTrackEndThreshold: 5 },
    );
    this.orchestrator.init();

    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true });
  }

  /** Safe to call when the track was never set up. */
  private teardownTrack(): void {
    this.orchestrator?.destroy();
    this.orchestrator = null;
    if (this.pullResetTimer !== null) window.clearTimeout(this.pullResetTimer);
    this.pullResetTimer = null;
    this.overscroll = 0;
    this.setPullProgress(0);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
  }

  private setPullProgress(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.nextTrigger?.style.setProperty('--pull-progress', clamped.toFixed(3));
  }

  private schedulePullReset(): void {
    if (this.pullResetTimer !== null) window.clearTimeout(this.pullResetTimer);
    this.pullResetTimer = window.setTimeout(() => {
      if (this.navigating) return;
      this.overscroll = 0;
      this.setPullProgress(0);
    }, PULL_RESET_DELAY_MS);
  }

  private onWheel = (e: WheelEvent): void => this.handleOverscroll(e.deltaX, e.deltaY);

  private onTouchStart = (e: TouchEvent): void => {
    const touch = e.touches[0];
    if (!touch) return;
    this.touchX = touch.clientX;
    this.touchY = touch.clientY;
  };

  private onTouchMove = (e: TouchEvent): void => {
    const touch = e.touches[0];
    if (!touch) return;
    const deltaX = this.touchX - touch.clientX;
    const deltaY = this.touchY - touch.clientY;
    this.touchX = touch.clientX;
    this.touchY = touch.clientY;
    this.handleOverscroll(deltaX, deltaY);
  };

  private onTouchEnd = (): void => {
    if (!this.navigating) this.schedulePullReset();
  };

  private handleOverscroll(deltaX: number, deltaY: number): void {
    const slug = this.dataset.nextSlug;
    if (this.navigating || !slug || performance.now() - this.mountedAt < MOUNT_GRACE_MS) return;

    if (scroll.current < scroll.limit - 5) {
      if (this.overscroll > 0) {
        this.overscroll = 0;
        this.setPullProgress(0);
      }
      return;
    }

    const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (delta > 0) {
      this.overscroll += delta;
      this.setPullProgress(this.overscroll / OVERSCROLL_THRESHOLD);
      this.schedulePullReset();

      if (this.overscroll > OVERSCROLL_THRESHOLD) {
        this.navigating = true;
        this.root?.classList.add('is-exiting');
        GhostManager.getInstance().capture(this.querySelector<HTMLElement>('#next-work-img-slot'));
        navigateTo(`/work/${slug}`);
      }
    } else if (delta < 0) {
      this.overscroll = 0;
      this.setPullProgress(0);
    }
  }
}

if (!customElements.get('c-work-gallery-scroll')) customElements.define('c-work-gallery-scroll', WorkGalleryScroll);
