import { GhostLinkElement } from '@core/GhostLinkElement';

/** `<c-next-work>`: captures the next work's image before navigating. */
export class NextWork extends GhostLinkElement {
  protected readonly sourceSelector = '#next-work-img-slot';

  protected override onEnter(): void {
    super.onEnter();
    const onClick = (e: MouseEvent): void => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      this.closest('.o-work-gallery-scroll')?.classList.add('is-exiting');
    };
    this.addEventListener('click', onClick);
    this.addCleanup(() => this.removeEventListener('click', onClick));
  }
}

if (!customElements.get('c-next-work')) customElements.define('c-next-work', NextWork);
