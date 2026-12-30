import {
  BestBallHoleResult,
  BestBallSummary,
  CalculatedPlayerHandicap,
  GameMode,
  HighLowHoleResult,
  HighLowSummary,
  PlayerHoleResult,
  RoundState,
  StrokePlayerTotals,
  TeamId,
} from '../types/golf';
import { calculateRoundHandicaps } from './handicap';

export function getRoundGameMode(round: RoundState): GameMode {
  return round.config.gameMode ?? 'high_low';
}

export function getGameModeLabel(mode: GameMode): string {
  if (mode === 'stroke') return 'Stroke Play';
  if (mode === 'best_ball') return 'Best Ball';
  return 'High/Low';
}

export function getRoundHandicapMap(round: RoundState): Record<string, CalculatedPlayerHandicap> {
  return calculateRoundHandicaps(
    round.config.courseSnapshot,
    round.config.players,
    100,
    round.config.allocationMode
  );
}

export function calculateHighLow(
  round: RoundState,
  handicaps?: Record<string, CalculatedPlayerHandicap>
): HighLowSummary {
  const hcpMap = handicaps ?? getRoundHandicapMap(round);
  const { courseSnapshot, players, highLowRules } = round.config;
  const teamAPlayers = players.filter((p) => p.team === 'A');
  const teamBPlayers = players.filter((p) => p.team === 'B');

  const holes: HighLowHoleResult[] = [];
  let frontA = 0;
  let frontB = 0;
  let backA = 0;
  let backB = 0;
  let lowWinsA = 0;
  let lowWinsB = 0;
  let highWinsA = 0;
  let highWinsB = 0;
  let birdiePtsA = 0;
  let birdiePtsB = 0;
  let kpPtsA = 0;
  let kpPtsB = 0;
  let holesScored = 0;

  for (const hole of courseSnapshot.holes) {
    const playerResults: PlayerHoleResult[] = players.map((p) => {
      const gross = round.scores[p.id]?.[hole.number];
      const strokesOnHole = hcpMap[p.id]?.strokesByHole[hole.number] ?? 0;
      const net = gross !== undefined ? gross - strokesOnHole : undefined;
      const relToParGross = gross !== undefined ? gross - hole.par : undefined;
      const relToParNet = net !== undefined ? net - hole.par : undefined;

      const birdieRef = highLowRules.birdieMode === 'net' ? relToParNet : relToParGross;
      const isEagleOrBetter = birdieRef !== undefined && birdieRef <= -2;
      const isBirdie = birdieRef !== undefined && birdieRef === -1;

      return {
        playerId: p.id,
        name: p.name,
        team: p.team,
        gross,
        net,
        strokesOnHole,
        relToParGross,
        relToParNet,
        isBirdie,
        isEagleOrBetter,
      };
    });

    const aResults = playerResults.filter((r) => r.team === 'A');
    const bResults = playerResults.filter((r) => r.team === 'B');
    const allAComplete = teamAPlayers.length > 0 && aResults.every((r) => r.net !== undefined);
    const allBComplete = teamBPlayers.length > 0 && bResults.every((r) => r.net !== undefined);
    const isComplete = allAComplete && allBComplete;

    let teamALow: number | undefined;
    let teamBLow: number | undefined;
    let teamAHigh: number | undefined;
    let teamBHigh: number | undefined;
    let lowWinner: TeamId | 'tie' | null = null;
    let highLoser: TeamId | 'tie' | null = null;
    let highWinner: TeamId | 'tie' | null = null;
    let totalA = 0;
    let totalB = 0;

    if (isComplete) {
      holesScored += 1;
      const aNets = aResults.map((r) => r.net as number);
      const bNets = bResults.map((r) => r.net as number);

      teamALow = Math.min(...aNets);
      teamBLow = Math.min(...bNets);
      teamAHigh = Math.max(...aNets);
      teamBHigh = Math.max(...bNets);

      if (teamALow < teamBLow) {
        lowWinner = 'A';
        totalA += highLowRules.highLowPoints;
        lowWinsA += 1;
      } else if (teamBLow < teamALow) {
        lowWinner = 'B';
        totalB += highLowRules.highLowPoints;
        lowWinsB += 1;
      } else {
        lowWinner = 'tie';
      }

      if (teamAHigh > teamBHigh) {
        highLoser = 'A';
        highWinner = 'B';
        totalB += highLowRules.highLowPoints;
        highWinsB += 1;
      } else if (teamBHigh > teamAHigh) {
        highLoser = 'B';
        highWinner = 'A';
        totalA += highLowRules.highLowPoints;
        highWinsA += 1;
      } else {
        highLoser = 'tie';
        highWinner = 'tie';
      }
    }

    let birdiesA = 0;
    let birdiesB = 0;
    let eaglesA = 0;
    let eaglesB = 0;
    let holeBirdiePtsA = 0;
    let holeBirdiePtsB = 0;
    const birdieNamesA: string[] = [];
    const birdieNamesB: string[] = [];

    for (const pr of playerResults) {
      if (pr.isBirdie || pr.isEagleOrBetter) {
        const pts =
          pr.isEagleOrBetter && highLowRules.eagleBonus
            ? highLowRules.birdiePoints * 2
            : highLowRules.birdiePoints;
        const shortName = pr.name.split(' ')[0];
        if (pr.team === 'A') {
          if (pr.isEagleOrBetter) eaglesA += 1;
          else birdiesA += 1;
          holeBirdiePtsA += pts;
          birdieNamesA.push(
            pr.isEagleOrBetter && highLowRules.eagleBonus ? `${shortName} (Eagle)` : shortName
          );
        } else {
          if (pr.isEagleOrBetter) eaglesB += 1;
          else birdiesB += 1;
          holeBirdiePtsB += pts;
          birdieNamesB.push(
            pr.isEagleOrBetter && highLowRules.eagleBonus ? `${shortName} (Eagle)` : shortName
          );
        }
      }
    }
    totalA += holeBirdiePtsA;
    totalB += holeBirdiePtsB;
    birdiePtsA += holeBirdiePtsA;
    birdiePtsB += holeBirdiePtsB;

    const kpWinner = hole.par === 3 ? round.kpWinners[hole.number] ?? null : null;
    const kpPtsHoleA = kpWinner === 'A' ? highLowRules.kpPoints : 0;
    const kpPtsHoleB = kpWinner === 'B' ? highLowRules.kpPoints : 0;
    totalA += kpPtsHoleA;
    totalB += kpPtsHoleB;
    kpPtsA += kpPtsHoleA;
    kpPtsB += kpPtsHoleB;

    // Cancel out opposing points on the hole (e.g. 2-2 -> 0-0, 3-2 -> 1-0)
    const holeDiff = totalA - totalB;
    totalA = holeDiff > 0 ? holeDiff : 0;
    totalB = holeDiff < 0 ? Math.abs(holeDiff) : 0;

    if (hole.number <= 9) {
      frontA += totalA;
      frontB += totalB;
    } else {
      backA += totalA;
      backB += totalB;
    }

    holes.push({
      holeNumber: hole.number,
      par: hole.par,
      isComplete,
      teamALow,
      teamBLow,
      teamAHigh,
      teamBHigh,
      lowWinner,
      highLoser,
      highWinner,
      birdiesA,
      birdiesB,
      eaglesA,
      eaglesB,
      birdiePtsA: holeBirdiePtsA,
      birdiePtsB: holeBirdiePtsB,
      birdieNamesA,
      birdieNamesB,
      kpWinner,
      kpPtsA: kpPtsHoleA,
      kpPtsB: kpPtsHoleB,
      totalA,
      totalB,
      playerResults,
    });
  }

  const totalA = frontA + backA;
  const totalB = frontB + backB;
  const netDiffA = totalA - totalB;

  return {
    holes,
    frontA,
    frontB,
    backA,
    backB,
    totalA,
    totalB,
    netDiffA,
    lowWinsA,
    lowWinsB,
    highWinsA,
    highWinsB,
    birdiePtsA,
    birdiePtsB,
    kpPtsA,
    kpPtsB,
    holesScored,
  };
}

