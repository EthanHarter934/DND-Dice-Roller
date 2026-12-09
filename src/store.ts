export interface HistoryEntry {
  id: string;
  formula: string;
  total: number;
  detail: string;
  natural: 20 | 1 | null;
  crit: boolean;
  at: number;
}

export interface SavedRoll {
  id: string;
  name: string;
  formula: string;
}

export interface AppData {
  v: 1;
  history: HistoryEntry[];
  saved: SavedRoll[];
}

const KEY = 'dnd-dice-roller';
export const HISTORY_LIMIT = 100;

export const newId = () => crypto.randomUUID();

const DEFAULT_SAVED: [string, string][] = [
  ['Longsword attack', '1d20 + 5'],
  ['Longsword damage', '1d8 + 3'],
  ['Initiative', '1d20 + 2'],
  ['Fireball', '8d6'],
  ['Great weapon fighting', '2d6ro<2 + 3'],
  ['Ability score', '4d6dl1'],
];

const defaults = (): AppData => ({
  v: 1,
  history: [],
  saved: DEFAULT_SAVED.map(([name, formula]) => ({ id: newId(), name, formula })),
});

const isHistory = (e: any): e is HistoryEntry =>
  e && typeof e.id === 'string' && typeof e.formula === 'string' && typeof e.total === 'number' &&
  typeof e.detail === 'string' && typeof e.at === 'number';
const isSaved = (e: any): e is SavedRoll =>
  e && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.formula === 'string';

export function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const data = JSON.parse(raw);
    if (data?.v !== 1 || !Array.isArray(data.history) || !Array.isArray(data.saved)) return defaults();
    return {
      v: 1,
      history: data.history.filter(isHistory).slice(0, HISTORY_LIMIT),
      saved: data.saved.filter(isSaved),
    };
  } catch {
    return defaults();
  }
}

export function save(data: AppData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable: the app keeps working for this session.
  }
}
