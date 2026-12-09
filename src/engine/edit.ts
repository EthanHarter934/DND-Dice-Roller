import { parse, serialize, type DiceTerm, type Term } from './parser';

// Every control in the UI is a pure (formula) => formula function, so the formula text is the only state.

const isDiceOf = (t: Term, sides: number): t is DiceTerm =>
  t.kind === 'dice' && t.sides === sides && t.sign > 0;
const isBare = (t: DiceTerm) => !t.keep && t.rerollAtOrBelow === undefined;

/** Puts constants last so the modifier always reads at the end. */
function withModifier(dice: Term[], modifier: number): Term[] {
  const out: Term[] = dice.filter((t) => t.kind === 'dice');
  if (modifier !== 0) out.push({ kind: 'const', sign: modifier < 0 ? -1 : 1, value: Math.abs(modifier) });
  return out;
}

export function getModifier(terms: Term[]): number {
  return terms.reduce((acc, t) => (t.kind === 'const' ? acc + t.sign * t.value : acc), 0);
}

/** Count of positive dice of a size, for the tray badges. */
export function countDice(terms: Term[], sides: number): number {
  return terms.reduce((acc, t) => (isDiceOf(t, sides) ? acc + t.count : acc), 0);
}

export function addDie(formula: string, sides: number, delta: 1 | -1): string {
  const parsed = parse(formula);
  if (!parsed.ok) {
    if (delta < 0) return formula;
    const trimmed = formula.trim().replace(/[+-]\s*$/, '').trim();
    return trimmed ? `${trimmed} + 1d${sides}` : `1d${sides}`;
  }
  const terms = parsed.terms.map((t) => ({ ...t }));
  const matches = terms.filter((t): t is DiceTerm => isDiceOf(t, sides));

  if (delta > 0) {
    const bare = matches.find(isBare);
    if (bare) bare.count++;
    else terms.push({ kind: 'dice', sign: 1, count: 1, sides });
  } else {
    const target = [...matches].reverse().find(isBare) ?? matches[matches.length - 1];
    if (!target) return formula;
    target.count--;
    if (target.count === 0) terms.splice(terms.indexOf(target), 1);
    else if (target.keep) {
      const { type, n } = target.keep;
      if (type === 'dl' && n >= target.count) delete target.keep;
      else if (type !== 'dl' && n > target.count) target.keep = { type, n: target.count };
    }
  }
  return serialize(withModifier(terms, getModifier(terms)));
}

export function adjustModifier(formula: string, delta: number): string {
  const parsed = parse(formula);
  if (!parsed.ok) return formula;
  return serialize(withModifier(parsed.terms, getModifier(parsed.terms) + delta));
}

export type Mode = 'normal' | 'advantage' | 'disadvantage';

function d20Terms(terms: Term[]): DiceTerm[] {
  return terms.filter((t): t is DiceTerm => t.kind === 'dice' && t.sides === 20 && !t.percent);
}

function modeOf(t: DiceTerm): Mode | null {
  if (t.sign < 0) return null;
  if (t.count === 1 && !t.keep) return 'normal';
  if (t.count === 2 && t.keep?.n === 1 && t.keep.type === 'kh') return 'advantage';
  if (t.count === 2 && t.keep?.n === 1 && t.keep.type === 'kl') return 'disadvantage';
  return null;
}

/**
 * The mode the formula is currently in, plus whether the mode buttons can rewrite it.
 * Enabled when the formula is empty or valid with no d20 (buttons add one) or exactly one simple d20.
 */
export function getMode(formula: string): { mode: Mode | null; enabled: boolean } {
  if (!formula.trim()) return { mode: null, enabled: true };
  const parsed = parse(formula);
  if (!parsed.ok) return { mode: null, enabled: false };
  const d20s = d20Terms(parsed.terms);
  if (d20s.length === 0) return { mode: null, enabled: true };
  if (d20s.length > 1) return { mode: null, enabled: false };
  const mode = modeOf(d20s[0]);
  return { mode, enabled: mode !== null };
}

export function setMode(formula: string, mode: Mode): string {
  if (!getMode(formula).enabled) return formula;
  const parsed = parse(formula);
  const terms = parsed.ok ? parsed.terms.map((t) => ({ ...t })) : [];
  let d20 = d20Terms(terms)[0];
  if (!d20) {
    d20 = { kind: 'dice', sign: 1, count: 1, sides: 20 };
    terms.unshift(d20);
  }
  if (mode === 'normal') {
    d20.count = 1;
    delete d20.keep;
  } else {
    d20.count = 2;
    d20.keep = { type: mode === 'advantage' ? 'kh' : 'kl', n: 1 };
  }
  return serialize(terms);
}

/** Lowest and highest possible totals. */
export function rangeOf(terms: Term[]): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const t of terms) {
    if (t.kind === 'const') {
      lo += t.sign * t.value;
      hi += t.sign * t.value;
      continue;
    }
    const kept = !t.keep ? t.count : t.keep.type === 'dl' ? t.count - t.keep.n : t.keep.n;
    const [min, max] = [kept, kept * t.sides];
    if (t.sign > 0) {
      lo += min;
      hi += max;
    } else {
      lo -= max;
      hi -= min;
    }
  }
  return [lo, hi];
}

/** Critical hit: double the number of every non-d20 die. Keep/drop counts stay the same. */
export function critExpand(terms: Term[]): Term[] {
  return terms.map((t) =>
    t.kind === 'dice' && !(t.sides === 20 && !t.percent) ? { ...t, count: t.count * 2 } : t,
  );
}
