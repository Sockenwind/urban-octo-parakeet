import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error node's own modules have no types here (no @types/node)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { parseSync } from 'rolldown/utils';
import { Rng } from '../src/core/rng';
import { T, setLang, textsOf, LANGS } from '../src/i18n';
import { generateItem, itemName, startWeapon } from '../src/items/itemGen';
import { validateItem } from '../src/game/save';
import { MemoryStore, setStorage, KEYS, storage } from '../src/platform/storage';
import { saveLang, startLang } from '../src/platform/language';

afterEach(() => setLang('de'));

/** Every key, list length and kind of value of a text tree, as one flat list. */
function shape(v: unknown, path = ''): string[] {
  if (typeof v === 'function') return [`${path}()`];
  if (Array.isArray(v)) return [`${path}[${v.length}]`, ...v.flatMap((x, i) => shape(x, `${path}[${i}]`))];
  if (v && typeof v === 'object') return Object.keys(v).sort().flatMap((k) => shape((v as Record<string, unknown>)[k], `${path}.${k}`));
  return [`${path}:${typeof v}`];
}

describe('languages', () => {
  it('fill the same shape: keys, list lengths, functions', () => {
    const de = shape(textsOf('de'));
    for (const l of LANGS) expect(shape(textsOf(l))).toEqual(de);
  });

  it('leave no German in the English texts', () => {
    const texts: string[] = [];
    const collect = (v: unknown): void => {
      if (typeof v === 'string') texts.push(v);
      else if (typeof v === 'function') {
        // functions get numbers (amounts, levels) or words; whichever they take, the result shows their wording
        for (const arg of [3, 'Asche']) {
          try {
            const r = (v as (...a: unknown[]) => unknown)(arg, arg, arg, arg);
            if (typeof r === 'string') texts.push(r);
          } catch {
            /* needs another kind of argument */
          }
        }
      } else if (v && typeof v === 'object') Object.values(v).forEach(collect);
    };
    collect(textsOf('en'));
    const names = /Deutsch|Matthäus|Asche/g;
    const german = texts.filter((t) => /[äöüÄÖÜß]|\b(und|der|das|nicht|ist|mit|ein|eine|zu|auf|von|Ebene|Stufe|Splitter|Glut)\b/.test(t.replace(names, '')));
    expect(german).toEqual([]);
  });

  it('switch the live texts', () => {
    setLang('en');
    expect(T).toBe(textsOf('en'));
    setLang('de');
    expect(T.pause.resume).toBe('Weiter');
  });

  it('start in ?lang, then the stored choice, then the system language, else English', () => {
    setStorage(new MemoryStore());
    expect(startLang(null, ['de-DE', 'en'])).toBe('de');
    expect(startLang(null, ['fr-FR', 'en-GB'])).toBe('en');
    expect(startLang(null, ['ja'])).toBe('en');
    saveLang('de');
    expect(storage().get(KEYS.lang)).toBe('de');
    expect(startLang(null, ['en-US'])).toBe('de');
    expect(startLang('en', ['de-DE'])).toBe('en');
    expect(startLang('xx', ['en-US'])).toBe('de');
  });

  it('name items in the current language, also after loading a save', () => {
    const rng = new Rng(9);
    const rare = generateItem(rng, 6, { rarity: 'rare' });
    const magic = generateItem(rng, 6, { rarity: 'magic', base: 'kurzschwert' });
    const unique = generateItem(rng, 6, { unique: 'kohlenzahn' });
    const start = startWeapon();
    expect(rare.rare).toBeDefined();
    expect(start.named).toBe('startWeapon');
    setLang('en');
    for (const it of [rare, magic, unique, start]) {
      const back = validateItem(JSON.parse(JSON.stringify(it)))!;
      expect(back.name).toBe(itemName(it));
    }
    expect(itemName(start)).toBe(T.startWeapon);
    expect(itemName(unique)).toBe(T.uniques.kohlenzahn.name);
    expect(itemName(rare)).toBe(T.rareFirst[rare.rare![0]] + T.rareSecond[rare.rare![1]]);
  });

  it('read the German names of saves from before V13', () => {
    const de = textsOf('de');
    const rare = { uid: 5, base: 'kurzschwert', slot: 'weapon', rarity: 'rare', ilvl: 4, name: de.rareFirst[3] + de.rareSecond[7], affixes: [], dmgMin: 4, dmgMax: 8, seed: 3 };
    expect(validateItem(rare)!.rare).toEqual([3, 7]);
    const lamp = { uid: 6, base: 'grubenlampe', slot: 'lantern', rarity: 'common', ilvl: 1, name: de.startLantern, affixes: [], glutMax: 0, seed: 23 };
    setLang('en');
    const it = validateItem(lamp)!;
    expect(it.named).toBe('startLantern');
    expect(it.name).toBe(T.startLantern);
  });

  it('take no text at module load: the language is chosen after the modules are loaded', () => {
    const walk = (d: string): string[] =>
      (readdirSync(d) as string[]).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : f.endsWith('.ts') ? [`${d}/${f}`] : []));
    const FN = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'MethodDefinition', 'PropertyDefinition']);
    const found: string[] = [];
    for (const file of walk('src')) {
      if (file.startsWith('src/i18n')) continue;
      const code: string = readFileSync(file, 'utf8');
      const { program } = parseSync(file, code);
      const names = new Set<string>();
      for (const st of program.body as unknown as Array<Record<string, any>>)
        if (st.type === 'ImportDeclaration' && /i18n/.test(st.source.value) && st.importKind !== 'type')
          for (const s of st.specifiers) if (s.importKind !== 'type' && s.imported?.name !== 'LANGS') names.add(s.local.name);
      if (!names.size) continue;
      const visit = (n: unknown, inFn: boolean): void => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach((c) => visit(c, inFn));
        const o = n as Record<string, any>;
        if (o.type === 'ImportDeclaration') return;
        if (FN.has(o.type) && !(o.type === 'PropertyDefinition' && o.static)) inFn = true;
        if (!inFn && o.type === 'Identifier' && names.has(o.name)) found.push(`${file}:${code.slice(0, o.start).split('\n').length}`);
        for (const k of Object.keys(o)) if (k !== 'type' && k !== 'start' && k !== 'end') visit(o[k], inFn);
      };
      visit(program, false);
    }
    expect(found).toEqual([]);
  });
});
