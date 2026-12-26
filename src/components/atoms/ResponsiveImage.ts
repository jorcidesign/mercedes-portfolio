import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';
import { prefersReducedMotion } from '@utils/motion';
import { MOBILE_GALLERY_QUERY } from '@utils/viewport';

/** Max travel as a fraction of the frame; scale(1.08) in CSS covers it. */
const PARALLAX_RANGE = 0.035;

/** Horizontal parallax only makes sense while the gallery is a horizontal track. */
const mobileGallery = window.matchMedia(MOBILE_GALLERY_QUERY);

/** Snaps to device pixels to avoid sub-pixel shimmer. */
const roundPx = (value: number): number => {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(value * dpr) / dpr;
};

/**
 * `<c-image>`: marks the image as loaded (also when it is already cached or
 * fails) and runs the optional parallax from the shared scroll loop, only while visible.
 */
export class ResponsiveImage extends BasePage {
  private parallaxWrap: HTMLElement | null = null;
  private offset = Number.NaN;
  private subscribed = false;

  protected override onEnter(): void {
    this.initLoadState();
    this.initParallax();
  }

  private initLoadState(): void {
    const img = this.querySelector('img');
    if (!img) {
      this.classList.add('is-loaded');
      return;
    }
    // Runs on load or error, so a failed image never keeps its skeleton.
    const done = (): void => this.classList.add('is-loaded');

    if (img.complete) {
      done();
      return;
    }

    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    this.addCleanup(() => {
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
    });
  }

  private initParallax(): void {
    const mode = this.dataset.parallax;
    if ((mode !== 'vertical' && mode !== 'horizontal') || prefersReducedMotion()) return;

    this.parallaxWrap = this.querySelector<HTMLElement>('.a-image-reveal__parallax');
    if (!this.parallaxWrap) return;

    const observer = new IntersectionObserver(
      (entries) => this.setSubscribed(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: '100px' },
    );
    observer.observe(this);

    this.addCleanup(() => {
      observer.disconnect();
      this.setSubscribed(false);
      this.offset = Number.NaN;
      if (this.parallaxWrap) this.parallaxWrap.style.transform = '';
    });
  }

  private setSubscribed(active: boolean): void {
    if (active === this.subscribed) return;
    this.subscribed = active;
    if (active) scroll.onUpdate(this.update);
    else scroll.offUpdate(this.update);
  }

  private update = (): void => {
    if (!this.parallaxWrap) return;
    const vertical = this.dataset.parallax === 'vertical';
    if (!vertical && mobileGallery.matches) {
      if (Number.isNaN(this.offset)) return;
      this.offset = Number.NaN;
      this.parallaxWrap.style.transform = '';
      return;
    }
    const rect = this.getBoundingClientRect();
    const size = vertical ? rect.height : rect.width;
    const viewport = vertical ? window.innerHeight : window.innerWidth;
    const center = (vertical ? rect.top : rect.left) + size / 2;
    const progress = Math.max(-1, Math.min(1, (center - viewport / 2) / (viewport / 2 + size / 2)));

    const offset = roundPx(progress * PARALLAX_RANGE * size);
    if (offset === this.offset) return;
    this.offset = offset;
    this.parallaxWrap.style.transform = vertical
      ? `translate3d(0, ${offset}px, 0)`
      : `translate3d(${offset}px, 0, 0)`;
  };
}

if (!customElements.get('c-image')) customElements.define('c-image', ResponsiveImage);
