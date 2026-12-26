import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';

// Opacity by burial depth: [active, 1 card on top, 2 cards, 3 cards, 4+]
const OPACITY_LEVELS = [1, 0.5, 0.25, 0.1, 0];

/** `<c-service-stack>`: dims sticky cards as newer ones pile on top of them. */
export class ServiceStack extends BasePage {
  private cards: HTMLElement[] = [];
  /** Cards are only sticky (and dimmed) from 64em. */
  private readonly stacked = window.matchMedia('(min-width: 64em)');

  protected override onEnter(): void {
    this.cards = Array.from(this.querySelectorAll<HTMLElement>('.m-service-card'));
    if (this.cards.length < 2) return;

    this.cards.forEach((card) => {
      card.style.transition = 'opacity 0.5s cubic-bezier(0.25, 0.1, 0.25, 1)';
    });
    scroll.onUpdate(this.update);
    this.addCleanup(() => {
      scroll.offUpdate(this.update);
      this.cards.forEach((card) => {
        card.style.opacity = '';
        card.style.transition = '';
      });
    });
  }

  private update = (): void => {
    if (!this.stacked.matches) {
      this.cards.forEach((card) => (card.style.opacity = ''));
      return;
    }
    // A sticky card is "pinned" once it reaches the top of the viewport.
    const pinned = this.cards.map((card) => card.getBoundingClientRect().top <= 1);
    this.cards.forEach((card, i) => {
      if (!pinned[i]) {
        card.style.opacity = '1';
        return;
      }
      const depth = pinned.slice(i + 1).filter(Boolean).length;
      card.style.opacity = String(OPACITY_LEVELS[Math.min(depth, OPACITY_LEVELS.length - 1)] ?? 1);
    });
  };
}

if (!customElements.get('c-service-stack')) customElements.define('c-service-stack', ServiceStack);
