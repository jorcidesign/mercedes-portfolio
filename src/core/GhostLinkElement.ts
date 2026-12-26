import { BasePage } from '@components/BasePage';
import { GhostManager } from './GhostManager';

/**
 * Base for elements whose internal links fly an image to the next page.
 * On a plain left click on an internal `/work/...` link, captures the source image.
 */
export abstract class GhostLinkElement extends BasePage {
  protected abstract readonly sourceSelector: string;

  protected override onEnter(): void {
    const onClick = (e: MouseEvent): void => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest('a[href^="/work/"]');
      if (!link || !this.contains(link)) return;
      GhostManager.getInstance().capture(this.querySelector<HTMLElement>(this.sourceSelector));
    };
    this.addEventListener('click', onClick);
    this.addCleanup(() => this.removeEventListener('click', onClick));
  }
}
