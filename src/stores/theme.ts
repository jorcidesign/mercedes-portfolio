import { atom } from 'nanostores';

export type Theme = 'light' | 'dark';

export const themeStore = atom<Theme>('dark');

export function setTheme(theme: Theme): void {
  themeStore.set(theme);
}

/** Applies the theme to <html data-theme> and to every `[data-theme-aware]` element. */
function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll<HTMLElement>('[data-theme-aware]').forEach((el) => {
    el.classList.remove('theme-light', 'theme-dark');
    el.classList.add(`theme-${theme}`);
  });
}

/** Re-applies the current theme (e.g. after Swup replaces content). */
export function syncTheme(): void {
  applyTheme(themeStore.get());
}

/** Starts syncing the store with the DOM. Returns the unsubscribe function. */
export function initThemeSync(): () => void {
  return themeStore.subscribe(applyTheme);
}
