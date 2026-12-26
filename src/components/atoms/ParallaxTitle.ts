import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';
import { prefersReducedMotion } from '@utils/motion';

/** `<c-parallax-title>`: moves the inner title with the scroll while it is visible. */
export class ParallaxTitle extends BasePage {
  private inner: HTMLElement | null = null;
  private speed = 0;
  private active = false;

  protected override onEnter(): void {
    this.speed = Number(this.dataset.speed ?? 0);
    this.inner = this.querySelector<HTMLElement>('.a-parallax-title__inner');
    if (!this.inner || this.speed === 0 || prefersReducedMotion()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (visible && !this.active) {
          this.active = true;
          scroll.onUpdate(this.update);
        } else if (!visible && this.active) {
          this.active = false;
          scroll.offUpdate(this.update);
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(this);

    this.addCleanup(() => {
      observer.disconnect();
      scroll.offUpdate(this.update);
      this.active = false;
      if (this.inner) this.inner.style.transform = '';
    });
  }

  private update = (current: number): void => {
    if (this.inner) this.inner.style.transform = `translate3d(0, -${current * this.speed}px, 0)`;
  };
}

if (!customElements.get('c-parallax-title')) customElements.define('c-parallax-title', ParallaxTitle);
