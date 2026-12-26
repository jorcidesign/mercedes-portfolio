import { BasePage } from '../BasePage';
import { CONTACT_SERVICE_CHANGE_EVENT, type ContactServiceChangeDetail } from '@core/events';
import { buildWhatsAppUrl } from '@utils/whatsapp';

const ENDPOINT = 'https://api.web3forms.com/submit';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBJECT = '¡Nuevo mensaje desde el Portafolio de Maquillaje!';

/** `<c-contact-form>`: validates and submits to Web3Forms with accessible status messages. */
export class ContactForm extends BasePage {
  private errorBox: HTMLElement | null = null;
  private successBox: HTMLElement | null = null;
  private content: HTMLElement | null = null;
  private sending = false;

  protected override onEnter(): void {
    const form = this.querySelector('form');
    this.errorBox = this.querySelector<HTMLElement>('#form-error');
    this.successBox = this.querySelector<HTMLElement>('#form-success');
    this.content = this.querySelector<HTMLElement>('#form-content');
    if (!form) return;

    const onSubmit = (e: SubmitEvent): void => {
      e.preventDefault();
      void this.submit(form);
    };
    form.addEventListener('submit', onSubmit);

    // Phone: only digits, +, - and spaces.
    const phone = form.querySelector<HTMLInputElement>('input[type="tel"]');
    const onPhoneInput = (): void => {
      if (phone) phone.value = phone.value.replace(/[^0-9+\-\s]/g, '');
    };
    phone?.addEventListener('input', onPhoneInput);

    const onSelection = (): void => this.syncSelection(form);
    const onInput = (): void => this.syncWhatsApp(form);
    form.addEventListener('change', onSelection);
    form.addEventListener('input', onInput);

    const eventDate = form.querySelector<HTMLInputElement>('input[type="date"]');
    if (eventDate) eventDate.min = new Date().toLocaleDateString('en-CA');
    this.preselect(form);

    this.addCleanup(() => {
      form.removeEventListener('change', onSelection);
      form.removeEventListener('input', onInput);
      form.removeEventListener('submit', onSubmit);
      phone?.removeEventListener('input', onPhoneInput);
    });
  }

  /** Checks the chip named in `/contact?service=<slug>`. */
  private preselect(form: HTMLFormElement): void {
    const requested = new URLSearchParams(window.location.search).get('service');
    const radios = form.querySelectorAll<HTMLInputElement>('input[name="service"]');
    radios.forEach((radio) => {
      if (radio.value === requested) radio.checked = true;
    });
    this.syncSelection(form);
  }

  private selected(form: HTMLFormElement): HTMLInputElement | null {
    return form.querySelector<HTMLInputElement>('input[name="service"]:checked');
  }

  /** Summary card, conditional fields and e-mail subject follow the chosen service. */
  private syncSelection(form: HTMLFormElement): void {
    const choice = this.selected(form);
    form.querySelectorAll<HTMLElement>('[data-summary]').forEach((card) => {
      card.classList.toggle('is-active', card.dataset.summary === choice?.value);
    });
    form.querySelectorAll<HTMLFieldSetElement>('[data-fields]').forEach((group) => {
      const active = group.dataset.fields === choice?.dataset.kind;
      group.classList.toggle('is-active', active);
      group.disabled = !active; // hidden fields are never submitted
    });
    const subject = form.querySelector<HTMLInputElement>('input[name="subject"]');
    if (subject) subject.value = choice ? `${SUBJECT} (${choice.dataset.title})` : SUBJECT;
    this.syncWhatsApp(form);
  }

