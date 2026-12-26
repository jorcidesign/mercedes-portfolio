import Swup from 'swup';
import SwupHeadPlugin from '@swup/head-plugin';
import SwupPreloadPlugin from '@swup/preload-plugin';
import SwupScriptsPlugin from '@swup/scripts-plugin';
import { currentPath, footerVisible } from '@stores/router';
import { setTheme, syncTheme, type Theme } from '@stores/theme';
import { isWorkDetailPath, normalizePath } from '@utils/path';
import { GhostManager } from './GhostManager';
import { TransitionManager } from './TransitionManager';
import { scroll } from './scroll';

let swup: Swup | null = null;

/** Optional per-page theme: `<div data-page-theme="light|dark">` inside #swup. */
function readPageTheme(): Theme | null {
  const value = document.querySelector<HTMLElement>('#swup [data-page-theme]')?.dataset.pageTheme;
  return value === 'light' || value === 'dark' ? value : null;
}

function syncRouteState(): void {
  const path = normalizePath(window.location.pathname);
  currentPath.set(path);
  footerVisible.set(!isWorkDetailPath(path));
  const pageTheme = readPageTheme();
  if (pageTheme) setTheme(pageTheme);
  syncTheme();
}

export function initRouter(): Swup {
  if (swup) return swup;

  const transition = TransitionManager.getInstance();
  const ghost = GhostManager.getInstance();

  const instance = new Swup({
    containers: ['#swup'],
    animationSelector: false,
    plugins: [
      new SwupPreloadPlugin(),
      new SwupHeadPlugin(),
      new SwupScriptsPlugin({ head: false, body: false, optin: true }),
    ],
  });
  swup = instance;

  instance.hooks.on('visit:start', async (visit) => {
    document.dispatchEvent(new CustomEvent('nav-drawer:request-close'));

    // Home owns its custom curtain; shared-element flights replace the generic curtain.
    const toHome = normalizePath(new URL(visit.to.url, window.location.origin).pathname) === '/';
    if (!toHome && !ghost.hasGhost()) await transition.startLoading();
  });

  instance.hooks.on('content:replace', () => {
    scroll.reset();
    syncRouteState();
  });

  instance.hooks.on('page:view', () => {
    scroll.resize();
    const target = document.querySelector<HTMLElement>('[data-ghost-target]');
    void ghost.animateTo(target);
    void transition.finishLoading();
  });


  syncRouteState();
  return instance;
}

/** Programmatic Swup navigation (falls back to a full page load). */
export function navigateTo(url: string): void {
  if (swup) void swup.navigate(url);
  else window.location.assign(url);
}