export function calculateBestBall(
  round: RoundState,
  handicaps?: Record<string, CalculatedPlayerHandicap>
): BestBallSummary {
  const hcpMap = handicaps ?? getRoundHandicapMap(round);
  const { courseSnapshot, players, teamNames } = round.config;
  const scoring = round.config.bestBallRules?.scoring ?? 'net';
  const format = round.config.bestBallRules?.format ?? 'total';

  const teamA = players.filter((p) => p.team === 'A');
  const teamB = players.filter((p) => p.team === 'B');

  const holes: BestBallHoleResult[] = [];
  let frontA = 0;
  let frontB = 0;
  let backA = 0;
  let backB = 0;
  let parPlayed = 0;
  let winsA = 0;
  let winsB = 0;
  let ties = 0;
  let holesScored = 0;

  for (const hole of courseSnapshot.holes) {
    const getTeamScores = (team: typeof players) =>
      team
        .map((p) => {
          const gross = round.scores[p.id]?.[hole.number];
          if (gross === undefined) return undefined;
          const strokes = hcpMap[p.id]?.strokesByHole[hole.number] ?? 0;
          return scoring === 'net' ? gross - strokes : gross;
        })
        .filter((v): v is number => v !== undefined);

    const aScores = getTeamScores(teamA);
    const bScores = getTeamScores(teamB);
    const isComplete = aScores.length === teamA.length && bScores.length === teamB.length && teamA.length > 0 && teamB.length > 0;

    let teamABest: number | undefined;
    let teamBBest: number | undefined;
    let winner: TeamId | 'tie' | null = null;

    if (aScores.length > 0) teamABest = Math.min(...aScores);
    if (bScores.length > 0) teamBBest = Math.min(...bScores);

    if (isComplete && teamABest !== undefined && teamBBest !== undefined) {
      holesScored += 1;
      parPlayed += hole.par;
      if (hole.number <= 9) {
        frontA += teamABest;
        frontB += teamBBest;
      } else {
        backA += teamABest;
        backB += teamBBest;
      }

      if (teamABest < teamBBest) {
        winner = 'A';
        winsA += 1;
      } else if (teamBBest < teamABest) {
        winner = 'B';
        winsB += 1;
      } else {
        winner = 'tie';
        ties += 1;
      }
    }

    holes.push({
      holeNumber: hole.number,
      par: hole.par,
      isComplete,
      teamABest,
      teamBBest,
      winner,
    });
  }

  const totalA = frontA + backA;
  const totalB = frontB + backB;
  const matchDiffA = winsA - winsB;
  const holesRemaining = courseSnapshot.holes.length - holesScored;

  let statusText = 'Not started';
  if (holesScored > 0) {
    if (format === 'match') {
      const absDiff = Math.abs(matchDiffA);
      if (matchDiffA === 0) statusText = holesRemaining === 0 ? 'Halved' : 'All Square';
      else if (holesRemaining === 0)
        statusText = `${matchDiffA > 0 ? teamNames.A : teamNames.B} ${absDiff} UP`;
      else if (absDiff > holesRemaining)
        statusText = `${matchDiffA > 0 ? teamNames.A : teamNames.B} ${absDiff} & ${holesRemaining}`;
      else statusText = `${matchDiffA > 0 ? teamNames.A : teamNames.B} ${absDiff} UP`;
    } else {
      if (totalA === totalB) statusText = `Tied (${totalA})`;
      else if (totalA < totalB) statusText = `${teamNames.A} leads by ${totalB - totalA}`;
      else statusText = `${teamNames.B} leads by ${totalA - totalB}`;
    }
  }

  return {
    holes,
    frontA,
    frontB,
    backA,
    backB,
    totalA,
    totalB,
    relA: totalA - parPlayed,
    relB: totalB - parPlayed,
    winsA,
    winsB,
    ties,
    holesScored,
    matchDiffA,
    statusText,
  };
}

