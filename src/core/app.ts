import { initThemeSync } from '@stores/theme';
import { currentPath, footerVisible } from '@stores/router';
import { normalizePath } from '@utils/path';
import { scroll } from './scroll';
import { initRouter } from './router';

// Lightweight custom elements (registered on every page).
import '@components/atoms/ResponsiveImage';
import '@components/atoms/CustomCursor';
import '@components/atoms/ParallaxTitle';
import '@components/molecules/WorkCard';
import '@components/molecules/NextWork';
import '@components/molecules/ContactForm';
import '@components/organisms/HeaderGlobal';
import '@components/organisms/NavDrawer';
import '@components/organisms/ServiceStack';
import '@components/organisms/WorkGalleryScroll';
import '@components/pages/HomePage';

let started = false;

/** Heavy elements (WebGL/Canvas intro) load only when they exist in the DOM. */
function loadLazyElements(): void {
  if (document.querySelector('c-hero-intro')) void import('@components/organisms/HeroIntro');
}

function syncActiveLinks(path: string): void {
  document.querySelectorAll<HTMLElement>('[data-nav-href]').forEach((el) => {
    const active = normalizePath(el.dataset.navHref ?? '') === path;
    el.classList.toggle('is-active', active);
    if (active) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
}

/** Idempotent client bootstrap: theme sync, Lenis and Swup. */
export function initApp(): void {
  if (started) return;
  started = true;

  scroll.init();
  initRouter();

  initThemeSync();
  currentPath.subscribe(syncActiveLinks);
  currentPath.subscribe(loadLazyElements);
  footerVisible.subscribe((visible) => {
    document.documentElement.dataset.footer = visible ? 'visible' : 'hidden';
  });

}
