import { BasePage } from '../BasePage';
import { NAV_DRAWER_EVENT, NAV_DRAWER_TOGGLE } from './NavDrawer';

/** `<c-header>`: global header. Toggles the drawer and mirrors its state. */
export class HeaderGlobal extends BasePage {
  private header: HTMLElement | null = null;
  private toggleButton: HTMLElement | null = null;
  private toggleLabel: HTMLElement | null = null;

  protected override onEnter(): void {
    this.header = this.querySelector<HTMLElement>('.o-header-global');
    this.toggleButton = this.querySelector<HTMLElement>('#menu-toggle');
    this.toggleLabel = this.toggleButton?.querySelector<HTMLElement>('.text-inner') ?? null;

    const onToggle = (): void => {
      document.dispatchEvent(new CustomEvent(NAV_DRAWER_TOGGLE));
    };
    const onChange = (e: Event): void => {
      if (e instanceof CustomEvent) this.syncOpenState(Boolean(e.detail?.open));
    };

    this.toggleButton?.addEventListener('click', onToggle);
    document.addEventListener(NAV_DRAWER_EVENT, onChange);
    this.addCleanup(() => {
      this.toggleButton?.removeEventListener('click', onToggle);
      document.removeEventListener(NAV_DRAWER_EVENT, onChange);
    });

    // Pages with an intro (Home) set <html data-defer-header> and call fadeIn() later.
    if (!('deferHeader' in document.documentElement.dataset)) this.fadeIn();
  }

  fadeIn(): void {
    this.header?.classList.add('is-visible');
  }

  private syncOpenState(open: boolean): void {
    this.header?.classList.toggle('is-drawer-open', open);
    this.toggleButton?.setAttribute('aria-expanded', String(open));
    if (this.toggleLabel) this.toggleLabel.textContent = open ? 'CERRAR' : 'MENÚ';
  }
}

if (!customElements.get('c-header')) customElements.define('c-header', HeaderGlobal);
