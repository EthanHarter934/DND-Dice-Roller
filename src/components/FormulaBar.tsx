import { forwardRef } from 'react';

interface Props {
  formula: string;
  error: string | null;
  hint: string | null;
  canRoll: boolean;
  onChange: (formula: string) => void;
  onRoll: () => void;
}

export const FormulaBar = forwardRef<HTMLInputElement, Props>(function FormulaBar(
  { formula, error, hint, canRoll, onChange, onRoll },
  ref,
) {
  return (
    <form
      className="formula"
      onSubmit={(e) => {
        e.preventDefault();
        onRoll();
      }}
    >
      <div className={`formula-field${error ? ' has-error' : ''}`}>
        <label htmlFor="formula-input" className="sr-only">
          Dice formula
        </label>
        <input
          id="formula-input"
          ref={ref}
          value={formula}
          onChange={(e) => onChange(e.target.value)}
          placeholder="1d20 + 5"
          spellCheck={false}
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby="formula-status"
        />
        {formula && (
          <button type="button" className="formula-clear" onClick={() => onChange('')} aria-label="Clear formula" title="Clear (Esc)">
            ×
          </button>
        )}
      </div>
      <button type="submit" className="roll-button" disabled={!canRoll}>
        Roll
      </button>
      <p id="formula-status" className={`formula-status${error ? ' is-error' : ''}`} role={error ? 'alert' : undefined}>
        {error ?? hint ?? ' '}
      </p>
    </form>
  );
});
