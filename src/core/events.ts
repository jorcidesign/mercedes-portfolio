/** Document event dispatched after Swup swaps the page content. */
export const CONTENT_REPLACE_EVENT = 'app:content-replace';

/** Fired by the contact form; `detail.message` is the WhatsApp text ('' to restore the default). */
export const CONTACT_SERVICE_CHANGE_EVENT = 'contact:service-change';

export interface ContactServiceChangeDetail {
  message: string;
}
