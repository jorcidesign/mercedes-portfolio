import { prefersReducedMotion } from '@utils/motion';

const FRAME_SELECTOR = '.a-image-reveal__frame';
const DURATION_MS = 650;
const EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';
const CAPTURE_TIMEOUT_MS = 8000;
const DECODE_TIMEOUT_MS = 400;
const DISSOLVE_MS = 200;

type GhostState = 'idle' | 'captured' | 'flying';

/**
 * Shared-element flight (card → detail). Every code path ends in `cleanup()`
 * so state never gets stuck.
 */
export class GhostManager {
  private static instance: GhostManager | null = null;

  private ghostFrame: HTMLElement | null = null;
  private ghostImg: HTMLImageElement | null = null;
  private sourceFrame: HTMLElement | null = null;
  private state: GhostState = 'idle';
  private timers: number[] = [];

  private constructor() {}

  static getInstance(): GhostManager {
    if (!GhostManager.instance) GhostManager.instance = new GhostManager();
    return GhostManager.instance;
  }

  hasGhost(): boolean {
    return this.state === 'captured';
  }

  capture(sourceElement: HTMLElement | null): void {
    this.cleanup();
    if (!sourceElement || prefersReducedMotion()) return;

    const frame = sourceElement.querySelector<HTMLElement>(FRAME_SELECTOR) ?? sourceElement;
    const img = sourceElement.querySelector('img');
    if (!img) return;

    const frameRect = frame.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const frameStyle = getComputedStyle(frame);
    const imgStyle = getComputedStyle(img);

    const ghostFrame = document.createElement('div');
    ghostFrame.setAttribute('aria-hidden', 'true');
    Object.assign(ghostFrame.style, {
      position: 'fixed',
      top: `${frameRect.top}px`,
      left: `${frameRect.left}px`,
      width: `${frameRect.width}px`,
      height: `${frameRect.height}px`,
      overflow: 'hidden',
      borderRadius: frameStyle.borderRadius || '0px',
      zIndex: '999999',
      transform: 'translateZ(0)',
      transition: 'none',
      pointerEvents: 'none',
    });

    const ghostImg = document.createElement('img');
    ghostImg.src = img.currentSrc || img.src;
    ghostImg.alt = '';
    Object.assign(ghostImg.style, {
      position: 'absolute',
      top: `${imgRect.top - frameRect.top}px`,
      left: `${imgRect.left - frameRect.left}px`,
      width: `${imgRect.width}px`,
      height: `${imgRect.height}px`,
      objectFit: imgStyle.objectFit || 'cover',
      objectPosition: imgStyle.objectPosition || 'center',
      transition: 'none',
      margin: '0',
      padding: '0',
    });

    ghostFrame.appendChild(ghostImg);
    document.body.appendChild(ghostFrame);
    frame.style.visibility = 'hidden';

    this.ghostFrame = ghostFrame;
    this.ghostImg = ghostImg;
    this.sourceFrame = frame;
    this.state = 'captured';

    // Safety net: navigation never reached the detail page.
    this.timers.push(
      window.setTimeout(() => {
        if (this.state === 'captured') this.cleanup();
      }, CAPTURE_TIMEOUT_MS),
    );
  }

  async animateTo(targetElement: HTMLElement | null): Promise<void> {
    const ghostFrame = this.ghostFrame;
    const ghostImg = this.ghostImg;
    if (this.state !== 'captured' || !ghostFrame || !ghostImg || !targetElement) {
      this.cleanup();
      return;
    }

    const targetFrame = targetElement.querySelector<HTMLElement>(FRAME_SELECTOR) ?? targetElement;
    const targetImg = targetElement.querySelector('img');
    if (!targetImg) {
      this.cleanup();
      return;
    }

    this.state = 'flying';
    targetFrame.style.visibility = 'hidden';

    try {
      await Promise.race([targetImg.decode().catch(() => undefined), this.wait(DECODE_TIMEOUT_MS)]);
      await this.nextFrames(2);
      const frameRect = targetFrame.getBoundingClientRect();
      const imgRect = targetImg.getBoundingClientRect();
      const frameStyle = getComputedStyle(targetFrame);
      const imgStyle = getComputedStyle(targetImg);

      void ghostFrame.offsetHeight; // forced reflow before transitioning

      const transition = `all ${DURATION_MS}ms ${EASING}`;
      Object.assign(ghostFrame.style, {
        transition,
        top: `${frameRect.top}px`,
        left: `${frameRect.left}px`,
        width: `${frameRect.width}px`,
        height: `${frameRect.height}px`,
        borderRadius: frameStyle.borderRadius,
      });
      Object.assign(ghostImg.style, {
        transition,
        top: `${imgRect.top - frameRect.top}px`,
        left: `${imgRect.left - frameRect.left}px`,
        width: `${imgRect.width}px`,
        height: `${imgRect.height}px`,
        objectPosition: imgStyle.objectPosition,
      });

      await this.wait(DURATION_MS);

      // Reveal the real image underneath and dissolve the ghost over it.
      targetFrame.style.visibility = 'visible';
      ghostFrame.style.transition = `opacity ${DISSOLVE_MS}ms ease`;
      ghostFrame.style.opacity = '0';
      await this.wait(DISSOLVE_MS);
    } finally {
      targetFrame.style.visibility = 'visible';
      this.cleanup();
    }
  }

  cleanup(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    this.ghostFrame?.remove();
    if (this.sourceFrame?.isConnected) this.sourceFrame.style.visibility = 'visible';
    this.ghostFrame = null;
    this.ghostImg = null;
    this.sourceFrame = null;
    this.state = 'idle';
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.timers.push(window.setTimeout(resolve, ms));
    });
  }

  private nextFrames(count: number): Promise<void> {
    return new Promise((resolve) => {
      const step = (remaining: number): void => {
        if (remaining <= 0) resolve();
        else requestAnimationFrame(() => step(remaining - 1));
      };
      step(count);
    });
  }
}
