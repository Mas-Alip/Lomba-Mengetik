import { AnimalId, PersonalRecord } from '../game/types';

const RECORD_KEY = 'lomba_ketik_satwa_record_v1';
const PROFILE_KEY = 'lomba_ketik_satwa_profile_v1';

const DEFAULT_RECORD: PersonalRecord = {
  bestWpm: 0,
  bestAccuracy: 0,
  racesCompleted: 0,
  wins: 0,
  favoriteAnimal: 'kancil',
};

export interface PlayerProfilePrefs {
  name: string;
  animal: AnimalId;
  muted: boolean;
}

const DEFAULT_PREFS: PlayerProfilePrefs = {
  name: 'Pembalap',
  animal: 'kancil',
  muted: false,
};

export function loadPersonalRecord(): PersonalRecord {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return DEFAULT_RECORD;
    const parsed = JSON.parse(raw) as Partial<PersonalRecord>;
    return { ...DEFAULT_RECORD, ...parsed };
  } catch {
    return DEFAULT_RECORD;
  }
}

export function saveRaceOutcome(
  wpm: number,
  accuracy: number,
  won: boolean,
  animal: AnimalId,
): PersonalRecord {
  const prev = loadPersonalRecord();
  const next: PersonalRecord = {
    bestWpm: Math.max(prev.bestWpm, wpm),
    bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
    racesCompleted: prev.racesCompleted + 1,
    wins: prev.wins + (won ? 1 : 0),
    favoriteAnimal: animal,
  };
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function loadPlayerPrefs(): PlayerProfilePrefs {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PlayerProfilePrefs>;
    return { ...DEFAULT_PREFS, ...parsed };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePlayerPrefs(prefs: PlayerProfilePrefs): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
