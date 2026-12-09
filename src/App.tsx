import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDie, adjustModifier, critExpand, getModifier, rangeOf, setMode, type Mode } from './engine/edit';
import { checkLimits, parse, type Term } from './engine/parser';
import { describe, roll } from './engine/roller';
import { HISTORY_LIMIT, load, newId, save, type AppData, type SavedRoll } from './store';
import { DiceTray, TRAY_DICE } from './components/DiceTray';
import { FormulaBar } from './components/FormulaBar';
import { ResultStage, type CurrentRoll } from './components/ResultStage';
import { SidePanel } from './components/SidePanel';

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mql = matchMedia(query);
    const onChange = () => setReduced(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

interface Toast {
  id: string;
  message: string;
  undo: () => void;
}

export default function App() {
  const [formula, setFormula] = useState('1d20');
  const [crit, setCrit] = useState(false);
  const [current, setCurrent] = useState<CurrentRoll | null>(null);
  const [data, setData] = useState<AppData>(load);
  const [toast, setToast] = useState<Toast | null>(null);
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => save(data), [data]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const parsed = useMemo(() => parse(formula), [formula]);
  const terms = parsed.ok ? parsed.terms : null;
  const rollTerms = terms && crit ? critExpand(terms) : terms;

  let error: string | null = null;
  let hint: string | null = null;
  if (!parsed.ok) error = formula.trim() ? parsed.error : null;
  else error = checkLimits(rollTerms!);
  if (rollTerms && !error) {
    const [lo, hi] = rangeOf(rollTerms);
    hint = `${crit ? 'Critical hit, damage dice doubled. ' : ''}Possible total ${lo === hi ? lo : `${lo} to ${hi}`}`;
  } else if (!formula.trim()) {
    hint = 'Try 1d20 + 5, 2d20kh1 for advantage, or 4d6dl1 for ability scores';
  }
  const canRoll = !!rollTerms && !error;

  const doRoll = useCallback((toRoll: Term[], isCrit: boolean) => {
    const result = roll(toRoll);
    const id = newId();
    setCurrent({ id, result, crit: isCrit });
    setData((d) => ({
      ...d,
      history: [
        { id, formula: result.formula, total: result.total, detail: describe(result), natural: result.natural, crit: isCrit, at: Date.now() },
        ...d.history,
      ].slice(0, HISTORY_LIMIT),
    }));
  }, []);

  const rollCurrent = useCallback(() => {
    if (!canRoll || !rollTerms) return;
    doRoll(rollTerms, crit);
    setCrit(false);
  }, [canRoll, rollTerms, crit, doRoll]);

  const rollFormula = useCallback(
    (f: string) => {
      const p = parse(f);
      if (!p.ok) return;
      setFormula(f);
      setCrit(false);
      doRoll(p.terms, false);
    },
    [doRoll],
  );

  const onAddDie = useCallback((sides: number, delta: 1 | -1) => setFormula((f) => addDie(f, sides, delta)), []);

  // Global shortcuts, ignored while typing in a field (except Esc in the formula bar).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      const typing = el.closest('input, textarea, select, [contenteditable="true"]');
      if (typing) {
        if (e.key === 'Escape' && el === inputRef.current) setFormula('');
        return;
      }
      if (e.key === 'Escape') setFormula('');
      // Enter always rolls, even with a tray button focused after a click (Space still presses
      // that button). The formula form, panel and toast keep their native Enter behavior.
      else if (e.key === 'Enter' && !el.closest('form, .panel, .toast')) rollCurrent();
      else if (/^[1-7]$/.test(e.key)) onAddDie(TRAY_DICE[Number(e.key) - 1], 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rollCurrent, onAddDie]);

  // Undo puts back only what was removed, so rolls made in the meantime are kept.
  const showUndo = (message: string, undo: (d: AppData) => AppData) =>
    setToast({ id: newId(), message, undo: () => setData(undo) });

  return (
    <div className="app">
      <header className="masthead">
        <svg className="mark" viewBox="0 0 100 100" aria-hidden="true">
          <polygon points="50,4 91,27 91,73 50,96 9,73 9,27" />
          <path d="M50 24 L77 68 L23 68 Z" />
        </svg>
        <h1>Dice Roller</h1>
      </header>

      <DiceTray
        formula={formula}
        terms={terms}
        modifier={terms ? getModifier(terms) : null}
        crit={crit}
        onAddDie={onAddDie}
        onModifier={(delta) => setFormula((f) => adjustModifier(f, delta))}
        onMode={(mode: Mode) => setFormula((f) => setMode(f, mode))}
        onCrit={setCrit}
      />

      <main className="center">
        <FormulaBar
          ref={inputRef}
          formula={formula}
          error={error}
          hint={hint}
          canRoll={canRoll}
          onChange={setFormula}
          onRoll={rollCurrent}
        />
        <ResultStage current={current} reducedMotion={reducedMotion} />
      </main>

      <SidePanel
        history={data.history}
        saved={data.saved}
        currentFormula={formula}
        onRollFormula={rollFormula}
        onClearHistory={() => {
          const cleared = data.history;
          showUndo('History cleared', (d) => ({ ...d, history: [...d.history, ...cleared].slice(0, HISTORY_LIMIT) }));
          setData((d) => ({ ...d, history: [] }));
        }}
        onAdd={(name, f) => setData((d) => ({ ...d, saved: [...d.saved, { id: newId(), name, formula: f }] }))}
        onSave={(r: SavedRoll) => setData((d) => ({ ...d, saved: d.saved.map((s) => (s.id === r.id ? r : s)) }))}
        onDelete={(id) => {
          const index = data.saved.findIndex((s) => s.id === id);
          if (index < 0) return;
          const removed = data.saved[index];
          showUndo(`Deleted “${removed.name}”`, (d) => {
            const saved = [...d.saved];
            saved.splice(Math.min(index, saved.length), 0, removed);
            return { ...d, saved };
          });
          setData((d) => ({ ...d, saved: d.saved.filter((s) => s.id !== id) }));
        }}
      />

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => {
              toast.undo();
              setToast(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
