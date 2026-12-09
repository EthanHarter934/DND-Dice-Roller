import { useEffect, useState } from 'react';
import { describe, type RollResult } from '../engine/roller';
import { Die } from './Die';

export interface CurrentRoll {
  id: string;
  result: RollResult;
  crit: boolean;
}

const MAX_ANIMATED_DICE = 24;

function useCountUp(target: number, startDelay: number, active: boolean, key: string) {
  const [shown, setShown] = useState(active ? 0 : target);
  useEffect(() => {
    if (!active) {
      setShown(target);
      return;
    }
    setShown(0);
    let frame = 0;
    const duration = 380;
    const timer = setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setShown(Math.round(target * eased));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, startDelay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, startDelay, active, key]);
  return shown;
}

export function ResultStage({ current, reducedMotion }: { current: CurrentRoll | null; reducedMotion: boolean }) {
  const result = current?.result;
  const dice =
    result?.terms.flatMap((t) =>
      t.dice.map((d) => ({ ...d, negative: t.term.sign < 0, isD20: t.term.kind === 'dice' && t.term.sides === 20 && !t.term.percent })),
    ) ?? [];
  const compact = dice.length > MAX_ANIMATED_DICE;
  const animate = !reducedMotion && !compact;
  const settleAt = animate ? Math.min(dice.length, MAX_ANIMATED_DICE) * 45 + 480 : 0;
  const total = useCountUp(result?.total ?? 0, settleAt, animate && !!result, current?.id ?? '');

  const natural = result?.natural ?? null;
  const tone = natural === 20 ? 'gold' : natural === 1 ? 'ember' : null;

  return (
    <section className={`stage${tone ? ` stage-${tone}` : ''}`} aria-label="Roll result">
      <div className="felt" key={current?.id}>
        {!result ? (
          <div className="stage-empty">
            <p className="stage-empty-title">The tray is ready</p>
            <p>Pick dice on the left or type a formula, then press Roll or Enter.</p>
          </div>
        ) : (
          <>
            {compact ? (
              <div className="chips">
                {result.terms.map((t, ti) =>
                  t.term.kind === 'dice' ? (
                    <div className="chip-group" key={ti}>
                      <span className="chip-caption">
                        {t.term.sign < 0 ? '−' : ''}
                        {t.term.count}d{t.term.percent ? '%' : t.term.sides}
                      </span>
                      <ul aria-label={`${t.term.count} d${t.term.sides}`}>
                        {t.dice.map((d, i) => (
                          <li key={i} className={`chip${d.dropped ? ' is-dropped' : ''}`}>
                            {d.value}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null,
                )}
              </div>
            ) : (
              <div className="dice-row">
                {dice.map((d, i) => (
                  <Die
                    key={i}
                    index={i}
                    sides={d.sides}
                    value={d.value}
                    original={d.original}
                    dropped={d.dropped}
                    negative={d.negative}
                    tone={d.isD20 && !d.dropped ? tone : null}
                    animate={animate}
                  />
                ))}
              </div>
            )}

            <div className={`total${animate ? ' total-animate' : ''}`} style={{ animationDelay: `${settleAt}ms` }}>
              <output className="total-value" aria-live="polite" aria-label={`Total ${result.total}`}>
                {total}
              </output>
              <div className="total-meta">
                {natural === 20 && <span className="tag tag-gold">Natural 20</span>}
                {natural === 1 && <span className="tag tag-ember">Natural 1</span>}
                {current?.crit && <span className="tag tag-crit">Critical damage</span>}
              </div>
              <p className="total-formula">{result.formula}</p>
              <p className="total-detail">{describe(result)}</p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
