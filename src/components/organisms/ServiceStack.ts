import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';

// Opacity by burial depth: [active, 1 card on top, 2 cards, 3 cards, 4+]
const OPACITY_LEVELS = [1, 0.5, 0.25, 0.1, 0];

/**
 * `<c-service-stack>`: dims sticky cards as newer ones pile on top of them and
 * drives the quick index (active state + smooth jump).
 */
export class ServiceStack extends BasePage {
  private cards: HTMLElement[] = [];
  private links: HTMLAnchorElement[] = [];
  private wrapper: HTMLElement | null = null;
  private activeIndex = -1;
  /** Cards are only sticky (and dimmed) from 64em. */
  private readonly stacked = window.matchMedia('(min-width: 64em)');

  protected override onEnter(): void {
    this.wrapper = this.querySelector<HTMLElement>('.o-service-stack__wrapper');
    this.cards = Array.from(this.querySelectorAll<HTMLElement>('.m-service-card'));
    this.links = Array.from(this.querySelectorAll<HTMLAnchorElement>('.o-service-stack__index-link'));
    if (this.cards.length === 0) return;

    this.cards.forEach((card) => {
      card.style.transition = 'opacity 0.5s cubic-bezier(0.25, 0.1, 0.25, 1)';
    });

    const onClick = (e: MouseEvent): void => {
      if (!(e.target instanceof Element) || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = e.target.closest<HTMLAnchorElement>('.o-service-stack__index-link');
      const index = link ? this.links.indexOf(link) : -1;
      if (index < 0) return;
      e.preventDefault();
      const headerOffset = this.stacked.matches ? 0 : Math.max(document.querySelector<HTMLElement>('.o-header-global')?.offsetHeight ?? 88, 88);
      scroll.scrollTo(this.naturalTop(index) - headerOffset);
    };
    this.addEventListener('click', onClick);
    scroll.onUpdate(this.update);

    this.addCleanup(() => {
      this.removeEventListener('click', onClick);
      scroll.offUpdate(this.update);
      this.activeIndex = -1;
      this.cards.forEach((card) => {
        card.style.opacity = '';
        card.style.transition = '';
      });
    });
  }

  /** Document position of a card in normal flow (its rect lies while it is stuck). */
  private naturalTop(index: number): number {
    const wrapperTop = (this.wrapper?.getBoundingClientRect().top ?? 0) + window.scrollY;
    return this.cards.slice(0, index).reduce((top, card) => top + card.offsetHeight, wrapperTop);
  }

  private update = (current: number): void => {
    this.syncIndex(current);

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

  /** On narrow screens the index scrolls sideways: keep the active item visible. */
  private revealLink(link: HTMLAnchorElement | undefined): void {
    const list = link?.closest('ul');
    if (!link || !list) return;
    const offset = link.getBoundingClientRect().left - list.getBoundingClientRect().left;
    list.scrollTo({ left: list.scrollLeft + offset, behavior: 'smooth' });
  }

  private syncIndex(current: number): void {
    const line = current + window.innerHeight * 0.4;
    let active = 0;
    this.cards.forEach((_, i) => {
      if (this.naturalTop(i) <= line) active = i;
    });
    if (active === this.activeIndex) return;
    this.activeIndex = active;
    this.links.forEach((link, i) => {
      link.classList.toggle('is-active', i === active);
      if (i === active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    this.revealLink(this.links[active]);
  }
}

if (!customElements.get('c-service-stack')) customElements.define('c-service-stack', ServiceStack);
