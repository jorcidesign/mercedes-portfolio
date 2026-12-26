import { initThemeSync } from '@stores/theme';
import { currentPath, footerVisible } from '@stores/router';
import { normalizePath } from '@utils/path';
import { prefersReducedMotion } from '@utils/motion';
import { scroll } from './scroll';
import { initRouter } from './router';

// Lightweight custom elements (registered on every page).
import '@components/atoms/ResponsiveImage';
import '@components/atoms/CustomCursor';
import '@components/atoms/ParallaxTitle';
import '@components/molecules/WorkCard';
import '@components/molecules/NextWork';
import '@components/atoms/WhatsAppFab';
import '@components/molecules/ContactForm';
import '@components/organisms/HeaderGlobal';
import '@components/organisms/NavDrawer';
import '@components/organisms/ServiceStack';
import '@components/organisms/WorkGalleryScroll';

let started = false;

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
  footerVisible.subscribe((visible) => {
    document.documentElement.dataset.footer = visible ? 'visible' : 'hidden';
  });

  // WebGL hover effect: desktop pointers only, never with reduced motion.
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion()) {
    void import('@/graphics/HoverDistortion').then(({ initHoverDistortion }) => initHoverDistortion());
  }
}
