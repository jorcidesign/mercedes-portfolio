/**
 * Below this, work detail is a native vertical gallery instead of the horizontal track.
 * CSS can't import it: the same literal is repeated in the `@media` rules.
 */
export const MOBILE_GALLERY_QUERY = '(max-width: 48em), (pointer: coarse) and (max-width: 64em)';

/** `sizes` entries for images that are full width in that gallery. */
export const MOBILE_GALLERY_SIZES = '(max-width: 48em) 100vw, (pointer: coarse) and (max-width: 64em) 100vw';
