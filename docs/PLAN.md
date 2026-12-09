# D&D Dice Roller — Plan (v2, after review round 1)

## Goal
A desktop app (runs locally on Windows) giving a D&D player/DM full control over dice rolls, with a
modern, clean, stylish UI and smooth animations. Relatively simple scope.

## Stack
- **Vite + React + TypeScript**, plain CSS (custom properties). No UI/animation libraries.
- **Electron** as a thin shell: `electron/main.cjs` (~20 lines) loads `dist/index.html` only.
  No preload, no IPC, `contextIsolation: true`, `nodeIntegration: false`, `autoHideMenuBar`,
  `backgroundColor` set to the app bg (no white flash), `show` on `ready-to-show`.
  Vite `base: './'` so `file://` loading works.
- Scripts: `npm start` = `vite build && electron .` (the daily launcher); `npm run dev` = Vite in the
  browser (development + visual testing); `npm test` = Vitest. No electron-builder (offer later).
- Note: browser dev and desktop app keep separate localStorage — documented in README.
- Fonts: system UI stack (Segoe UI Variable on Windows) + one bundled display face via @fontsource
  for totals/headings (works offline).
- Visual testing via the Playwright MCP browser against `npm run dev` (no Playwright dependency).

## Single source of truth: the formula string
All controls are functions `(formula) => formula`:
- Die button: parse → increment the existing bare `NdX` term for that size (or append `+1dX`) →
  serialize. Right-click / shift-click decrements (removes term at 0; keep/drop counts clamped).
  If the formula doesn't parse, clicking appends `+1dX` as text.
- Modifier ±: merge all constants into a single trailing constant and adjust it.
- Advantage / Disadvantage / Normal: only enabled when the formula has exactly one d20 term that is
  `1d20`, `2d20kh1` or `2d20kl1`; they rewrite that term. Active state is *derived* from the formula.
- Tray badge counts are derived from the parse.

## Notation (case-insensitive, whitespace ignored)
```
expr    := term (('+'|'-') term)*        ; leading '-' allowed (e.g. "-1d4")
term    := dice | INT
dice    := INT? 'd' (INT | '%') suffix*
suffix  := ('kh'|'kl'|'dl') INT          ; at most one keep/drop per term
         | 'ro<' INT                      ; reroll once if face <= INT ("<" means <=, Roll20 style)
```
- Order per term: roll → reroll-once → keep/drop. All loops bounded (reroll is once).
- Errors (clear inline message, Roll disabled): empty, unknown char, `d0`, count 0, keep/drop count
  0 or > dice count, two keep/drop suffixes, > 100 dice per term, > 200 dice total, > 1000 sides,
  > 20 terms.
- Natural crit/fumble: a d20 term that *keeps exactly one die*; natural = final face after reroll.
  Gold glow on 20, red on 1. Nothing for multi-d20 pools.

## Features
1. **Dice tray**: d4 d6 d8 d10 d12 d20 d100 drawn as their own silhouettes, with count badges.
2. **Modifier** stepper, **Adv/Normal/Dis** segment, **Crit** toggle (doubles the number of every
   non-d20 die for that roll; history records the expanded formula with a "crit" tag; auto-resets
   after the roll).
3. **Formula bar**: editable, validates live, Enter rolls, × clears.
4. **Result stage** (the hero): dice tumble and settle (~600ms, WAAPI), total counts up; dropped
   dice dimmed + struck; rerolled dice show the original face faintly. > 24 dice → compact number
   chips, no tumble. A new roll mid-animation cancels and replaces (never queues).
5. **History**: last 100 rolls (formula, breakdown, total, time); click a row to re-roll; clear with
   5-second Undo.
6. **Saved rolls**: name + formula, one-click roll, add/edit/delete (delete has Undo). Seeded with a
   few examples (e.g. Longsword attack `1d20+5`, Fireball `8d6`, Ability scores `4d6dl1`).
7. **Keyboard**: Enter = roll; Esc = clear formula; `1`–`7` = add d4..d100. Shortcuts ignored while
   focus is in an input/textarea.
8. **Fair RNG**: `crypto.getRandomValues` with rejection sampling. Injectable for tests; dev-only
   `window.__forceRolls([...])` queue for deterministic screenshots (stripped from prod build via
   `import.meta.env.DEV`).
9. **Reduced motion** respected; visible keyboard focus.
10. **Persistence**: one versioned localStorage key `{v, history, saved}`, every read try/catch with
    fallback to defaults.

## Files
```
electron/main.cjs
src/engine/rng.ts        secure uniform int + test/dev overrides
src/engine/parser.ts     parse(formula) -> Term[] | error ; serialize(Term[])
src/engine/roller.ts     roll(terms, rng) -> RollResult
src/engine/edit.ts       addDie, adjustModifier, setMode, getMode, critExpand
src/engine/*.test.ts     Vitest
src/store.ts             load/save the single localStorage key
src/components/ DiceTray.tsx, FormulaBar.tsx, ResultStage.tsx, Die.tsx (shape map), SidePanel.tsx
src/App.tsx, src/styles.css, src/main.tsx
```

## Visual design — "felt dice tray"
Grounded in the physical tabletop: the center stage is a dice tray lined in deep green felt; dice are
bone-colored with ink numerals; brass for the primary action and crits; ember for fumbles.
- Slate `#1C1E26` (app bg), Panel `#252833`, Felt `#1E4D43`, Bone `#EFE8D8`, Brass `#D9A441`,
  Ember `#E0624A`, Mist `#9AA0AE` (secondary text).
- Type: system UI sans for controls; one display serif for the big total and numerals on dice.
- Layout (wide): tray column | felt stage with formula bar above | history/saved column. Narrow:
  stacks with stage first.
```
┌──────────┬────────────────────────────────┬─────────────┐
│ d4  d6   │ [ 2d20kh1 + 5            ][Roll]│ History Saved│
│ d8  d10  │ ┌─────────── felt ────────────┐ │ 23  1d20+5   │
│ d12 d20  │ │   ◆ 18   ◆ 4̶                 │ │ 31  8d6      │
│ d100     │ │         23                   │ │ ...          │
│ − mod +  │ │   2d20kh1 + 5                │ │              │
│ Adv|–|Dis│ └─────────────────────────────┘ │              │
│ Crit     │                                 │              │
└──────────┴────────────────────────────────┴─────────────┘
```
- One memorable thing: the felt stage + tumbling bone dice. Everything else quiet.

## Testing
- Vitest: parser (valid + each error), serialize round-trip, roller (keep/drop, ro, crit detection,
  limits), edit functions (add/remove die, modifier merge, adv/dis rewrite, crit expand).
- Visual: screenshots at 1280×800 and ~420px wide; normal roll, nat 20, nat 1, drop, large pool,
  history, saved rolls, error state, keyboard focus.

## Round 2 refinements (contrarian verdict: no fatal flaws)
- Crit doubling keeps keep/drop counts (`2d6kh1` → `4d6kh1`); while Crit is on, the *doubled*
  formula is validated live and Roll is disabled with an error if it exceeds limits.
- Suffix rules: at most one `ro` and one keep/drop per term, any order on input; serialize always
  writes `ro` before keep/drop; serialize is idempotent (tested).
- Typing never rewrites the formula text — only button actions serialize. Typing only validates.
- Crit glow only when the whole formula has exactly one d20 term and it keeps exactly one die.
- `npm start` = `electron .`, with a `prestart` that builds only if `dist/index.html` is missing;
  `npm run build` rebuilds after changes.
- When the formula doesn't parse, die buttons trim a trailing operator before appending `+1dX`.

Plan approved for implementation.
