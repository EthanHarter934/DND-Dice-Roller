import { serialize, type Term } from './parser';
import { secureRandomInt, type Rng } from './rng';

export interface DieResult {
  sides: number;
  value: number;
  /** Face before a reroll-once replaced it. */
  original?: number;
  dropped: boolean;
}

export interface TermResult {
  term: Term;
  dice: DieResult[];
  subtotal: number;
}

export interface RollResult {
  formula: string;
  total: number;
  terms: TermResult[];
  /** Natural 20 or 1 when the formula has exactly one d20 group keeping one die. */
  natural: 20 | 1 | null;
}

export function roll(terms: Term[], rng: Rng = secureRandomInt): RollResult {
  const results: TermResult[] = terms.map((term) => {
    if (term.kind === 'const') return { term, dice: [], subtotal: term.sign * term.value };

    const dice: DieResult[] = Array.from({ length: term.count }, () => {
      const first = rng(term.sides);
      if (term.rerollAtOrBelow !== undefined && first <= term.rerollAtOrBelow) {
        return { sides: term.sides, value: rng(term.sides), original: first, dropped: false };
      }
      return { sides: term.sides, value: first, dropped: false };
    });

    if (term.keep) {
      // Ascending by value; ties broken by position so results are stable.
      const order = dice.map((_, i) => i).sort((a, b) => dice[a].value - dice[b].value || a - b);
      const { type, n } = term.keep;
      const keptIdx =
        type === 'kh' ? order.slice(-n) : type === 'kl' ? order.slice(0, n) : order.slice(n);
      const kept = new Set(keptIdx);
      dice.forEach((d, i) => (d.dropped = !kept.has(i)));
    }

    const sum = dice.reduce((acc, d) => acc + (d.dropped ? 0 : d.value), 0);
    return { term, dice, subtotal: term.sign * sum };
  });

  const d20Groups = results.filter((r) => r.term.kind === 'dice' && r.term.sides === 20 && !r.term.percent);
  let natural: 20 | 1 | null = null;
  if (d20Groups.length === 1) {
    const kept = d20Groups[0].dice.filter((d) => !d.dropped);
    if (kept.length === 1 && (kept[0].value === 20 || kept[0].value === 1)) natural = kept[0].value;
  }

  return {
    formula: serialize(terms),
    total: results.reduce((acc, r) => acc + r.subtotal, 0),
    terms: results,
    natural,
  };
}

/** Compact text breakdown, e.g. "[18, (4)] + 5". Dropped dice are wrapped in parentheses. */
export function describe(result: RollResult): string {
  return result.terms
    .map((r, idx) => {
      const body =
        r.term.kind === 'const'
          ? String(r.term.value)
          : `[${r.dice.map((d) => (d.dropped ? `(${d.value})` : String(d.value))).join(', ')}]`;
      if (idx === 0) return r.term.sign < 0 ? `-${body}` : body;
      return `${r.term.sign < 0 ? ' − ' : ' + '}${body}`;
    })
    .join('');
}
