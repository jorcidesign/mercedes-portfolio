import { BasePage } from '../BasePage';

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

    this.addCleanup(() => {
      form.removeEventListener('submit', onSubmit);
      phone?.removeEventListener('input', onPhoneInput);
    });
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
          subject: SUBJECT,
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
