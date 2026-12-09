import { useEffect, useState, type CSSProperties } from 'react';

/** Silhouettes in a 100×100 box. Facet lines give each die a hint of depth. */
const SHAPES: Record<number, { outline: string; facets?: string }> = {
  4: { outline: '50,8 94,86 6,86', facets: 'M50 8 L50 62 M50 62 L6 86 M50 62 L94 86' },
  6: { outline: '14,14 86,14 86,86 14,86' },
  8: { outline: '50,4 94,50 50,96 6,50', facets: 'M6 50 L94 50' },
  10: { outline: '50,4 93,42 50,96 7,42', facets: 'M7 42 L50 58 L93 42 M50 58 L50 96' },
  12: {
    outline: '50,4 94,36 77,92 23,92 6,36',
    facets: 'M50 22 L72 40 L64 70 L36 70 L28 40 Z M50 4 L50 22 M94 36 L72 40 M77 92 L64 70 M23 92 L36 70 M6 36 L28 40',
  },
  20: {
    outline: '50,4 91,27 91,73 50,96 9,73 9,27',
    facets: 'M50 24 L77 68 L23 68 Z M50 4 L50 24 M91 27 L50 24 M9 27 L50 24 M91 73 L77 68 M9 73 L23 68 M50 96 L77 68 M50 96 L23 68 M91 27 L77 68 M9 27 L23 68',
  },
  100: { outline: '50,4 93,42 50,96 7,42', facets: 'M7 42 L50 58 L93 42 M50 58 L50 96' },
};

export function DieShape({ sides, className }: { sides: number; className?: string }) {
  const shape = SHAPES[sides];
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      {shape ? (
        sides === 6 ? (
          <rect className="die-body" x="12" y="12" width="76" height="76" rx="14" />
        ) : (
          <polygon className="die-body" points={shape.outline} strokeLinejoin="round" />
        )
      ) : (
        <circle className="die-body" cx="50" cy="50" r="44" />
      )}
      {shape?.facets && <path className="die-facets" d={shape.facets} />}
    </svg>
  );
}

interface DieProps {
  sides: number;
  value: number;
  original?: number;
  dropped: boolean;
  negative: boolean;
  tone: 'gold' | 'ember' | null;
  index: number;
  animate: boolean;
}

/** Text sits lower on a d4 and higher on a d10 to land on the visual center of the face. */
const FACE_OFFSET: Record<number, string> = { 4: '12%', 10: '-6%', 100: '-6%' };

export function Die({ sides, value, original, dropped, negative, tone, index, animate }: DieProps) {
  const [face, setFace] = useState(() => (animate ? 1 + Math.floor(Math.random() * sides) : value));
  const delay = index * 45;

  useEffect(() => {
    if (!animate) {
      setFace(value);
      return;
    }
    const spin = setInterval(() => setFace(1 + Math.floor(Math.random() * sides)), 70);
    const settle = setTimeout(() => {
      clearInterval(spin);
      setFace(value);
    }, delay + 480);
    return () => {
      clearInterval(spin);
      clearTimeout(settle);
    };
  }, [animate, delay, sides, value]);

  // Each die lands from a slightly different direction and rests at a slight angle.
  const style = {
    '--delay': `${delay}ms`,
    '--from-x': `${((index * 37) % 60) - 30}px`,
    '--from-rot': `${(index % 2 ? 1 : -1) * (160 + ((index * 53) % 120))}deg`,
    '--rest': `${((index * 29) % 13) - 6}deg`,
    '--face-offset': FACE_OFFSET[sides] ?? '0%',
  } as CSSProperties;

  const label = `d${sides} rolled ${value}${original !== undefined ? ` (rerolled from ${original})` : ''}${dropped ? ', dropped' : ''}`;

  return (
    <div
      className={`die${animate ? ' die-animate' : ''}${dropped ? ' is-dropped' : ''}${tone ? ` tone-${tone}` : ''}`}
      style={style}
      data-digits={String(value).length}
      role="img"
      aria-label={label}
      title={label}
    >
      <DieShape sides={sides} />
      <span className="die-face">{face}</span>
      {negative && <span className="die-sign" aria-hidden="true">−</span>}
      {original !== undefined && <span className="die-original" aria-hidden="true">{original}</span>}
      <span className="die-kind" aria-hidden="true">d{sides}</span>
    </div>
  );
}
