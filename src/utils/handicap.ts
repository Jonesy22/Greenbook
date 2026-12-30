import {
  AllocationMode,
  CalculatedPlayerHandicap,
  Course,
  RoundPlayer,
  TeeBox,
} from '../types/golf';

/** Standard golf rounding: .5 rounds away from zero */
export function roundHalfAwayFromZero(val: number): number {
  if (val >= 0) return Math.floor(val + 0.5);
  return -Math.floor(Math.abs(val) + 0.5);
}

/**
 * Formats numeric handicap index using golf notation:
 * 12.4 => "12.4", 0 => "0.0", -1.4 => "+1.4"
 */
export function formatHandicapIndex(index: number): string {
  if (!Number.isFinite(index)) return '0.0';
  const rounded = Math.round(index * 10) / 10;
  if (rounded === 0) return '0.0';
  if (rounded < 0) return `+${Math.abs(rounded).toFixed(1)}`;
  return rounded.toFixed(1);
}

/** Formats integer Course/Playing handicap using golf notation: -2 => "+2", 14 => "14" */
export function formatCourseHandicap(ch: number): string {
  if (!Number.isFinite(ch) || ch === 0) return '0';
  if (ch < 0) return `+${Math.abs(ch)}`;
  return String(ch);
}

/**
 * Parses user input such as "+1.4", "8.2", or "-1.4" into numeric sign:
 * "+1.4" => -1.4 (plus handicap), "8.2" => 8.2
 */
export function parseHandicapIndex(input: string): number | null {
  const cleaned = input.trim().replace(/\s+/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('+')) {
    const num = Number(cleaned.slice(1));
    if (!Number.isFinite(num) || num < 0 || num > 15) return null;
    return -Math.round(num * 10) / 10;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < -15 || num > 54) return null;
  return Math.round(num * 10) / 10;
}

export function getTeeForPlayer(course: Course, teeName: string): TeeBox {
  const found = course.tees.find((t) => t.name.toLowerCase() === teeName.toLowerCase());
  return found ?? course.tees[0];
}

/**
 * Distributes total strokes received across 18 holes using Stroke Index (1 = hardest, 18 = easiest).
 * Positive values = strokes deducted from gross score.
 * Negative values (plus handicap) = strokes added back to gross starting on easiest holes (SI 18, 17...).
 */
export function getStrokesOnHole(strokesReceived: number, holeStrokeIndex: number): number {
  const total = Math.round(strokesReceived);
  if (total === 0) return 0;
  const si = Math.max(1, Math.min(18, Math.round(holeStrokeIndex)));

  if (total > 0) {
    const base = Math.floor(total / 18);
    const rem = total % 18;
    return si <= rem ? base + 1 : base;
  }

  const abs = Math.abs(total);
  const base = Math.floor(abs / 18);
  const rem = abs % 18;
  const fromEasiest = 19 - si; // 1 for SI 18, 2 for SI 17...
  return fromEasiest <= rem ? -(base + 1) : -base;
}

/**
 * Calculates USGA WHS Course Handicap, Playing Handicap (with allowance %),
 * and final strokes received per hole under the selected allocation mode.
 */
export function calculateRoundHandicaps(
  course: Course,
  players: RoundPlayer[],
  allowancePct: number,
  allocationMode: AllocationMode
): Record<string, CalculatedPlayerHandicap> {
  const pct = Math.max(0, Math.min(125, allowancePct));

  const interim = players.map((player) => {
    const tee = getTeeForPlayer(course, player.teeName);
    const unroundedCH = player.ghinIndex * (tee.slope / 113) + (tee.rating - tee.par);
    const courseHandicap = roundHalfAwayFromZero(unroundedCH);
    const unroundedPH = unroundedCH * (pct / 100);
    const playingHandicap = roundHalfAwayFromZero(unroundedPH);
    return {
      player,
      tee,
      unroundedCH,
      courseHandicap,
      unroundedPH,
      playingHandicap,
    };
  });

  const minPH = interim.length > 0 ? Math.min(...interim.map((i) => i.playingHandicap)) : 0;

  const result: Record<string, CalculatedPlayerHandicap> = {};
  for (const item of interim) {
    const strokesReceived =
      allocationMode === 'off_low' ? item.playingHandicap - minPH : item.playingHandicap;
    const strokesByHole: Record<number, number> = {};
    for (const hole of course.holes) {
      strokesByHole[hole.number] = getStrokesOnHole(strokesReceived, hole.handicapIndex);
    }
    result[item.player.id] = {
      playerId: item.player.id,
      tee: item.tee,
      unroundedCourseHandicap: item.unroundedCH,
      courseHandicap: item.courseHandicap,
      unroundedPlayingHandicap: item.unroundedPH,
      playingHandicap: item.playingHandicap,
      strokesReceived,
      strokesByHole,
    };
  }
  return result;
}
