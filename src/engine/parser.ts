export type KeepType = 'kh' | 'kl' | 'dl';

export interface DiceTerm {
  kind: 'dice';
  sign: 1 | -1;
  count: number;
  sides: number;
  percent?: boolean;
  keep?: { type: KeepType; n: number };
  rerollAtOrBelow?: number;
}

export interface ConstTerm {
  kind: 'const';
  sign: 1 | -1;
  value: number;
}

export type Term = DiceTerm | ConstTerm;

export type ParseResult = { ok: true; terms: Term[] } | { ok: false; error: string };

export const LIMITS = { perTerm: 100, total: 200, sides: 1000, terms: 20 } as const;

const fail = (error: string): ParseResult => ({ ok: false, error });

/** Validates limits that also apply to formulas built by code (e.g. crit doubling). */
export function checkLimits(terms: Term[]): string | null {
  if (terms.length > LIMITS.terms) return `Use at most ${LIMITS.terms} terms`;
  let total = 0;
  for (const t of terms) {
    if (t.kind !== 'dice') continue;
    if (t.count > LIMITS.perTerm) return `Roll at most ${LIMITS.perTerm} dice per group`;
    total += t.count;
  }
  if (total > LIMITS.total) return `Roll at most ${LIMITS.total} dice at once`;
  return null;
}

export function parse(input: string): ParseResult {
  const s = input.replace(/\s+/g, '').toLowerCase();
  if (!s) return fail('Type a formula, like 1d20+5');

  let i = 0;
  const readInt = (): number | null => {
    const m = /^\d+/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const atTermEnd = () => i >= s.length || s[i] === '+' || s[i] === '-';

  const terms: Term[] = [];
  while (i < s.length) {
    let sign: 1 | -1 = 1;
    if (s[i] === '+' || s[i] === '-') {
      sign = s[i] === '-' ? -1 : 1;
      i++;
    }
    if (i >= s.length) return fail('Finish the formula after the last + or −');
    if (s[i] === '+' || s[i] === '-') return fail('Two operators in a row');

    const n = readInt();
    if (s[i] === 'd') {
      i++;
      let sides: number | null;
      let percent = false;
      if (s[i] === '%') {
        sides = 100;
        percent = true;
        i++;
      } else {
        sides = readInt();
      }
      if (sides === null) return fail('Add the number of sides after “d”, like d20');
      const count = n ?? 1;
      if (count < 1) return fail('Roll at least one die');
      if (sides < 1) return fail('A die needs at least one side');
      if (sides > LIMITS.sides) return fail(`Dice can have at most ${LIMITS.sides} sides`);

      const term: DiceTerm = { kind: 'dice', sign, count, sides };
      if (percent) term.percent = true;

      while (!atTermEnd()) {
        const op = s.slice(i, i + 2);
        if (op === 'kh' || op === 'kl' || op === 'dl') {
          if (term.keep) return fail('Use only one keep or drop per dice group');
          i += 2;
          const k = readInt();
          if (k === null) return fail(`Add a number after “${op}”, like ${op}1`);
          if (k < 1) return fail(`“${op}” needs a number of at least 1`);
          if (op !== 'dl' && k > count) return fail(`Can’t keep ${k} of ${count} dice`);
          if (op === 'dl' && k >= count) return fail(`Dropping ${k} of ${count} dice leaves nothing`);
          term.keep = { type: op, n: k };
        } else if (s.startsWith('ro<', i)) {
          if (term.rerollAtOrBelow !== undefined) return fail('Use only one reroll per dice group');
          i += 3;
          const r = readInt();
          if (r === null) return fail('Add a number after “ro<”, like ro<2');
          if (r < 1 || r >= sides) return fail(`Reroll range must be between 1 and ${sides - 1}`);
          term.rerollAtOrBelow = r;
        } else {
          return fail(`Don’t understand “${s.slice(i, i + 3)}” after ${count}d${percent ? '%' : sides}`);
        }
      }
      terms.push(term);
    } else if (n !== null) {
      if (!atTermEnd()) return fail(`Don’t understand “${s[i]}” after ${n}`);
      terms.push({ kind: 'const', sign, value: n });
    } else {
      return fail(`Don’t understand “${s[i]}”`);
    }
  }

  const limitError = checkLimits(terms);
  return limitError ? fail(limitError) : { ok: true, terms };
}

export function serializeTerm(t: Term): string {
  if (t.kind === 'const') return String(t.value);
  let out = `${t.count}d${t.percent ? '%' : t.sides}`;
  if (t.rerollAtOrBelow !== undefined) out += `ro<${t.rerollAtOrBelow}`;
  if (t.keep) out += `${t.keep.type}${t.keep.n}`;
  return out;
}

export function serialize(terms: Term[]): string {
  return terms
    .map((t, idx) => {
      const body = serializeTerm(t);
      if (idx === 0) return t.sign < 0 ? `-${body}` : body;
      return `${t.sign < 0 ? ' - ' : ' + '}${body}`;
    })
    .join('');
}
