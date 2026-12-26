/**
 * Base class for page-level custom elements (`<c-*>`).
 * Lifecycle: onEnter (connected) → onLeave (disconnected) → cleanup.
 */
export abstract class BasePage extends HTMLElement {
  private cleanups: Array<() => void> = [];

  connectedCallback(): void {
    this.onEnter();
  }

  disconnectedCallback(): void {
    this.onLeave();
    this.cleanup();
  }

  protected onEnter(): void {}

  protected onLeave(): void {}

  /** Register a teardown (listeners, rAF, observers) to run on leave. */
  protected addCleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  protected cleanup(): void {
    for (const fn of this.cleanups.splice(0)) fn();
  }
}
