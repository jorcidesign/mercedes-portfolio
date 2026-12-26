import { BasePage } from '../BasePage';

/** `<c-logo-curtain>`: preloader choreography (logo in → black door cuts → expands). */
export class LogoCurtain extends BasePage {
  private timers: number[] = [];
  private pending: (() => void) | null = null;

  protected override onEnter(): void {
    this.addCleanup(() => {
      this.timers.forEach((id) => window.clearTimeout(id));
      this.timers = [];
      this.pending?.();
      this.pending = null;
    });
  }

  play(): Promise<void> {
    return new Promise((resolve) => {
      const logo = this.querySelector<HTMLElement>('#curtain-logo-slot');
      const door = this.querySelector<HTMLElement>('#curtain-door');
      if (!logo || !door) {
        resolve();
        return;
      }
      this.pending = resolve;
      const at = (ms: number, fn: () => void): void => {
        this.timers.push(window.setTimeout(fn, ms));
      };
      at(100, () => logo.classList.add('is-visible'));
      at(1500, () => door.classList.add('is-cutting'));
      at(2100, () => door.classList.add('is-expanding'));
      at(3000, () => {
        this.pending = null;
        resolve();
      });
    });
  }
}

if (!customElements.get('c-logo-curtain')) customElements.define('c-logo-curtain', LogoCurtain);
