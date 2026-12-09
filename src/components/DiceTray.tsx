import { countDice, getMode, type Mode } from '../engine/edit';
import type { Term } from '../engine/parser';
import { DieShape } from './Die';

export const TRAY_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

interface Props {
  formula: string;
  terms: Term[] | null;
  modifier: number | null;
  crit: boolean;
  onAddDie: (sides: number, delta: 1 | -1) => void;
  onModifier: (delta: number) => void;
  onMode: (mode: Mode) => void;
  onCrit: (on: boolean) => void;
}

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'disadvantage', label: 'Disadv.' },
  { mode: 'normal', label: 'Normal' },
  { mode: 'advantage', label: 'Adv.' },
];

export function DiceTray({ formula, terms, modifier, crit, onAddDie, onModifier, onMode, onCrit }: Props) {
  const { mode, enabled: modeEnabled } = getMode(formula);

  return (
    <aside className="tray" aria-label="Dice controls">
      <div className="tray-group">
        <h2 className="tray-heading">Dice</h2>
        <div className="dice-grid">
          {TRAY_DICE.map((sides, i) => {
            const count = terms ? countDice(terms, sides) : 0;
            return (
              <button
                key={sides}
                type="button"
                className={`tray-die${sides === 20 ? ' tray-die-wide' : ''}`}
                onClick={(e) => onAddDie(sides, e.shiftKey ? -1 : 1)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onAddDie(sides, -1);
                }}
                aria-label={`Add a d${sides}${count ? `, ${count} in formula` : ''}`}
                title={`Add a d${sides} (key ${i + 1}). Right-click to remove.`}
              >
                <DieShape sides={sides} className="tray-die-shape" />
                <span className="tray-die-label">d{sides}</span>
                {count > 0 && <span className="badge">{count}</span>}
              </button>
            );
          })}
        </div>
        <p className="tray-hint">Right-click a die to remove it.</p>
      </div>

      <div className="tray-group">
        <h2 className="tray-heading" id="mod-label">Modifier</h2>
        <div className="stepper" role="group" aria-labelledby="mod-label">
          <button type="button" onClick={() => onModifier(-1)} disabled={modifier === null} aria-label="Decrease modifier">
            −
          </button>
          <output className="stepper-value">{modifier === null ? '—' : modifier > 0 ? `+${modifier}` : modifier}</output>
          <button type="button" onClick={() => onModifier(1)} disabled={modifier === null} aria-label="Increase modifier">
            +
          </button>
        </div>
      </div>

      <div className="tray-group">
        <h2 className="tray-heading" id="mode-label">d20 roll</h2>
        <div
          className="segment"
          role="group"
          aria-labelledby="mode-label"
          title={modeEnabled ? undefined : 'Available when the formula has a single 1d20, 2d20kh1 or 2d20kl1'}
        >
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              className={mode === m.mode ? 'is-active' : ''}
              aria-pressed={mode === m.mode}
              disabled={!modeEnabled}
              onClick={() => onMode(m.mode)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="tray-group">
        <label className={`crit-toggle${crit ? ' is-on' : ''}`}>
          <input type="checkbox" checked={crit} onChange={(e) => onCrit(e.target.checked)} />
          <span className="switch" aria-hidden="true" />
          <span>
            <span className="crit-title">Critical hit</span>
            <span className="crit-sub">Doubles damage dice on the next roll</span>
          </span>
        </label>
      </div>
    </aside>
  );
}
