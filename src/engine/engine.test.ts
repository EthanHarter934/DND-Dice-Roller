import { describe as group, expect, it } from 'vitest';
import { parse, serialize, type Term } from './parser';
import { roll, describe } from './roller';
import { addDie, adjustModifier, countDice, critExpand, getMode, setMode } from './edit';
import { checkLimits } from './parser';
import { secureRandomInt } from './rng';

const terms = (f: string): Term[] => {
  const r = parse(f);
  if (!r.ok) throw new Error(r.error);
  return r.terms;
};
/** RNG that returns the given faces in order. */
const seq = (...faces: number[]) => {
  let i = 0;
  return () => faces[i++];
};

group('parse', () => {
  it.each([
    ['1d20+5', '1d20 + 5'],
    ['d20', '1d20'],
    [' 2D6 + 1d4 - 1 ', '2d6 + 1d4 - 1'],
    ['d%', '1d%'],
    ['4d6dl1', '4d6dl1'],
    ['2d20kh1+7', '2d20kh1 + 7'],
    ['2d20kl1', '2d20kl1'],
    ['2d6ro<2', '2d6ro<2'],
    ['2d6kh1ro<2', '2d6ro<2kh1'],
    ['-1d4', '-1d4'],
    ['1d20-1d4', '1d20 - 1d4'],
    ['7', '7'],
  ])('%s -> %s', (input, expected) => {
    expect(serialize(terms(input))).toBe(expected);
  });

  it('serialize is idempotent', () => {
    for (const f of ['2d6kh1ro<2 + 3', 'd% - 2', '-1d4+1d20']) {
      const once = serialize(terms(f));
      expect(serialize(terms(once))).toBe(once);
    }
  });

  it.each([
    [''],
    ['1d20+'],
    ['1d20++5'],
    ['d'],
    ['0d6'],
    ['1d0'],
    ['1d1001'],
    ['4d6kh5'],
    ['4d6kh0'],
    ['4d6dl4'],
    ['4d6kh1dl1'],
    ['2d6ro<1ro<2'],
    ['1d6ro<6'],
    ['1d20x'],
    ['5x'],
    ['abc'],
    ['101d6'],
    ['100d6+100d6+1d4'],
    ['1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1+1'],
  ])('rejects %j with a message', (input) => {
    const r = parse(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
  });
});

group('roll', () => {
  it('sums dice and constants', () => {
    const r = roll(terms('2d6+3'), seq(4, 5));
    expect(r.total).toBe(12);
    expect(describe(r)).toBe('[4, 5] + 3');
  });

  it('handles negative terms', () => {
    expect(roll(terms('1d20-1d4-2'), seq(10, 3)).total).toBe(5);
  });

  it('advantage keeps the highest', () => {
    const r = roll(terms('2d20kh1'), seq(4, 18));
    expect(r.total).toBe(18);
    expect(r.terms[0].dice.map((d) => d.dropped)).toEqual([true, false]);
  });

  it('drop lowest for ability scores, ties stable', () => {
    const r = roll(terms('4d6dl1'), seq(3, 3, 5, 6));
    expect(r.total).toBe(14);
    expect(r.terms[0].dice.map((d) => d.dropped)).toEqual([true, false, false, false]);
  });

  it('keep lowest', () => {
    expect(roll(terms('3d6kl2'), seq(6, 1, 4)).total).toBe(5);
  });

  it('rerolls once at or below the threshold, keeping the new face', () => {
    const r = roll(terms('2d6ro<2'), seq(1, 1, 5));
    // first die: 1 -> reroll -> 1 (kept even though low); second die: 5
    expect(r.total).toBe(6);
    expect(r.terms[0].dice[0]).toMatchObject({ value: 1, original: 1 });
    expect(r.terms[0].dice[1].original).toBeUndefined();
  });

  it('natural 20 and 1 on a single kept d20', () => {
    expect(roll(terms('1d20+5'), seq(20)).natural).toBe(20);
    expect(roll(terms('1d20+5'), seq(1)).natural).toBe(1);
    expect(roll(terms('2d20kh1'), seq(1, 20)).natural).toBe(20);
    expect(roll(terms('2d20kl1'), seq(1, 20)).natural).toBe(1);
    expect(roll(terms('1d20'), seq(12)).natural).toBeNull();
  });

  it('no natural for multi-d20 pools or d%', () => {
    expect(roll(terms('2d20'), seq(20, 20)).natural).toBeNull();
    expect(roll(terms('1d20+1d20'), seq(20, 20)).natural).toBeNull();
    expect(roll(terms('1d%'), seq(20)).natural).toBeNull();
  });

  it('natural uses the face after a reroll', () => {
    expect(roll(terms('1d20ro<1'), seq(1, 20)).natural).toBe(20);
  });
});

group('secure rng', () => {
  it('stays in range', () => {
    for (const sides of [1, 2, 6, 20, 100, 1000]) {
      for (let i = 0; i < 500; i++) {
        const v = secureRandomInt(sides);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(sides);
      }
    }
  });
});

group('edit', () => {
  it('adds dice to an empty formula and merges same size', () => {
    let f = addDie('', 20, 1);
    expect(f).toBe('1d20');
    f = addDie(f, 6, 1);
    f = addDie(f, 6, 1);
    expect(f).toBe('1d20 + 2d6');
  });

  it('keeps the modifier last', () => {
    expect(addDie('1d20 + 5', 4, 1)).toBe('1d20 + 1d4 + 5');
  });

  it('adds a separate group instead of changing advantage', () => {
    expect(addDie('2d20kh1 + 5', 20, 1)).toBe('2d20kh1 + 1d20 + 5');
  });

  it('removes dice and clamps keep/drop', () => {
    expect(addDie('2d6', 6, -1)).toBe('1d6');
    expect(addDie('1d6 + 2', 6, -1)).toBe('2');
    expect(addDie('2d20kh1', 20, -1)).toBe('1d20kh1');
    expect(addDie('2d6dl1', 6, -1)).toBe('1d6');
    expect(addDie('1d8', 6, -1)).toBe('1d8');
  });

  it('appends to unparseable text, trimming a dangling operator', () => {
    expect(addDie('1d20 +', 6, 1)).toBe('1d20 + 1d6');
    expect(addDie('1d20 x', 6, 1)).toBe('1d20 x + 1d6');
  });

  it('counts dice for badges', () => {
    expect(countDice(terms('2d6+1d6kh1+1d8-1d6'), 6)).toBe(3);
    expect(countDice(terms('1d%+1d100'), 100)).toBe(2);
  });

  it('merges and adjusts the modifier', () => {
    expect(adjustModifier('1d20 + 2 + 3', 1)).toBe('1d20 + 6');
    expect(adjustModifier('1d20 + 1', -1)).toBe('1d20');
    expect(adjustModifier('1d20', -2)).toBe('1d20 - 2');
    expect(adjustModifier('', 1)).toBe('');
  });

  it('derives the mode from the formula', () => {
    expect(getMode('1d20+5')).toEqual({ mode: 'normal', enabled: true });
    expect(getMode('2d20kh1+5')).toEqual({ mode: 'advantage', enabled: true });
    expect(getMode('2d20kl1')).toEqual({ mode: 'disadvantage', enabled: true });
    expect(getMode('8d6')).toEqual({ mode: null, enabled: true });
    expect(getMode('')).toEqual({ mode: null, enabled: true });
    expect(getMode('1d20+1d20').enabled).toBe(false);
    expect(getMode('3d20').enabled).toBe(false);
    expect(getMode('1d20+').enabled).toBe(false);
  });

  it('rewrites the d20 for advantage/disadvantage', () => {
    expect(setMode('1d20 + 5', 'advantage')).toBe('2d20kh1 + 5');
    expect(setMode('2d20kh1 + 5', 'disadvantage')).toBe('2d20kl1 + 5');
    expect(setMode('2d20kl1 + 5', 'normal')).toBe('1d20 + 5');
    expect(setMode('', 'advantage')).toBe('2d20kh1');
    expect(setMode('3 + 1d4', 'advantage')).toBe('2d20kh1 + 3 + 1d4');
    expect(setMode('1d20ro<1', 'advantage')).toBe('2d20ro<1kh1');
    expect(setMode('3d20', 'advantage')).toBe('3d20');
  });

  it('crit doubles non-d20 dice and keeps keep counts', () => {
    expect(serialize(critExpand(terms('1d20 + 2d6kh1 + 1d8 + 3')))).toBe('1d20 + 4d6kh1 + 2d8 + 3');
    expect(checkLimits(critExpand(terms('60d6')))).toMatch(/at most/);
  });
});
