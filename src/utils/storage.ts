import { STARTER_COURSES, STARTER_PLAYERS } from '../data/starterData';
import { PersistedAppData } from '../types/golf';

const STORAGE_KEY = 'greenbook_golf_data_v1';

export function loadAppData(): PersistedAppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        courses: STARTER_COURSES,
        players: STARTER_PLAYERS,
        activeRound: null,
        history: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedAppData>;
    return {
      version: 1,
      courses: Array.isArray(parsed.courses) && parsed.courses.length > 0 ? parsed.courses : STARTER_COURSES,
      players: Array.isArray(parsed.players) ? parsed.players : STARTER_PLAYERS,
      activeRound: parsed.activeRound ?? null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return {
      version: 1,
      courses: STARTER_COURSES,
      players: STARTER_PLAYERS,
      activeRound: null,
      history: [],
    };
  }
}

export function saveAppData(data: PersistedAppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('Could not save Greenbook data to localStorage:', err);
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function exportBackupJson(data: PersistedAppData): string {
  return JSON.stringify(data, null, 2);
}

export function parseBackupJson(raw: string): PersistedAppData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedAppData>;
    if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.players)) return null;
    return {
      version: 1,
      courses: parsed.courses,
      players: parsed.players,
      activeRound: parsed.activeRound ?? null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return null;
  }
}
