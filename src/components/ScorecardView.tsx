import { useMemo, useState } from 'react';
import {
  BestBallSummary,
  CalculatedPlayerHandicap,
  HighLowSummary,
  RoundState,
  StrokePlayerTotals,
} from '../types/golf';
import { formatCourseHandicap } from '../utils/handicap';
import { formatRelToPar, getRoundGameMode } from '../utils/games';
import { StrokeDots } from './StrokeDots';

type CardSubTab = 'game' | 'card';

interface ScorecardViewProps {
  round: RoundState | null;
  handicaps: Record<string, CalculatedPlayerHandicap>;
  highLow: HighLowSummary | null;
  bestBall: BestBallSummary | null;
  strokeTotals: StrokePlayerTotals[];
  onJumpToHole: (holeNumber: number) => void;
  onStartNewRound: () => void;
  onFinishRound: () => void;
}

export function ScorecardView({
  round,
  handicaps,
  highLow,
  bestBall,
  strokeTotals,
  onJumpToHole,
  onStartNewRound,
  onFinishRound,
}: ScorecardViewProps) {
  const [subTab, setSubTab] = useState<CardSubTab>('game');
  const [scoreMode, setScoreMode] = useState<'gross' | 'net'>('net');

  const gameMode = round ? getRoundGameMode(round) : 'high_low';
  const strokeScoring = round?.config.strokeRules?.scoring ?? 'net';
  const bbScoring = round?.config.bestBallRules?.scoring ?? 'net';
  const bbFormat = round?.config.bestBallRules?.format ?? 'total';

  const rankedPlayers = useMemo(() => {
    return [...strokeTotals].sort((a, b) => {
      if (a.holesPlayed === 0 && b.holesPlayed === 0) return 0;
      if (a.holesPlayed === 0) return 1;
      if (b.holesPlayed === 0) return -1;
      return strokeScoring === 'net' ? a.relNet - b.relNet : a.relGross - b.relGross;
    });
  }, [strokeTotals, strokeScoring]);

  if (!round || !highLow || !bestBall) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h2 className="font-display text-2xl font-semibold text-ink">No active round</h2>
        <button
          type="button"
          onClick={onStartNewRound}
          className="min-h-[48px] px-6 rounded-xl bg-club-green text-white text-sm font-semibold hover:bg-club-green-dark transition cursor-pointer"
        >
          Start New Round
        </button>
      </div>
    );
  }

  const course = round.config.courseSnapshot;
  const frontHoles = course.holes.slice(0, 9);
  const backHoles = course.holes.slice(9, 18);
  const frontPar = frontHoles.reduce((s, h) => s + h.par, 0);
  const backPar = backHoles.reduce((s, h) => s + h.par, 0);
  const totalPar = frontPar + backPar;
  const { teamNames } = round.config;

  const gameTabLabel =
    gameMode === 'high_low' ? 'High/Low' : gameMode === 'best_ball' ? 'Best Ball' : 'Leaderboard';

  const headerHolesScored =
    gameMode === 'high_low'
      ? highLow.holesScored
      : gameMode === 'best_ball'
        ? bestBall.holesScored
        : Math.min(...strokeTotals.map((t) => t.holesPlayed), 18);

  const renderNineTable = (
    holesSlice: typeof frontHoles,
    label: string,
    parSum: number,
    sliceType: 'front' | 'back'
  ) => (
    <div className="bg-canvas border border-hairline rounded-2xl overflow-hidden">
      <div className="overflow-x-auto scorecard-scroll">
        <table className="w-full text-xs font-mono tabular-nums border-collapse min-w-[620px]">
          <thead>
            <tr className="bg-surface border-b border-hairline text-ink-muted">
              <th className="text-left font-sans font-semibold px-3 py-2.5 sticky left-0 bg-surface z-10 w-36">
                {label}
              </th>
              {holesSlice.map((h) => (
                <th key={h.number} className="px-2 py-2 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => onJumpToHole(h.number)}
                    className="w-8 h-7 rounded-md hover:bg-club-green-light hover:text-club-green transition cursor-pointer"
                  >
                    {h.number}
                  </button>
                </th>
              ))}
              <th className="px-3 py-2 text-right font-semibold text-ink bg-surface-muted/70">
                {sliceType === 'front' ? 'OUT' : 'IN'}
              </th>
            </tr>
            <tr className="border-b border-hairline text-ink-subtle bg-surface/50">
              <td className="font-sans px-3 py-1.5 sticky left-0 bg-surface/95 z-10">Par</td>
              {holesSlice.map((h) => (
                <td key={h.number} className="px-2 py-1.5 text-center">
                  {h.par}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right font-semibold text-ink bg-surface-muted/50">
                {parSum}
              </td>
            </tr>
            <tr className="border-b border-hairline text-ink-subtle bg-surface/30">
              <td className="font-sans px-3 py-1.5 sticky left-0 bg-surface/95 z-10">SI</td>
              {holesSlice.map((h) => (
                <td key={h.number} className="px-2 py-1.5 text-center">
                  {h.handicapIndex}
                </td>
              ))}
              <td className="px-3 py-1.5 text-right bg-surface-muted/40">—</td>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {round.config.players.map((p) => {
              const hc = handicaps[p.id];
              const totals = strokeTotals.find((t) => t.playerId === p.id);
              const sliceTotal =
                scoreMode === 'gross'
                  ? sliceType === 'front'
                    ? totals?.frontGross ?? 0
                    : totals?.backGross ?? 0
                  : sliceType === 'front'
                    ? totals?.frontNet ?? 0
                    : totals?.backNet ?? 0;

              return (
                <tr key={p.id} className="hover:bg-surface/40">
                  <td className="px-3 py-2.5 sticky left-0 bg-canvas z-10 border-r border-hairline/60">
                    <div className="font-sans font-semibold text-ink text-xs truncate max-w-[125px]">
                      {p.name}
                    </div>
                    <div className="text-[10px] text-ink-subtle">
                      {gameMode === 'stroke'
                        ? `${formatCourseHandicap(hc?.strokesReceived ?? 0)} str`
                        : `Team ${p.team} · ${formatCourseHandicap(hc?.strokesReceived ?? 0)} str`}
                    </div>
                  </td>
                  {holesSlice.map((h) => {
                    const gross = round.scores[p.id]?.[h.number];
                    const strokes = hc?.strokesByHole[h.number] ?? 0;
                    const display =
                      gross === undefined
                        ? undefined
                        : scoreMode === 'gross'
                          ? gross
                          : gross - strokes;
                    const diff = display !== undefined ? display - h.par : undefined;

                    return (
                      <td key={h.number} className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => onJumpToHole(h.number)}
                          className="w-9 h-9 mx-auto rounded-lg flex flex-col items-center justify-center hover:bg-surface-muted transition cursor-pointer"
                        >
                          <span
                            className={`text-xs font-semibold leading-none ${
                              display === undefined
                                ? 'text-ink-subtle'
                                : diff !== undefined && diff <= -2
                                  ? 'w-6 h-6 rounded-full border-2 border-club-brass text-ink flex items-center justify-center'
                                  : diff === -1
                                    ? 'w-6 h-6 rounded-full border border-club-green text-club-green flex items-center justify-center'
                                    : diff !== undefined && diff >= 2
                                      ? 'w-6 h-6 border border-ink-subtle/70 text-ink-muted flex items-center justify-center'
                                      : 'text-ink'
                            }`}
                          >
                            {display ?? '·'}
                          </span>
                          {strokes !== 0 && (
                            <span className="mt-0.5 leading-none">
                              <StrokeDots strokes={strokes} variant="compact" />
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2.5 text-right font-semibold text-ink bg-surface-muted/40">
                    {sliceTotal > 0 ? sliceTotal : '—'}
                  </td>
                </tr>
              );
            })}

            {gameMode === 'high_low' && (
              <>
                <tr className="bg-surface/60 text-[11px]">
                  <td className="font-sans font-semibold px-3 py-2 sticky left-0 bg-surface z-10 text-club-green">
                    {teamNames.A}
                  </td>
                  {holesSlice.map((h) => {
                    const hr = highLow.holes[h.number - 1];
                    return (
                      <td
                        key={h.number}
                        className="px-2 py-2 text-center font-semibold text-club-green"
                      >
                        {hr && hr.totalA > 0 ? `+${hr.totalA}` : '·'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold text-club-green bg-surface-muted/60">
                    {sliceType === 'front' ? highLow.frontA : highLow.backA}
                  </td>
                </tr>
                <tr className="bg-surface/60 text-[11px]">
                  <td className="font-sans font-semibold px-3 py-2 sticky left-0 bg-surface z-10 text-club-brass-dark">
                    {teamNames.B}
                  </td>
                  {holesSlice.map((h) => {
                    const hr = highLow.holes[h.number - 1];
                    return (
                      <td
                        key={h.number}
                        className="px-2 py-2 text-center font-semibold text-club-brass-dark"
                      >
                        {hr && hr.totalB > 0 ? `+${hr.totalB}` : '·'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold text-club-brass-dark bg-surface-muted/60">
                    {sliceType === 'front' ? highLow.frontB : highLow.backB}
                  </td>
                </tr>
              </>
            )}

            {gameMode === 'best_ball' && (
              <>
                <tr className="bg-surface/60 text-[11px]">
                  <td className="font-sans font-semibold px-3 py-2 sticky left-0 bg-surface z-10 text-club-green">
                    {teamNames.A} Best
                  </td>
                  {holesSlice.map((h) => {
                    const bh = bestBall.holes[h.number - 1];
                    return (
                      <td
                        key={h.number}
                        className={`px-2 py-2 text-center font-semibold ${
                          bh?.winner === 'A' ? 'text-club-green' : 'text-ink-muted'
                        }`}
                      >
                        {bh?.teamABest ?? '·'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold text-club-green bg-surface-muted/60">
                    {(sliceType === 'front' ? bestBall.frontA : bestBall.backA) || '—'}
                  </td>
                </tr>
                <tr className="bg-surface/60 text-[11px]">
                  <td className="font-sans font-semibold px-3 py-2 sticky left-0 bg-surface z-10 text-club-brass-dark">
                    {teamNames.B} Best
                  </td>
                  {holesSlice.map((h) => {
                    const bh = bestBall.holes[h.number - 1];
                    return (
                      <td
                        key={h.number}
                        className={`px-2 py-2 text-center font-semibold ${
                          bh?.winner === 'B' ? 'text-club-brass-dark' : 'text-ink-muted'
                        }`}
                      >
                        {bh?.teamBBest ?? '·'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold text-club-brass-dark bg-surface-muted/60">
                    {(sliceType === 'front' ? bestBall.frontB : bestBall.backB) || '—'}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-ink-subtle">
            {course.name} · Par {totalPar} · {headerHolesScored}/18
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink">Card</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onJumpToHole(round.currentHole)}
            className="min-h-[40px] px-3.5 rounded-xl border border-hairline bg-canvas text-xs font-semibold text-ink hover:bg-surface-muted transition cursor-pointer"
          >
            Hole {round.currentHole}
          </button>
          <button
            type="button"
            onClick={onFinishRound}
            className="min-h-[40px] px-4 rounded-xl bg-club-green text-white text-xs font-semibold hover:bg-club-green-dark transition cursor-pointer"
          >
            Finish
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('game')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === 'game' ? 'bg-canvas text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {gameTabLabel}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('card')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === 'card' ? 'bg-canvas text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
            }`}
          >
            18 Holes
          </button>
        </div>

        {subTab === 'card' && (
          <div className="inline-flex items-center gap-1 p-1 bg-surface-muted rounded-xl">
            {(['net', 'gross'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setScoreMode(mode)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                  scoreMode === mode ? 'bg-canvas text-club-green shadow-sm' : 'text-ink-muted'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* High/Low Sub-tab */}
      {subTab === 'game' && gameMode === 'high_low' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs font-semibold text-club-green">{teamNames.A}</p>
              <p className="font-display text-3xl font-semibold font-mono tabular-nums text-ink mt-0.5">
                {highLow.totalA}
              </p>
              <p className="text-xs font-mono tabular-nums text-ink-subtle">
                {highLow.frontA} / {highLow.backA}
              </p>
            </div>
            <div className="bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs font-semibold text-club-brass-dark">{teamNames.B}</p>
              <p className="font-display text-3xl font-semibold font-mono tabular-nums text-ink mt-0.5">
                {highLow.totalB}
              </p>
              <p className="text-xs font-mono tabular-nums text-ink-subtle">
                {highLow.frontB} / {highLow.backB}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs text-ink-subtle">Margin</p>
              <p className="font-display text-2xl font-semibold font-mono tabular-nums text-ink mt-1">
                {highLow.netDiffA === 0
                  ? 'Tied'
                  : highLow.netDiffA > 0
                    ? `${teamNames.A} +${highLow.netDiffA}`
                    : `${teamNames.B} +${Math.abs(highLow.netDiffA)}`}
              </p>
            </div>
          </div>

          <div className="bg-canvas border border-hairline rounded-2xl overflow-hidden">
            <div className="overflow-x-auto scorecard-scroll">
              <table className="w-full text-xs border-collapse min-w-[540px]">
                <thead>
                  <tr className="bg-surface border-b border-hairline text-ink-muted font-medium">
                    <th className="px-4 py-2.5 text-left">Hole</th>
                    <th className="px-2 py-2.5 text-center">Low</th>
                    <th className="px-2 py-2.5 text-center">High</th>
                    <th className="px-2 py-2.5 text-center">Birdies</th>
                    <th className="px-2 py-2.5 text-center">KP</th>
                    <th className="px-3 py-2.5 text-right text-club-green">{teamNames.A}</th>
                    <th className="px-4 py-2.5 text-right text-club-brass-dark">{teamNames.B}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline font-mono tabular-nums">
                  {highLow.holes.map((hr) => (
                    <tr
                      key={hr.holeNumber}
                      onClick={() => onJumpToHole(hr.holeNumber)}
                      className="hover:bg-surface/70 cursor-pointer transition"
                    >
                      <td className="px-4 py-2.5 font-semibold text-ink">
                        #{hr.holeNumber}{' '}
                        <span className="font-normal text-ink-subtle">P{hr.par}</span>
                      </td>
                      <td className="px-2 py-2.5 text-center font-sans">
                        {!hr.isComplete ? (
                          <span className="text-ink-subtle">—</span>
                        ) : hr.lowWinner === 'tie' ? (
                          <span className="text-ink-muted">Tie</span>
                        ) : (
                          <span
                            className={
                              hr.lowWinner === 'A'
                                ? 'text-club-green font-semibold'
                                : 'text-club-brass-dark font-semibold'
                            }
                          >
                            {hr.lowWinner === 'A' ? teamNames.A : teamNames.B}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center font-sans">
                        {!hr.isComplete ? (
                          <span className="text-ink-subtle">—</span>
                        ) : hr.highWinner === 'tie' ? (
                          <span className="text-ink-muted">Tie</span>
                        ) : (
                          <span
                            className={
                              hr.highWinner === 'A'
                                ? 'text-club-green font-semibold'
                                : 'text-club-brass-dark font-semibold'
                            }
                          >
                            {hr.highWinner === 'A' ? teamNames.A : teamNames.B}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center font-sans text-ink">
                        {hr.birdiePtsA === 0 && hr.birdiePtsB === 0
                          ? '—'
                          : [...hr.birdieNamesA, ...hr.birdieNamesB].join(', ')}
                      </td>
                      <td className="px-2 py-2.5 text-center font-sans">
                        {hr.par !== 3
                          ? '—'
                          : hr.kpWinner
                            ? hr.kpWinner === 'A'
                              ? teamNames.A
                              : teamNames.B
                            : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-club-green">
                        {hr.totalA > 0 ? `+${hr.totalA}` : '0'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-club-brass-dark">
                        {hr.totalB > 0 ? `+${hr.totalB}` : '0'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Best Ball Sub-tab */}
      {subTab === 'game' && gameMode === 'best_ball' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs font-semibold text-club-green">{teamNames.A}</p>
              <p className="font-display text-3xl font-semibold font-mono tabular-nums text-ink mt-0.5">
                {bbFormat === 'match'
                  ? bestBall.winsA
                  : bestBall.holesScored > 0
                    ? bestBall.totalA
                    : '—'}
              </p>
              <p className="text-xs font-mono tabular-nums text-ink-subtle">
                {bbFormat === 'match'
                  ? 'Holes won'
                  : `${bestBall.frontA || '—'} / ${bestBall.backA || '—'}`}
              </p>
            </div>
            <div className="bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs font-semibold text-club-brass-dark">{teamNames.B}</p>
              <p className="font-display text-3xl font-semibold font-mono tabular-nums text-ink mt-0.5">
                {bbFormat === 'match'
                  ? bestBall.winsB
                  : bestBall.holesScored > 0
                    ? bestBall.totalB
                    : '—'}
              </p>
              <p className="text-xs font-mono tabular-nums text-ink-subtle">
                {bbFormat === 'match'
                  ? 'Holes won'
                  : `${bestBall.frontB || '—'} / ${bestBall.backB || '—'}`}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-canvas border border-hairline rounded-2xl p-4">
              <p className="text-xs text-ink-subtle">
                {bbFormat === 'match' ? 'Match' : 'Total'} · {bbScoring === 'net' ? 'Net' : 'Gross'}
              </p>
              <p className="font-display text-xl font-semibold text-ink mt-1">
                {bestBall.statusText}
              </p>
              {bestBall.holesScored > 0 && bbFormat === 'match' && (
                <p className="text-xs font-mono tabular-nums text-ink-subtle">
                  {bestBall.ties} halved
                </p>
              )}
            </div>
          </div>

          <div className="bg-canvas border border-hairline rounded-2xl overflow-hidden">
            <div className="overflow-x-auto scorecard-scroll">
              <table className="w-full text-xs border-collapse min-w-[400px]">
                <thead>
                  <tr className="bg-surface border-b border-hairline text-ink-muted font-medium">
                    <th className="px-4 py-2.5 text-left">Hole</th>
                    <th className="px-3 py-2.5 text-center text-club-green">{teamNames.A}</th>
                    <th className="px-3 py-2.5 text-center text-club-brass-dark">{teamNames.B}</th>
                    <th className="px-4 py-2.5 text-right">Winner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline font-mono tabular-nums">
                  {bestBall.holes.map((bh) => (
                    <tr
                      key={bh.holeNumber}
                      onClick={() => onJumpToHole(bh.holeNumber)}
                      className="hover:bg-surface/70 cursor-pointer transition"
                    >
                      <td className="px-4 py-2.5 font-semibold text-ink">
                        #{bh.holeNumber}{' '}
                        <span className="font-normal text-ink-subtle">P{bh.par}</span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-ink">
                        {bh.teamABest ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-ink">
                        {bh.teamBBest ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-sans">
                        {!bh.isComplete ? (
                          <span className="text-ink-subtle">—</span>
                        ) : bh.winner === 'tie' ? (
                          <span className="text-ink-muted">Tie</span>
                        ) : (
                          <span
                            className={
                              bh.winner === 'A'
                                ? 'text-club-green font-semibold'
                                : 'text-club-brass-dark font-semibold'
                            }
                          >
                            {bh.winner === 'A' ? teamNames.A : teamNames.B}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Stroke Play Leaderboard Sub-tab */}
      {subTab === 'game' && gameMode === 'stroke' && (
        <div className="bg-canvas border border-hairline rounded-2xl overflow-hidden">
          <div className="overflow-x-auto scorecard-scroll">
            <table className="w-full text-xs border-collapse min-w-[420px]">
              <thead>
                <tr className="bg-surface border-b border-hairline text-ink-muted font-medium">
                  <th className="px-4 py-2.5 text-left w-10">Pos</th>
                  <th className="px-2 py-2.5 text-left">Golfer</th>
                  <th className="px-2 py-2.5 text-center">Thru</th>
                  <th className="px-2 py-2.5 text-right">Gross</th>
                  <th className="px-2 py-2.5 text-right">Net</th>
                  <th className="px-4 py-2.5 text-right text-club-green">
                    To Par ({strokeScoring === 'net' ? 'Net' : 'Gross'})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-mono tabular-nums">
                {rankedPlayers.map((st, idx) => {
                  const hc = handicaps[st.playerId];
                  const rel = strokeScoring === 'net' ? st.relNet : st.relGross;
                  return (
                    <tr key={st.playerId} className="hover:bg-surface/40">
                      <td className="px-4 py-3 text-ink-subtle font-semibold">
                        {st.holesPlayed > 0 ? idx + 1 : '—'}
                      </td>
                      <td className="px-2 py-3 font-sans">
                        <span className="font-semibold text-ink">{st.name}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-ink-subtle">
                          CH {formatCourseHandicap(hc?.courseHandicap ?? 0)}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-center text-ink-muted">
                        {st.holesPlayed > 0 ? st.holesPlayed : '—'}
                      </td>
                      <td
                        className={`px-2 py-3 text-right ${
                          strokeScoring === 'gross' ? 'font-semibold text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {st.holesPlayed > 0 ? st.totalGross : '—'}
                      </td>
                      <td
                        className={`px-2 py-3 text-right ${
                          strokeScoring === 'net' ? 'font-semibold text-ink' : 'text-ink-muted'
                        }`}
                      >
                        {st.holesPlayed > 0 ? st.totalNet : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-club-green">
                        {formatRelToPar(rel, st.holesPlayed)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 18 Holes Grid Sub-tab */}
      {subTab === 'card' && (
        <div className="space-y-4">
          {renderNineTable(frontHoles, 'Front 9', frontPar, 'front')}
          {renderNineTable(backHoles, 'Back 9', backPar, 'back')}

          <div className="bg-canvas border border-hairline rounded-2xl divide-y divide-hairline text-xs">
            {strokeTotals.map((st) => {
              const hc = handicaps[st.playerId];
              return (
                <div
                  key={st.playerId}
                  className="px-4 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-ink">
                    {st.name}{' '}
                    <span className="font-normal text-ink-subtle font-mono">
                      CH {formatCourseHandicap(hc?.courseHandicap ?? 0)}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-ink-muted">
                    Gross {st.holesPlayed > 0 ? st.totalGross : '—'} ·{' '}
                    <strong className="text-club-green">
                      Net {st.holesPlayed > 0 ? st.totalNet : '—'}
                    </strong>{' '}
                    ({formatRelToPar(st.relNet, st.holesPlayed)})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
