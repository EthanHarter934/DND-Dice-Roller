import { useState } from 'react';
import { parse } from '../engine/parser';
import type { HistoryEntry, SavedRoll } from '../store';

interface Props {
  history: HistoryEntry[];
  saved: SavedRoll[];
  currentFormula: string;
  onRollFormula: (formula: string) => void;
  onClearHistory: () => void;
  onSave: (roll: SavedRoll) => void;
  onAdd: (name: string, formula: string) => void;
  onDelete: (id: string) => void;
}

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

export function SidePanel(props: Props) {
  const [tab, setTab] = useState<'history' | 'saved'>('history');

  return (
    <aside className="panel" aria-label="History and saved rolls">
      <div className="tabs" role="tablist">
        {(['history', 'saved'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`tabpanel-${t}`}
            className={tab === t ? 'is-active' : ''}
            onClick={() => setTab(t)}
          >
            {t === 'history' ? 'History' : 'Saved rolls'}
            <span className="tab-count">{t === 'history' ? props.history.length : props.saved.length}</span>
          </button>
        ))}
      </div>
      <div className="panel-body" role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'history' ? <History {...props} /> : <Saved {...props} />}
      </div>
    </aside>
  );
}

function History({ history, onRollFormula, onClearHistory }: Props) {
  if (!history.length) {
    return <p className="panel-empty">Your rolls will show up here. Click one to roll it again.</p>;
  }
  return (
    <>
      <div className="panel-actions">
        <button type="button" className="text-button" onClick={onClearHistory}>
          Clear history
        </button>
      </div>
      <ol className="list">
        {history.map((h) => (
          <li key={h.id}>
            <button
              type="button"
              className={`row${h.natural === 20 ? ' row-gold' : h.natural === 1 ? ' row-ember' : ''}`}
              onClick={() => onRollFormula(h.formula)}
              title={`Roll ${h.formula} again`}
            >
              <span className="row-total">{h.total}</span>
              <span className="row-main">
                <span className="row-title">
                  {h.formula}
                  {h.crit && <span className="mini-tag">crit</span>}
                </span>
                <span className="row-sub">{h.detail}</span>
              </span>
              <time className="row-time" dateTime={new Date(h.at).toISOString()}>
                {timeFmt.format(h.at)}
              </time>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}

function Saved({ saved, currentFormula, onRollFormula, onSave, onAdd, onDelete }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <div className="panel-actions">
        {!adding && (
          <button type="button" className="text-button" onClick={() => setAdding(true)}>
            Save current formula
          </button>
        )}
      </div>
      {adding && (
        <SavedForm
          initial={{ id: '', name: '', formula: currentFormula }}
          submitLabel="Save roll"
          onCancel={() => setAdding(false)}
          onSubmit={(r) => {
            onAdd(r.name, r.formula);
            setAdding(false);
          }}
        />
      )}
      {!saved.length && !adding && (
        <p className="panel-empty">Save attacks, spells and checks you roll often, then roll them in one click.</p>
      )}
      <ul className="list">
        {saved.map((s) =>
          editing === s.id ? (
            <li key={s.id}>
              <SavedForm
                initial={s}
                submitLabel="Save changes"
                onCancel={() => setEditing(null)}
                onSubmit={(r) => {
                  onSave(r);
                  setEditing(null);
                }}
              />
            </li>
          ) : (
            <li key={s.id} className="saved-item">
              <button type="button" className="row" onClick={() => onRollFormula(s.formula)} title={`Roll ${s.formula}`}>
                <span className="row-main">
                  <span className="row-title">{s.name}</span>
                  <span className="row-sub">{s.formula}</span>
                </span>
              </button>
              <div className="row-tools">
                <button type="button" className="icon-button" onClick={() => setEditing(s.id)} aria-label={`Edit ${s.name}`} title="Edit">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" /></svg>
                </button>
                <button type="button" className="icon-button" onClick={() => onDelete(s.id)} aria-label={`Delete ${s.name}`} title="Delete">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg>
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </>
  );
}

function SavedForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: SavedRoll;
  submitLabel: string;
  onSubmit: (r: SavedRoll) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [formula, setFormula] = useState(initial.formula);
  const parsed = parse(formula);
  const formulaError = formula.trim() && !parsed.ok ? parsed.error : null;
  const invalid = !name.trim() || !parsed.ok;

  return (
    <form
      className="saved-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) onSubmit({ ...initial, name: name.trim(), formula: formula.trim() });
      }}
      onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onCancel())}
    >
      <label>
        <span>Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shortbow attack" autoFocus />
      </label>
      <label>
        <span>Formula</span>
        <input value={formula} onChange={(e) => setFormula(e.target.value)} placeholder="1d20 + 4" spellCheck={false} />
      </label>
      {formulaError && <p className="form-error">{formulaError}</p>}
      <div className="form-buttons">
        <button type="button" className="text-button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="small-button" disabled={invalid}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