  /** Rebuilds the WhatsApp link from what has been typed and shares it with the FAB. */
  private syncWhatsApp(form: HTMLFormElement): void {
    const name = this.field(form, 'name');
    const service = this.selected(form)?.dataset.title ?? '';
    const date = this.field(form, 'event_date');
    const district = this.field(form, 'district');
    const level = this.field(form, 'level');
    const message = this.field(form, 'message');

    const parts = [
      name && `soy ${name}.`,
      service && `Me interesa: ${service}.`,
      date && `Fecha estimada: ${date.split('-').reverse().join('/')}.`,
      district && `Lugar: ${district}.`,
      level && `Nivel: ${level}.`,
      message,
    ].filter(Boolean);
    const text = parts.length > 0 ? ['Hola Mercedes.', ...parts.map((part) => part && part.charAt(0).toUpperCase() + part.slice(1))].join(' ') : '';

    const link = form.querySelector<HTMLAnchorElement>('[data-whatsapp]');
    if (link?.dataset.whatsapp) {
      link.href = buildWhatsAppUrl(link.dataset.whatsapp, text || 'Hola Mercedes, quisiera hacerte una consulta.');
    }
    document.dispatchEvent(
      new CustomEvent<ContactServiceChangeDetail>(CONTACT_SERVICE_CHANGE_EVENT, { detail: { message: text } }),
    );
  }

  private field(form: HTMLFormElement, name: string): string {
    const value = new FormData(form).get(name);
    return typeof value === 'string' ? value.trim() : '';
  }

  private setFieldError(form: HTMLFormElement, id: string, message: string): void {
    const input = form.querySelector<HTMLElement>(`#${id}`);
    const error = form.querySelector<HTMLElement>(`#${id}-error`);
    if (error) {
      error.textContent = message;
      error.hidden = message === '';
    }
    if (message) input?.setAttribute('aria-invalid', 'true');
    else input?.removeAttribute('aria-invalid');
  }

  private showError(message: string): void {
    if (!this.errorBox) return;
    this.errorBox.textContent = message;
    this.errorBox.hidden = message === '';
  }

  private validate(form: HTMLFormElement, name: string, email: string, message: string): boolean {
    const emailIssue = !email ? 'Escribe tu correo.' : EMAIL_REGEX.test(email) ? '' : 'Ingresa un correo electrónico válido.';
    const messageIssue = !message ? 'Escribe tu mensaje.' : message.length < 10 ? 'Tu mensaje es muy corto. Cuéntame un poco más.' : '';
    const issues: Array<[string, string]> = [
      ['name', name ? '' : 'Escribe tu nombre.'],
      ['email', emailIssue],
      ['message', messageIssue],
    ];
    issues.forEach(([id, text]) => this.setFieldError(form, id, text));

    const firstInvalid = issues.find(([, text]) => text !== '');
    if (firstInvalid) {
      form.querySelector<HTMLElement>(`#${firstInvalid[0]}`)?.focus();
      this.showError('Por favor, revisa los campos marcados.');
      return false;
    }
    this.showError('');
    return true;
  }

  private async submit(form: HTMLFormElement): Promise<void> {
    if (this.sending) return;
    const name = this.field(form, 'name');
    const phone = this.field(form, 'phone');
    const email = this.field(form, 'email');
    const message = this.field(form, 'message');
    if (!this.validate(form, name, email, message)) return;

    const accessKey = import.meta.env.PUBLIC_WEB3FORMS_ACCESS_KEY;
    if (!accessKey) {
      this.showError('El formulario no está disponible por ahora. Escríbeme por correo o redes sociales.');
      return;
    }

    this.sending = true;
    form.classList.add('is-sending');
    form.setAttribute('aria-busy', 'true');

    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: accessKey,
          nombre: name,
          email,
          telefono: phone,
          mensaje: message,
          servicio: this.selected(form)?.dataset.title ?? '',
          fecha_evento: this.field(form, 'event_date'),
          distrito: this.field(form, 'district'),
          nivel: this.field(form, 'level'),
          subject: this.field(form, 'subject') || SUBJECT,
          botcheck: form.querySelector<HTMLInputElement>('[name="botcheck"]')?.checked ? 'true' : '',
        }),
      });
      if (!response.ok) throw new Error('request failed');

      if (this.content) this.content.hidden = true;
      if (this.successBox) {
        this.successBox.hidden = false;
        this.successBox.focus();
      }
    } catch {
      this.showError('Hubo un problema al enviar tu mensaje. Revisa tu conexión e intenta de nuevo.');
    } finally {
      this.sending = false;
      form.classList.remove('is-sending');
      form.removeAttribute('aria-busy');
    }
  }
}

if (!customElements.get('c-contact-form')) customElements.define('c-contact-form', ContactForm);
