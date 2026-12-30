import { ChevronLeft, ChevronRight, Flag, Minus, Plus, SlidersHorizontal } from 'lucide-react';
import { useMemo } from 'react';
import {
  BestBallSummary,
  CalculatedPlayerHandicap,
  HighLowSummary,
  RoundPlayer,
  RoundState,
  StrokePlayerTotals,
  TeamId,
} from '../types/golf';
import { formatRelToPar, getRoundGameMode } from '../utils/games';
import { StrokeDots } from './StrokeDots';

interface LiveRoundViewProps {
  round: RoundState;
  handicaps: Record<string, CalculatedPlayerHandicap>;
  highLow: HighLowSummary;
  bestBall: BestBallSummary;
  strokeTotals: StrokePlayerTotals[];
  onSelectHole: (holeNumber: number) => void;
  onChangeScore: (playerId: string, holeNumber: number, score: number | undefined) => void;
  onSetKpWinner: (holeNumber: number, team: TeamId | null) => void;
  onOpenSettings: () => void;
  onFinishRound: () => void;
}

export function LiveRoundView({
  round,
  handicaps,
  highLow,
  bestBall,
  strokeTotals,
  onSelectHole,
  onChangeScore,
  onSetKpWinner,
  onOpenSettings,
  onFinishRound,
}: LiveRoundViewProps) {
  const gameMode = getRoundGameMode(round);
  const holeNumber = round.currentHole;
  const course = round.config.courseSnapshot;
  const holeDef = course.holes[holeNumber - 1] ?? course.holes[0];
  const holeResult = highLow.holes[holeNumber - 1];
  const bbHole = bestBall.holes[holeNumber - 1];
  const rules = round.config.highLowRules;
  const strokeScoring = round.config.strokeRules?.scoring ?? 'net';
  const bbScoring = round.config.bestBallRules?.scoring ?? 'net';
  const bbFormat = round.config.bestBallRules?.format ?? 'total';

  const useNetForHighlight =
    gameMode === 'high_low'
      ? rules.birdieMode === 'net'
      : gameMode === 'best_ball'
        ? bbScoring === 'net'
        : strokeScoring === 'net';

  const showStrokeDots =
    gameMode === 'high_low'
      ? true
      : gameMode === 'best_ball'
        ? bbScoring === 'net'
        : strokeScoring === 'net';

  const teamAPlayers = useMemo(
    () => round.config.players.filter((p) => p.team === 'A'),
    [round.config.players]
  );
  const teamBPlayers = useMemo(
    () => round.config.players.filter((p) => p.team === 'B'),
    [round.config.players]
  );

  const strokeLeader = useMemo(() => {
    const active = strokeTotals.filter((t) => t.holesPlayed > 0);
    if (active.length === 0) return null;
    return [...active].sort((a, b) =>
      strokeScoring === 'net' ? a.relNet - b.relNet : a.relGross - b.relGross
    )[0];
  }, [strokeTotals, strokeScoring]);

  const strokeHolesScored = useMemo(() => {
    if (round.config.players.length === 0) return 0;
    return course.holes.filter((h) =>
      round.config.players.every((p) => round.scores[p.id]?.[h.number] !== undefined)
    ).length;
  }, [course.holes, round.config.players, round.scores]);

  const holesScored =
    gameMode === 'high_low'
      ? highLow.holesScored
      : gameMode === 'best_ball'
        ? bestBall.holesScored
        : strokeHolesScored;

  const isHoleDone = (hNum: number) => {
    if (gameMode === 'high_low') return Boolean(highLow.holes[hNum - 1]?.isComplete);
    if (gameMode === 'best_ball') return Boolean(bestBall.holes[hNum - 1]?.isComplete);
    return (
      round.config.players.length > 0 &&
      round.config.players.every((p) => round.scores[p.id]?.[hNum] !== undefined)
    );
  };

  const handleStep = (player: RoundPlayer, delta: number) => {
    const current = round.scores[player.id]?.[holeNumber];
    if (current === undefined) {
      onChangeScore(
        player.id,
        holeNumber,
        delta > 0 ? holeDef.par + 1 : delta < 0 ? holeDef.par - 1 : holeDef.par
      );
      return;
    }
    onChangeScore(player.id, holeNumber, Math.max(1, Math.min(15, current + delta)));
  };

  const renderPlayerRow = (player: RoundPlayer, team: TeamId) => {
    const hcp = handicaps[player.id];
    const strokesOnHole = hcp?.strokesByHole[holeNumber] ?? 0;
    const gross = round.scores[player.id]?.[holeNumber];
    const net = gross !== undefined ? gross - strokesOnHole : undefined;
    const relCheck =
      gross !== undefined
        ? useNetForHighlight
          ? (net as number) - holeDef.par
          : gross - holeDef.par
        : undefined;
    const isBirdie = relCheck !== undefined && relCheck <= -1;
    const isEagle = relCheck !== undefined && relCheck <= -2;

    const subLabel =
      gross === undefined
        ? `Par ${holeDef.par}`
        : showStrokeDots
          ? `Net ${net}`
          : relCheck === 0
            ? 'Par'
            : relCheck! > 0
              ? `+${relCheck}`
              : `${relCheck}`;

    return (
      <div
        key={player.id}
        className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-hairline last:border-b-0"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm sm:text-base font-medium text-ink truncate">
              {player.name}
            </span>
            {showStrokeDots && <StrokeDots strokes={strokesOnHole} />}
          </div>
          <p className="text-xs font-mono tabular-nums text-ink-subtle mt-0.5">
            {subLabel}
            {isEagle ? (
              <span className="ml-1.5 font-sans font-semibold text-club-brass-dark">Eagle</span>
            ) : isBirdie ? (
              <span
                className={`ml-1.5 font-sans font-semibold ${
                  gameMode === 'stroke' || team === 'A' ? 'text-club-green' : 'text-club-brass-dark'
                }`}
              >
                Birdie
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(player, -1)}
            aria-label={`Decrease score for ${player.name}`}
            className="w-11 h-11 rounded-xl border border-hairline bg-surface hover:bg-surface-muted active:scale-95 transition flex items-center justify-center text-ink cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (gross === undefined) onChangeScore(player.id, holeNumber, holeDef.par);
            }}
            className={`w-11 h-11 rounded-xl font-mono tabular-nums text-lg font-semibold flex items-center justify-center transition cursor-pointer ${
              gross === undefined
                ? 'border border-dashed border-hairline text-ink-subtle bg-canvas'
                : isEagle
                  ? 'border-2 border-club-brass bg-club-brass-light text-ink'
                  : isBirdie
                    ? 'border-2 border-club-green bg-club-green-light text-club-green'
                    : 'border border-hairline bg-canvas text-ink'
            }`}
          >
            {gross ?? holeDef.par}
          </button>

          <button
            type="button"
            onClick={() => handleStep(player, 1)}
            aria-label={`Increase score for ${player.name}`}
            className="w-11 h-11 rounded-xl border border-hairline bg-surface hover:bg-surface-muted active:scale-95 transition flex items-center justify-center text-ink cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Compact Score Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          {gameMode === 'high_low' && (
            <div className="flex items-baseline gap-3 font-mono tabular-nums">
              <span className="text-xs font-sans font-semibold text-club-green">
                {round.config.teamNames.A}{' '}
                <strong className="font-mono text-lg">{highLow.totalA}</strong>
              </span>
              <span className="text-xs text-ink-subtle">–</span>
              <span className="text-xs font-sans font-semibold text-club-brass-dark">
                <strong className="font-mono text-lg">{highLow.totalB}</strong>{' '}
                {round.config.teamNames.B}
              </span>
            </div>
          )}

          {gameMode === 'best_ball' &&
            (bbFormat === 'match' ? (
              <div className="flex items-baseline gap-2.5">
                <span className="text-sm font-semibold text-ink">{bestBall.statusText}</span>
                <span className="text-xs font-mono tabular-nums text-ink-subtle">
                  {bestBall.winsA}–{bestBall.winsB}
                </span>
              </div>
            ) : (
              <div className="flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-xs font-sans font-semibold text-club-green">
                  {round.config.teamNames.A}{' '}
                  <strong className="font-mono text-lg">
                    {bestBall.holesScored > 0 ? bestBall.totalA : '—'}
                  </strong>
                </span>
                <span className="text-xs text-ink-subtle">–</span>
                <span className="text-xs font-sans font-semibold text-club-brass-dark">
                  <strong className="font-mono text-lg">
                    {bestBall.holesScored > 0 ? bestBall.totalB : '—'}
                  </strong>{' '}
                  {round.config.teamNames.B}
                </span>
              </div>
            ))}

          {gameMode === 'stroke' && (
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold text-ink">
                {strokeLeader ? strokeLeader.name.split(' ')[0] : 'Stroke Play'}
              </span>
              <span className="text-xs font-mono tabular-nums text-club-green font-semibold">
                {strokeLeader
                  ? formatRelToPar(
                      strokeScoring === 'net' ? strokeLeader.relNet : strokeLeader.relGross,
                      strokeLeader.holesPlayed
                    )
                  : strokeScoring === 'net'
                    ? 'Net'
                    : 'Gross'}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-xl border border-hairline bg-canvas hover:bg-surface-muted flex items-center justify-center text-ink-muted cursor-pointer"
            aria-label="Round settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onFinishRound}
            className="min-h-[40px] px-3.5 rounded-xl bg-club-green-light text-club-green hover:bg-club-green hover:text-white transition text-xs font-semibold cursor-pointer"
          >
            Finish
          </button>
        </div>
      </div>

      {/* Hole Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto scorecard-scroll pb-0.5">
        {course.holes.map((h) => {
          const isCurrent = h.number === holeNumber;
          const isDone = isHoleDone(h.number);
          return (
            <button
              key={h.number}
              type="button"
              onClick={() => onSelectHole(h.number)}
              className={`min-w-[40px] h-10 rounded-lg font-mono tabular-nums text-xs font-semibold transition shrink-0 cursor-pointer ${
                isCurrent
                  ? 'bg-club-green text-white'
                  : isDone
                    ? 'bg-club-green-light text-club-green'
                    : 'bg-canvas border border-hairline text-ink-muted'
              }`}
            >
              {h.number}
            </button>
          );
        })}
      </div>

      {/* Main Hole Card */}
      <div className="bg-canvas border border-hairline rounded-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-hairline flex items-baseline justify-between">
          <div className="flex items-baseline gap-2.5">
            <h2 className="font-display text-2xl font-semibold text-ink tabular-nums">
              Hole {holeDef.number}
            </h2>
            <span className="text-xs text-ink-muted font-medium">Par {holeDef.par}</span>
          </div>
          <span className="text-xs font-mono tabular-nums text-ink-subtle">
            SI {holeDef.handicapIndex}
            {holeDef.yardage ? ` · ${holeDef.yardage}y` : ''}
          </span>
        </div>

        {gameMode === 'stroke' ? (
          <div>{round.config.players.map((p) => renderPlayerRow(p, p.team))}</div>
        ) : (
          <>
            {/* Team A */}
            <div className="bg-surface/60 px-4 py-1.5 border-b border-hairline flex justify-between text-[11px]">
              <span className="font-semibold text-club-green">{round.config.teamNames.A}</span>
              <span className="font-mono tabular-nums text-ink-muted">
                {gameMode === 'high_low'
                  ? `+${holeResult?.totalA ?? 0}`
                  : `Best ${bbHole?.teamABest ?? '—'}`}
              </span>
            </div>
            <div>{teamAPlayers.map((p) => renderPlayerRow(p, 'A'))}</div>

            {/* Team B */}
            <div className="bg-surface/60 px-4 py-1.5 border-y border-hairline flex justify-between text-[11px]">
              <span className="font-semibold text-club-brass-dark">{round.config.teamNames.B}</span>
              <span className="font-mono tabular-nums text-ink-muted">
                {gameMode === 'high_low'
                  ? `+${holeResult?.totalB ?? 0}`
                  : `Best ${bbHole?.teamBBest ?? '—'}`}
              </span>
            </div>
            <div>{teamBPlayers.map((p) => renderPlayerRow(p, 'B'))}</div>
          </>
        )}

        {/* Par 3 KP (High/Low only) */}
        {gameMode === 'high_low' && holeDef.par === 3 && (
          <div className="px-4 py-3 bg-club-brass-light/50 border-t border-hairline flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink flex items-center gap-1.5 shrink-0">
              <Flag className="w-3.5 h-3.5 text-club-brass-dark" />
              KP (+{rules.kpPoints})
            </span>
            <div className="flex items-center gap-1.5">
              {(['A', 'B', null] as const).map((choice) => {
                const isActive = (round.kpWinners[holeNumber] ?? null) === choice;
                return (
                  <button
                    key={String(choice)}
                    type="button"
                    onClick={() => onSetKpWinner(holeNumber, choice)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? choice === 'A'
                          ? 'bg-club-green text-white'
                          : choice === 'B'
                            ? 'bg-club-brass text-white'
                            : 'bg-ink text-white'
                        : 'bg-canvas border border-hairline text-ink'
                    }`}
                  >
                    {choice === 'A'
                      ? round.config.teamNames.A
                      : choice === 'B'
                        ? round.config.teamNames.B
                        : 'None'}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Minimal Result Footer */}
        <div className="px-4 py-2.5 bg-surface border-t border-hairline text-xs text-ink-muted flex items-center justify-between gap-2">
          {gameMode === 'high_low' && holeResult?.isComplete ? (
            <span className="truncate">
              Low:{' '}
              <strong className="text-ink">
                {holeResult.lowWinner === 'tie'
                  ? 'Tie'
                  : holeResult.lowWinner === 'A'
                    ? round.config.teamNames.A
                    : round.config.teamNames.B}
              </strong>
              {' · '}
              High:{' '}
              <strong className="text-ink">
                {holeResult.highWinner === 'tie'
                  ? 'Tie'
                  : holeResult.highWinner === 'A'
                    ? round.config.teamNames.A
                    : round.config.teamNames.B}
              </strong>
            </span>
          ) : gameMode === 'best_ball' && bbHole?.isComplete ? (
            <span className="truncate">
              Best Ball:{' '}
              <strong className="text-ink">
                {bbHole.winner === 'tie'
                  ? 'Tie'
                  : bbHole.winner === 'A'
                    ? round.config.teamNames.A
                    : round.config.teamNames.B}
              </strong>
            </span>
          ) : gameMode === 'stroke' && isHoleDone(holeNumber) ? (
            <span className="truncate">
              Hole complete · {strokeScoring === 'net' ? 'Net' : 'Gross'}
            </span>
          ) : (
            <span className="text-ink-subtle">Enter scores</span>
          )}
          <span className="font-mono tabular-nums text-ink-subtle shrink-0">
            {holesScored}/18
          </span>
        </div>
      </div>

      {/* Thumb Navigation */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={holeNumber <= 1}
          onClick={() => onSelectHole(holeNumber - 1)}
          className="min-h-[48px] rounded-xl border border-hairline bg-canvas text-sm font-medium text-ink flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev
        </button>
        {holeNumber < 18 ? (
          <button
            type="button"
            onClick={() => onSelectHole(holeNumber + 1)}
            className="min-h-[48px] rounded-xl bg-club-green text-white text-sm font-semibold flex items-center justify-center gap-1 active:scale-[0.98] transition cursor-pointer"
          >
            Next Hole
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onFinishRound}
            className="min-h-[48px] rounded-xl bg-club-brass text-white text-sm font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            Review Round
          </button>
        )}
      </div>
    </div>
  );
}
