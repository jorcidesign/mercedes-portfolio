import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';
import { ScrollOrchestrator } from '@core/ScrollOrchestrator';
import { GhostManager } from '@core/GhostManager';
import { navigateTo } from '@core/router';

const OVERSCROLL_THRESHOLD = 150;
/** Trackpad inertia from the previous page must not chain into the next one. */
const MOUNT_GRACE_MS = 600;

/**
 * `<c-work-gallery-scroll>`: hero lid rises, then the track moves horizontally.
 * Overscrolling past the end navigates to the next work (with ghost flight).
 */
export class WorkGalleryScroll extends BasePage {
  private orchestrator: ScrollOrchestrator | null = null;
  private navigating = false;
  private mountedAt = 0;
  private overscroll = 0;
  private touchX = 0;
  private touchY = 0;

  protected override onEnter(): void {
    this.mountedAt = performance.now();
    const root = this.querySelector<HTMLElement>('.o-work-gallery-scroll');
    const stickyBox = this.querySelector<HTMLElement>('#work-gallery-sticky');
    const heroLid = this.querySelector<HTMLElement>('#work-gallery-hero-slot');
    const track = this.querySelector<HTMLElement>('#work-gallery-track');
    if (!root || !stickyBox || !heroLid || !track) return;

    this.orchestrator = new ScrollOrchestrator({ root, stickyBox, heroLid, track }, { onTrackEndThreshold: 5 });
    this.orchestrator.init();

    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    this.addCleanup(() => {
      this.orchestrator?.destroy();
      this.orchestrator = null;
      window.removeEventListener('wheel', this.onWheel);
      window.removeEventListener('touchstart', this.onTouchStart);
      window.removeEventListener('touchmove', this.onTouchMove);
    });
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

  private handleOverscroll(deltaX: number, deltaY: number): void {
    const slug = this.dataset.nextSlug;
    if (this.navigating || !slug || performance.now() - this.mountedAt < MOUNT_GRACE_MS) return;

    if (scroll.current < scroll.limit - 5) {
      this.overscroll = 0;
      return;
    }
    const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
    if (delta > 0) {
      this.overscroll += delta;
      if (this.overscroll > OVERSCROLL_THRESHOLD) {
        this.navigating = true;
        GhostManager.getInstance().capture(this.querySelector<HTMLElement>('#next-work-img-slot'));
        navigateTo(`/work/${slug}`);
      }
    } else if (delta < 0) {
      this.overscroll = 0;
    }
  }
}

if (!customElements.get('c-work-gallery-scroll')) customElements.define('c-work-gallery-scroll', WorkGalleryScroll);
