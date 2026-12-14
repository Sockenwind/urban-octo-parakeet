import { DE, type Texts } from './de';
import { EN } from './en';
import type { Lang } from './types';

export type { Texts } from './de';
export { LANGS, type Lang } from './types';

const TEXTS: Record<Lang, Texts> = { de: DE, en: EN };

/**
 * All player-facing texts in the chosen language. A live binding: it is set once at start (`setLang`), before the
 * game builds its windows, so nothing may copy a text at module load (`npm test` checks that). Changing the
 * language later reloads the page.
 */
export let T: Texts = DE;
export let lang: Lang = 'de';

export function setLang(l: Lang): void {
  lang = l;
  T = TEXTS[l];
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/** The texts of one language, e.g. to recognise names in old save games. */
export function textsOf(l: Lang): Texts {
  return TEXTS[l];
}