export function calculateStrokeTotals(
  round: RoundState,
  handicaps?: Record<string, CalculatedPlayerHandicap>
): StrokePlayerTotals[] {
  const hcpMap = handicaps ?? getRoundHandicapMap(round);
  const { courseSnapshot, players } = round.config;

  return players.map((p) => {
    let frontGross = 0;
    let backGross = 0;
    let frontNet = 0;
    let backNet = 0;
    let parPlayed = 0;
    let holesPlayed = 0;
    let birdiesGross = 0;
    let birdiesNet = 0;
    let parsOrBetterGross = 0;

    for (const hole of courseSnapshot.holes) {
      const gross = round.scores[p.id]?.[hole.number];
      if (gross === undefined) continue;
      const strokes = hcpMap[p.id]?.strokesByHole[hole.number] ?? 0;
      const net = gross - strokes;
      holesPlayed += 1;
      parPlayed += hole.par;
      if (hole.number <= 9) {
        frontGross += gross;
        frontNet += net;
      } else {
        backGross += gross;
        backNet += net;
      }
      if (gross <= hole.par - 1) birdiesGross += 1;
      if (net <= hole.par - 1) birdiesNet += 1;
      if (gross <= hole.par) parsOrBetterGross += 1;
    }

    const totalGross = frontGross + backGross;
    const totalNet = frontNet + backNet;
    return {
      playerId: p.id,
      name: p.name,
      team: p.team,
      holesPlayed,
      frontGross,
      backGross,
      totalGross,
      frontNet,
      backNet,
      totalNet,
      relGross: totalGross - parPlayed,
      relNet: totalNet - parPlayed,
      birdiesGross,
      birdiesNet,
      parsOrBetterGross,
    };
  });
}

export function formatRelToPar(rel: number, holesPlayed: number): string {
  if (holesPlayed === 0) return '—';
  if (rel === 0) return 'E';
  return rel > 0 ? `+${rel}` : String(rel);
}

export function getScoreLabel(score: number, par: number): string {
  const diff = score - par;
  if (diff <= -3) return 'Albatross';
  if (diff === -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double';
  return `+${diff}`;
}
