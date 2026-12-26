import { BasePage } from '../BasePage';
import { prefersReducedMotion } from '@utils/motion';

/**
 * `<c-image>`: marks the image as loaded (also when it is already cached or
 * fails) and runs the optional parallax with rAF + IntersectionObserver.
 */
export class ResponsiveImage extends BasePage {
  private parallaxWrap: HTMLElement | null = null;
  private observer: IntersectionObserver | null = null;
  private rafId = 0;
  private visible = false;
  private viewportH = 0;
  private viewportW = 0;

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
    const done = (): void => {
      // naturalWidth === 0 means a failed load: still drop the skeleton.
      if ('adaptive' in this.dataset && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const frame = this.querySelector<HTMLElement>('.a-image-reveal__frame');
        if (frame) frame.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
      }
      this.classList.add('is-loaded');
    };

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

    this.viewportH = window.innerHeight;
    this.viewportW = window.innerWidth;
    const onResize = (): void => {
      this.viewportH = window.innerHeight;
      this.viewportW = window.innerWidth;
    };
    window.addEventListener('resize', onResize, { passive: true });

    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        if (this.visible) this.rafId = requestAnimationFrame(this.loop);
      },
      { rootMargin: '100px' },
    );
    this.observer.observe(this);

    this.addCleanup(() => {
      window.removeEventListener('resize', onResize);
      this.observer?.disconnect();
      this.observer = null;
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      if (this.parallaxWrap) this.parallaxWrap.style.transform = '';
    });
  }

  private loop = (): void => {
    if (!this.visible || !this.parallaxWrap) return;
    const rect = this.getBoundingClientRect();

    if (this.dataset.parallax === 'vertical') {
      const progress = (rect.top + rect.height / 2 - this.viewportH / 2) / (this.viewportH / 2 + rect.height / 2);
      this.parallaxWrap.style.transform = `translate3d(0, ${progress * 10}%, 0)`;
    } else {
      const progress = (rect.left + rect.width / 2 - this.viewportW / 2) / (this.viewportW / 2 + rect.width / 2);
      this.parallaxWrap.style.transform = `translate3d(${progress * 10}%, 0, 0)`;
    }
    this.rafId = requestAnimationFrame(this.loop);
  };
}

if (!customElements.get('c-image')) customElements.define('c-image', ResponsiveImage);
