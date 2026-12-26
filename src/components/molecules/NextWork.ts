import { GhostLinkElement } from '@core/GhostLinkElement';

/** `<c-next-work>`: captures the next work's image before navigating. */
export class NextWork extends GhostLinkElement {
  protected readonly sourceSelector = '#next-work-img-slot';
}

if (!customElements.get('c-next-work')) customElements.define('c-next-work', NextWork);
