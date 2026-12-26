import { BasePage } from '../BasePage';
import { CONTACT_SERVICE_CHANGE_EVENT } from '@core/events';
import { NAV_DRAWER_EVENT } from '@components/organisms/NavDrawer';
import { currentPath } from '@stores/router';
import { buildWhatsAppUrl } from '@utils/whatsapp';
import { isWorkDetailPath } from '@utils/path';

const DEFAULT_MESSAGE = 'Hola Mercedes, vi tu portafolio y quisiera información sobre tus servicios.';

const PAGE_MESSAGES: Record<string, string> = {
  '/work': 'Hola Mercedes, estuve viendo tu portafolio y quisiera consultar tu disponibilidad.',
  '/about': 'Hola Mercedes, leí sobre tu trayectoria y quisiera hacerte una consulta.',
  '/services': 'Hola Mercedes, quisiera información sobre tus servicios de maquillaje.',
  '/contact': 'Hola Mercedes, quisiera hacerte una consulta.',
};

/** Title of the current work, read from the page's <h1>. */
function workTitle(): string {
  const h1 = document.querySelector('#swup h1');
  const parts = Array.from(h1?.querySelectorAll('.a-parallax-title__inner') ?? [], (el) => el.textContent?.trim() ?? '');
  return (parts.join(' ') || h1?.textContent || '').replace(/\s+/g, ' ').trim();
}

/** `<c-whatsapp-fab>`: persistent WhatsApp button whose message follows the page. */
export class WhatsAppFab extends BasePage {
  private link: HTMLAnchorElement | null = null;
  private path = '/';
  private contactMessage = '';

  protected override onEnter(): void {
    this.link = this.querySelector('a');
    if (!this.link) return;

    const onDrawer = (e: Event): void => {
      if (e instanceof CustomEvent) this.link?.classList.toggle('is-hidden', Boolean(e.detail?.open));
    };
    const onService = (e: Event): void => {
      if (!(e instanceof CustomEvent)) return;
      const message: unknown = e.detail?.message;
      this.contactMessage = typeof message === 'string' ? message : '';
      this.render();
    };
    document.addEventListener(NAV_DRAWER_EVENT, onDrawer);
    document.addEventListener(CONTACT_SERVICE_CHANGE_EVENT, onService);
    const unsubscribe = currentPath.listen((path) => {
      // The form announces its selection while the page swaps, before the path updates.
      if (path !== '/contact') this.contactMessage = '';
      this.path = path;
      this.render();
    });
    this.path = currentPath.get();

    this.addCleanup(() => {
      document.removeEventListener(NAV_DRAWER_EVENT, onDrawer);
      document.removeEventListener(CONTACT_SERVICE_CHANGE_EVENT, onService);
      unsubscribe();
    });
  }

  private message(): string {
    if (this.contactMessage) return this.contactMessage;
    if (isWorkDetailPath(this.path)) {
      const title = workTitle();
      if (title) return `Hola Mercedes, me encantó el trabajo «${title}» y quisiera consultar por un look similar.`;
    }
    return PAGE_MESSAGES[this.path] ?? DEFAULT_MESSAGE;
  }

  private render(): void {
    const phone = this.dataset.phone;
    if (this.link && phone) this.link.href = buildWhatsAppUrl(phone, this.message());
  }
}

if (!customElements.get('c-whatsapp-fab')) customElements.define('c-whatsapp-fab', WhatsAppFab);
