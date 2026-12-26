import { BasePage } from '../BasePage';
import { CONTACT_SERVICE_CHANGE_EVENT, CONTENT_REPLACE_EVENT } from '@core/events';
import { NAV_DRAWER_EVENT } from '@components/organisms/NavDrawer';
import { currentPath } from '@stores/router';
import { buildWhatsAppUrl } from '@utils/whatsapp';
import { isWorkDetailPath } from '@utils/path';
import { MOBILE_GALLERY_QUERY } from '@utils/viewport';

const DEFAULT_MESSAGE = 'Hola Mercedes, vi tu portafolio y quisiera información sobre tus servicios.';

const PAGE_MESSAGES: Record<string, string> = {
  '/work': 'Hola Mercedes, estuve viendo tu portafolio y quisiera consultar tu disponibilidad.',
  '/about': 'Hola Mercedes, leí sobre tu trayectoria y quisiera hacerte una consulta.',
  '/services': 'Hola Mercedes, quisiera información sobre tus servicios de maquillaje.',
  '/contact': 'Hola Mercedes, quisiera hacerte una consulta.',
};

/** While any of these is on screen the button steps aside (mobile work detail). */
const YIELD_TARGETS = '#gallery-slot-0, #next-work-trigger';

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
  private yieldObserver: IntersectionObserver | null = null;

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

    const mobile = window.matchMedia(MOBILE_GALLERY_QUERY);
    const watch = (): void => this.watchYieldTargets(mobile.matches);
    mobile.addEventListener('change', watch);
    document.addEventListener(CONTENT_REPLACE_EVENT, watch);
    watch();

    this.addCleanup(() => {
      mobile.removeEventListener('change', watch);
      document.removeEventListener(CONTENT_REPLACE_EVENT, watch);
      this.watchYieldTargets(false);
      document.removeEventListener(NAV_DRAWER_EVENT, onDrawer);
      document.removeEventListener(CONTACT_SERVICE_CHANGE_EVENT, onService);
      unsubscribe();
    });
  }

  /** (Re)observes the current page; the targets only exist on a work detail. */
  private watchYieldTargets(enabled: boolean): void {
    this.yieldObserver?.disconnect();
    this.yieldObserver = null;
    const targets = enabled ? document.querySelectorAll(YIELD_TARGETS) : [];
    if (targets.length === 0) {
      this.link?.classList.remove('is-yielding');
      return;
    }

    const visible = new Set<Element>();
    this.yieldObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      this.link?.classList.toggle('is-yielding', visible.size > 0);
    });
    targets.forEach((target) => this.yieldObserver?.observe(target));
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
