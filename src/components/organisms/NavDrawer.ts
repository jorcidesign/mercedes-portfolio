import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';

export const NAV_DRAWER_EVENT = 'nav-drawer:change';
export const NAV_DRAWER_TOGGLE = 'nav-drawer:request-toggle';
export const NAV_DRAWER_CLOSE = 'nav-drawer:request-close';

/** `<c-nav-drawer>`: full-screen menu. Controlled through document events. */
export class NavDrawer extends BasePage {
  private panel: HTMLElement | null = null;
  private isOpen = false;

  protected override onEnter(): void {
    this.panel = this.querySelector<HTMLElement>('.o-nav-drawer');

    const onToggle = (): void => (this.isOpen ? this.close() : this.open());
    const onClose = (): void => this.close();
    const onLinkClick = (e: Event): void => {
      if (e.target instanceof Element && e.target.closest('a')) this.close();
    };

    document.addEventListener(NAV_DRAWER_TOGGLE, onToggle);
    document.addEventListener(NAV_DRAWER_CLOSE, onClose);
    this.addEventListener('click', onLinkClick);
    this.addCleanup(() => {
      document.removeEventListener(NAV_DRAWER_TOGGLE, onToggle);
      document.removeEventListener(NAV_DRAWER_CLOSE, onClose);
      this.removeEventListener('click', onLinkClick);
    });
  }

  protected override onLeave(): void {
    this.close();
  }

  open(): void {
    if (this.isOpen || !this.panel) return;
    this.isOpen = true;
    this.panel.removeAttribute('inert');
    this.panel.classList.add('is-open');
    this.panel.querySelector('a')?.focus({ preventScroll: true });
    scroll.lock();
    // Delay so the opening click does not count as an outside click.
    window.setTimeout(() => {
      if (!this.isOpen) return;
      document.addEventListener('click', this.onOutsideClick);
      document.addEventListener('keydown', this.onKeyDown);
    }, 10);
    document.dispatchEvent(new CustomEvent(NAV_DRAWER_EVENT, { detail: { open: true } }));
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    const hadFocus = this.panel?.contains(document.activeElement) ?? false;
    this.panel?.classList.remove('is-open');
    this.panel?.setAttribute('inert', '');
    if (hadFocus) document.getElementById('menu-toggle')?.focus({ preventScroll: true });
    scroll.unlock();
    document.removeEventListener('click', this.onOutsideClick);
    document.removeEventListener('keydown', this.onKeyDown);
    document.dispatchEvent(new CustomEvent(NAV_DRAWER_EVENT, { detail: { open: false } }));
  }

  private onOutsideClick = (e: MouseEvent): void => {
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (this.panel && !this.panel.contains(target) && !(target instanceof Element && target.closest('#menu-toggle'))) {
      this.close();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.close();
  };
}

if (!customElements.get('c-nav-drawer')) customElements.define('c-nav-drawer', NavDrawer);
