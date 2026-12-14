import { LANGS, type Lang } from '../i18n/types';
import { KEYS, storage } from './storage';

// Which language the game starts in. The desktop build will ask Steam for the player's language instead of the browser.

const asLang = (v: string | null | undefined): Lang | null => {
  const l = (v ?? '').slice(0, 2).toLowerCase();
  return (LANGS as readonly string[]).includes(l) ? (l as Lang) : null;
};

const systemLangs = (): readonly string[] => (typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]));

/** `?lang=` first, then the player's choice, then the first of the system's languages the game knows, else English. */
export function startLang(param: string | null, system: readonly string[] = systemLangs()): Lang {
  const chosen = asLang(param) ?? asLang(storage().get(KEYS.lang));
  if (chosen) return chosen;
  for (const s of system) {
    const l = asLang(s);
    if (l) return l;
  }
  return 'en';
}

export function saveLang(l: Lang): void {
  storage().set(KEYS.lang, l);
}
