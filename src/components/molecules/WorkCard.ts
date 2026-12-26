import { GhostLinkElement } from '@core/GhostLinkElement';

/** `<c-work-card>`: captures the cover image for the ghost flight to /work/<slug>. */
export class WorkCard extends GhostLinkElement {
  protected readonly sourceSelector = '.m-work-card__media, .m-work-gallery-card__media';
}

if (!customElements.get('c-work-card')) customElements.define('c-work-card', WorkCard);
