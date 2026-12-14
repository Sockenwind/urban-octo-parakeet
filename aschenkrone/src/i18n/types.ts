/**
 * The shape every language has to fill: the German texts with their literal strings widened, so that another
 * language may say something else but has to say all of it (same keys, same functions, same list lengths are up to
 * the tests).
 */
export type Widen<V> = V extends string
  ? string
  : V extends number
    ? number
    : V extends boolean
      ? boolean
      : V extends (...args: infer A) => infer R
        ? (...args: A) => Widen<R>
        : V extends readonly (infer U)[]
          ? readonly Widen<U>[]
          : V extends object
            ? { readonly [K in keyof V]: Widen<V[K]> }
            : V;

export type Lang = 'de' | 'en';
export const LANGS: readonly Lang[] = ['de', 'en'];
