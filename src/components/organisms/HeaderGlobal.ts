import { BasePage } from '../BasePage';
import { NAV_DRAWER_EVENT, NAV_DRAWER_TOGGLE } from './NavDrawer';
import { setTheme } from '@stores/theme';

/** Height of the top strip where the logo and MENÚ sit. */
const HEADER_BAND_PX = 48;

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

    this.observeFooter();
  }

  /** Light foreground while the dark footer sits under the header, dark otherwise. */
  private observeFooter(): void {
    const footer = document.querySelector('.o-footer');
    if (!footer) return;

    let observer: IntersectionObserver | null = null;
    const observe = (): void => {
      observer?.disconnect();
      const bottomMargin = Math.max(window.innerHeight - HEADER_BAND_PX, 0);
      observer = new IntersectionObserver(
        (entries) => setTheme(entries.some((entry) => entry.isIntersecting) ? 'light' : 'dark'),
        { rootMargin: `0px 0px -${bottomMargin}px 0px` },
      );
      observer.observe(footer);
    };
    observe();
    window.addEventListener('resize', observe);
    this.addCleanup(() => {
      window.removeEventListener('resize', observe);
      observer?.disconnect();
    });
  }

  private syncOpenState(open: boolean): void {
    this.header?.classList.toggle('is-drawer-open', open);
    this.toggleButton?.setAttribute('aria-expanded', String(open));
    if (this.toggleLabel) this.toggleLabel.textContent = open ? 'CERRAR' : 'MENÚ';
  }
}

if (!customElements.get('c-header')) customElements.define('c-header', HeaderGlobal);
