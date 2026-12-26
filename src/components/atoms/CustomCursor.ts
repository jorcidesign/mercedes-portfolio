import { BasePage } from '../BasePage';
import { prefersReducedMotion } from '@utils/motion';
import { CONTENT_REPLACE_EVENT } from '@core/events';

type CursorState = 'default' | 'link' | 'image' | 'button';

const DOT_LERP = 0.35;
const RING_LERP = 0.1;

/** `<c-cursor>`: persistent custom cursor (lives outside #swup). */
export class CustomCursor extends BasePage {
  private mouse = { x: 0, y: 0 };
  private dotPos = { x: 0, y: 0 };
  private ringPos = { x: 0, y: 0 };
  private root: HTMLElement | null = null;
  private ringEl: HTMLElement | null = null;
  private dotEl: HTMLElement | null = null;
  private state: CursorState = 'default';
  private rafId = 0;
  private hasMoved = false;
  private isMoving = false;
  private lerpDot = DOT_LERP;
  private lerpRing = RING_LERP;

  protected override onEnter(): void {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) return;

    this.root = this.querySelector<HTMLElement>('.a-custom-cursor');
    this.ringEl = this.querySelector<HTMLElement>('.a-custom-cursor__ring');
    this.dotEl = this.querySelector<HTMLElement>('.a-custom-cursor__dot');
    if (!this.root) return;

    if (prefersReducedMotion()) {
      // No trailing: follow the pointer 1:1.
      this.lerpDot = 1;
      this.lerpRing = 1;
    }

    window.addEventListener('mousemove', this.onMouseMove, { passive: true });
    document.addEventListener('mouseover', this.onMouseOver);
    document.addEventListener('mouseout', this.onMouseOut);
    document.addEventListener('mouseleave', this.onDocumentLeave);
    document.addEventListener('mouseenter', this.onDocumentEnter);
    document.addEventListener(CONTENT_REPLACE_EVENT, this.resetState);
    this.addCleanup(() => {
      document.removeEventListener(CONTENT_REPLACE_EVENT, this.resetState);
      window.removeEventListener('mousemove', this.onMouseMove);
      document.removeEventListener('mouseover', this.onMouseOver);
      document.removeEventListener('mouseout', this.onMouseOut);
      document.removeEventListener('mouseleave', this.onDocumentLeave);
      document.removeEventListener('mouseenter', this.onDocumentEnter);
      cancelAnimationFrame(this.rafId);
    });
  }

  private onMouseMove = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;

    if (!this.hasMoved) {
      this.hasMoved = true;
      this.dotPos = { ...this.mouse };
      this.ringPos = { ...this.mouse };
      this.root?.classList.add('is-visible');
    }
    if (!this.isMoving) {
      this.isMoving = true;
      this.rafId = requestAnimationFrame(this.update);
    }
  };

  private onDocumentLeave = (): void => {
    this.root?.classList.remove('is-visible');
  };

  private onDocumentEnter = (): void => {
    if (this.hasMoved) this.root?.classList.add('is-visible');
  };

  private onMouseOver = (e: MouseEvent): void => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.tagName === 'IMG' || target.classList.contains('is-image')) this.setState('image');
    else if (target.closest('button') || target.classList.contains('is-button')) this.setState('button');
    else if (target.closest('a') || target.classList.contains('is-clickable')) this.setState('link');
  };

  private onMouseOut = (e: MouseEvent): void => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const interactive =
      target.closest('a, button') ||
      target.tagName === 'IMG' ||
      target.matches('.is-clickable, .is-image, .is-button');
    if (interactive) this.setState('default');
  };

  /** The hovered element is gone after a page swap: no mouseout will fire. */
  private resetState = (): void => this.setState('default');

  private setState(next: CursorState): void {
    if (this.state === next || !this.root) return;
    this.root.classList.remove('is-state-link', 'is-state-image', 'is-state-button');
    this.state = next;
    if (next !== 'default') this.root.classList.add(`is-state-${next}`);
  }

  private update = (): void => {
    this.dotPos.x += (this.mouse.x - this.dotPos.x) * this.lerpDot;
    this.dotPos.y += (this.mouse.y - this.dotPos.y) * this.lerpDot;
    this.ringPos.x += (this.mouse.x - this.ringPos.x) * this.lerpRing;
    this.ringPos.y += (this.mouse.y - this.ringPos.y) * this.lerpRing;

    if (this.dotEl) this.dotEl.style.transform = `translate3d(${this.dotPos.x}px, ${this.dotPos.y}px, 0)`;
    if (this.ringEl) this.ringEl.style.transform = `translate3d(${this.ringPos.x}px, ${this.ringPos.y}px, 0)`;

    const settled =
      Math.abs(this.mouse.x - this.dotPos.x) < 0.05 &&
      Math.abs(this.mouse.y - this.dotPos.y) < 0.05 &&
      Math.abs(this.mouse.x - this.ringPos.x) < 0.05 &&
      Math.abs(this.mouse.y - this.ringPos.y) < 0.05;

    if (settled) {
      this.dotPos = { ...this.mouse };
      this.ringPos = { ...this.mouse };
      this.isMoving = false;
      return;
    }
    this.rafId = requestAnimationFrame(this.update);
  };
}

if (!customElements.get('c-cursor')) customElements.define('c-cursor', CustomCursor);
