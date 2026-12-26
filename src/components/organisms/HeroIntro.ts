import { BasePage } from '../BasePage';
import { prefersReducedMotion } from '@utils/motion';
import { LogoCurtain } from '@components/molecules/LogoCurtain';
import { SignatureDraw } from '@components/atoms/SignatureDraw';
import { HeroCanvas } from '@components/atoms/HeroCanvas';
import { HeroTextCanvas } from '@components/atoms/HeroTextCanvas';

export const INTRO_REVEALED_EVENT = 'hero-intro:revealed';
export const INTRO_COMPLETE_EVENT = 'hero-intro:complete';

const EXIT_STEP = 0.012;
const SWIPE_THRESHOLD = 30;

/**
 * `<c-hero-intro>`: curtain → text strokes → signature → WebGL reveal, then waits for
 * the user's first scroll gesture to fade out. Emits `hero-intro:revealed` (header can
 * show) and `hero-intro:complete` (scroll can unlock). Everything is released on leave.
 */
export class HeroIntro extends BasePage {
  private section: HTMLElement | null = null;
  private rafId = 0;
  private timers: number[] = [];
  private dead = false;
  private listening = false;
  private exiting = false;
  private exitProgress = 0;
  private touchStartY = 0;

  protected override onEnter(): void {
    this.section = this.querySelector<HTMLElement>('.o-hero-intro');
    this.addCleanup(() => this.release());

    if (prefersReducedMotion()) {
      this.finishImmediately();
      return;
    }
    void this.playEntrance();
  }

  private finishImmediately(): void {
    this.dispatchEvent(new CustomEvent(INTRO_REVEALED_EVENT, { bubbles: true }));
    this.dispatchEvent(new CustomEvent(INTRO_COMPLETE_EVENT, { bubbles: true }));
    this.remove();
  }

  private async playEntrance(): Promise<void> {
    const curtain = this.querySelector('c-logo-curtain');
    const text = this.querySelector('c-hero-text-canvas');
    const signature = this.querySelector('c-signature-draw');
    const canvas = this.querySelector('c-hero-canvas');

    if (curtain instanceof LogoCurtain) await curtain.play();
    if (this.dead) return;
    curtain?.remove();

    if (text instanceof HeroTextCanvas) await text.playIntro();
    if (this.dead) return;

    if (signature instanceof SignatureDraw) void signature.play();
    if (canvas instanceof HeroCanvas) await canvas.playFadeIn();
    if (this.dead) return;

    this.timers.push(window.setTimeout(() => this.section?.classList.add('is-arrow-visible'), 800));
    this.dispatchEvent(new CustomEvent(INTRO_REVEALED_EVENT, { bubbles: true }));
    this.startListeningForExit();
  }

  private startListeningForExit(): void {
    this.listening = true;
    window.addEventListener('wheel', this.onUserScroll, { passive: true });
    window.addEventListener('keydown', this.onUserScroll, { passive: true });
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
  }

  private stopListening(): void {
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener('wheel', this.onUserScroll);
    window.removeEventListener('keydown', this.onUserScroll);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
  }

  private onTouchStart = (e: TouchEvent): void => {
    this.touchStartY = e.touches[0]?.clientY ?? 0;
  };

  private onTouchMove = (e: TouchEvent): void => {
    const y = e.touches[0]?.clientY ?? this.touchStartY;
    if (Math.abs(this.touchStartY - y) > SWIPE_THRESHOLD) this.onUserScroll();
  };

  private onUserScroll = (): void => {
    if (this.exiting || this.dead) return;
    this.exiting = true;
    this.stopListening();
    this.rafId = requestAnimationFrame(this.exitLoop);
  };

  private exitLoop = (): void => {
    if (this.dead || !this.section) return;
    this.exitProgress = Math.min(this.exitProgress + EXIT_STEP, 1);

    if (this.exitProgress >= 1) {
      this.section.classList.add('is-hidden');
      this.dispatchEvent(new CustomEvent(INTRO_COMPLETE_EVENT, { bubbles: true }));
      this.remove();
      return;
    }
    this.section.style.opacity = String(1 - this.exitProgress);
    this.section.style.transform = `scale(${1 + this.exitProgress * 0.15})`;
    this.rafId = requestAnimationFrame(this.exitLoop);
  };

  private release(): void {
    this.dead = true;
    cancelAnimationFrame(this.rafId);
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    this.stopListening();
  }
}

if (!customElements.get('c-hero-intro')) customElements.define('c-hero-intro', HeroIntro);
