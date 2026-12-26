/** Shows/hides the persistent global header (it lives outside #swup). */
export function setHeaderVisible(visible: boolean): void {
  document.getElementById('main-header')?.classList.toggle('is-visible', visible);
}
