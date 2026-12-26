import { BasePage } from '../BasePage';
import { scroll } from '@core/scroll';
import { setHeaderVisible } from '@core/header';
import { setTheme } from '@stores/theme';
import { prefersReducedMotion } from '@utils/motion';

// Event names are duplicated on purpose: HeroIntro is lazy-loaded and must not be imported eagerly.
const INTRO_REVEALED_EVENT = 'hero-intro:revealed';
const INTRO_COMPLETE_EVENT = 'hero-intro:complete';

/**
 * `<c-home-page>`: owns the Home timeline. Hides the header and locks scroll while the
 * intro plays; restores both when it completes or when the user leaves the page.
 */
export class HomePage extends BasePage {
  private scrollLocked = false;

  protected override onEnter(): void {
    setTheme('dark');

    if (!prefersReducedMotion()) {
      setHeaderVisible(false);
      scroll.lock();
      this.scrollLocked = true;
    } else {
      setHeaderVisible(true);
    }

    const onRevealed = (): void => {
      // The header sits over the black intro: light theme.
      setTheme('light');
      setHeaderVisible(true);
    };
    const onComplete = (): void => {
      setTheme('dark');
      setHeaderVisible(true);
      this.unlockScroll();
    };

    this.addEventListener(INTRO_REVEALED_EVENT, onRevealed);
    this.addEventListener(INTRO_COMPLETE_EVENT, onComplete);
    this.addCleanup(() => {
      this.removeEventListener(INTRO_REVEALED_EVENT, onRevealed);
      this.removeEventListener(INTRO_COMPLETE_EVENT, onComplete);
    });
  }

  protected override onLeave(): void {
    setTheme('dark');
    setHeaderVisible(true);
    this.unlockScroll();
  }

  private unlockScroll(): void {
    if (!this.scrollLocked) return;
    this.scrollLocked = false;
    scroll.unlock();
  }
}

if (!customElements.get('c-home-page')) customElements.define('c-home-page', HomePage);
