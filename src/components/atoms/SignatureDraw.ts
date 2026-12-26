import { BasePage } from '../BasePage';
import { prefersReducedMotion } from '@utils/motion';

const FULL_WIDTH = 1530;
const SPEED = 0.015;

const easeOutExpo = (t: number): number => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** `<c-signature-draw>`: reveals the signature with a growing SVG clip mask. */
export class SignatureDraw extends BasePage {
  private maskRect: SVGRectElement | null = null;
  private rafId = 0;
  private progress = 0;
  private started = false;

  protected override onEnter(): void {
    this.maskRect = this.querySelector<SVGRectElement>('#signature-mask-rect');
    this.addCleanup(() => cancelAnimationFrame(this.rafId));
  }

  play(): Promise<void> {
    return new Promise((resolve) => {
      if (this.started || !this.maskRect) {
        resolve();
        return;
      }
      this.started = true;
      this.classList.add('is-animating');

      if (prefersReducedMotion()) {
        this.finish(resolve);
        return;
      }

      const step = (): void => {
        this.progress += SPEED;
        const eased = easeOutExpo(Math.min(this.progress, 1));
        this.maskRect?.setAttribute('width', String(FULL_WIDTH * eased));
        if (this.progress < 1) this.rafId = requestAnimationFrame(step);
        else this.finish(resolve);
      };
      this.rafId = requestAnimationFrame(step);
    });
  }

  private finish(resolve: () => void): void {
    this.maskRect?.setAttribute('width', String(FULL_WIDTH));
    this.classList.add('is-complete');
    resolve();
  }
}

if (!customElements.get('c-signature-draw')) customElements.define('c-signature-draw', SignatureDraw);
