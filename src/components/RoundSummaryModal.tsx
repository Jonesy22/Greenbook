import { Check, Trophy, X } from 'lucide-react';
import {
  BestBallSummary,
  HighLowSummary,
  RoundState,
  StrokePlayerTotals,
} from '../types/golf';
import { formatRelToPar, getRoundGameMode } from '../utils/games';

interface RoundSummaryModalProps {
  round: RoundState;
  highLow: HighLowSummary;
  bestBall: BestBallSummary;
  strokeTotals: StrokePlayerTotals[];
  onClose: () => void;
  onSaveComplete: () => void;
  isAlreadyCompleted?: boolean;
}

export function RoundSummaryModal({
  round,
  highLow,
  bestBall,
  strokeTotals,
  onClose,
  onSaveComplete,
  isAlreadyCompleted = false,
}: RoundSummaryModalProps) {
  const gameMode = getRoundGameMode(round);
  const { teamNames, highLowRules } = round.config;
  const strokeScoring = round.config.strokeRules?.scoring ?? 'net';
  const bbScoring = round.config.bestBallRules?.scoring ?? 'net';
  const bbFormat = round.config.bestBallRules?.format ?? 'total';

  const highLowWinnerLabel =
    highLow.netDiffA === 0
      ? 'Match Halved'
      : highLow.netDiffA > 0
        ? `${teamNames.A} wins by ${highLow.netDiffA}`
        : `${teamNames.B} wins by ${Math.abs(highLow.netDiffA)}`;

  const rankedPlayers = [...strokeTotals].sort((a, b) => {
    if (a.holesPlayed === 0 && b.holesPlayed === 0) return 0;
    if (a.holesPlayed === 0) return 1;
    if (b.holesPlayed === 0) return -1;
    return strokeScoring === 'net' ? a.relNet - b.relNet : a.relGross - b.relGross;
  });
  const strokeWinner = rankedPlayers.find((p) => p.holesPlayed > 0) ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-canvas rounded-t-3xl sm:rounded-2xl border border-hairline max-h-[90vh] flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-hairline rounded-full mx-auto mt-3 sm:hidden" />
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <div>
            <p className="text-xs text-ink-subtle">{round.config.courseSnapshot.name}</p>
            <h2 className="font-display text-xl font-semibold text-ink">
              {isAlreadyCompleted ? 'Round Recap' : 'Finish Round'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-surface-muted flex items-center justify-center text-ink-muted cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* High/Low Recap */}
          {gameMode === 'high_low' && (
            <>
              <div className="bg-surface border border-hairline rounded-2xl p-5 text-center space-y-2">
                <Trophy className="w-5 h-5 text-club-brass mx-auto" />
                <p className="text-xs font-medium text-club-green">{highLowWinnerLabel}</p>
                <div className="flex items-center justify-center gap-6">
                  <div>
                    <p className="text-xs text-ink-subtle">{teamNames.A}</p>
                    <p className="font-display text-4xl font-semibold font-mono tabular-nums text-club-green">
                      {highLow.totalA}
                    </p>
                  </div>
                  <span className="text-ink-subtle font-mono text-sm">–</span>
                  <div>
                    <p className="text-xs text-ink-subtle">{teamNames.B}</p>
                    <p className="font-display text-4xl font-semibold font-mono tabular-nums text-club-brass-dark">
                      {highLow.totalB}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border border-hairline rounded-xl divide-y divide-hairline text-xs">
                <div className="grid grid-cols-3 px-4 py-2 text-ink-subtle bg-surface">
                  <span>High/Low</span>
                  <span className="text-right">{teamNames.A}</span>
                  <span className="text-right">{teamNames.B}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Front / Back</span>
                  <span className="text-right">
                    {highLow.frontA} / {highLow.backA}
                  </span>
                  <span className="text-right">
                    {highLow.frontB} / {highLow.backB}
                  </span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Low Net Wins</span>
                  <span className="text-right">{highLow.lowWinsA}</span>
                  <span className="text-right">{highLow.lowWinsB}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">High Net Pts</span>
                  <span className="text-right">{highLow.highWinsA}</span>
                  <span className="text-right">{highLow.highWinsB}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">
                    Birdies ({highLowRules.birdieMode})
                  </span>
                  <span className="text-right">{highLow.birdiePtsA}</span>
                  <span className="text-right">{highLow.birdiePtsB}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Par 3 KPs</span>
                  <span className="text-right">{highLow.kpPtsA}</span>
                  <span className="text-right">{highLow.kpPtsB}</span>
                </div>
              </div>
            </>
          )}

          {/* Best Ball Recap */}
          {gameMode === 'best_ball' && (
            <>
              <div className="bg-surface border border-hairline rounded-2xl p-5 text-center space-y-2">
                <Trophy className="w-5 h-5 text-club-brass mx-auto" />
                <p className="text-xs font-medium text-club-green">{bestBall.statusText}</p>
                <div className="flex items-center justify-center gap-6">
                  <div>
                    <p className="text-xs text-ink-subtle">{teamNames.A}</p>
                    <p className="font-display text-4xl font-semibold font-mono tabular-nums text-club-green">
                      {bbFormat === 'match' ? bestBall.winsA : bestBall.totalA || '—'}
                    </p>
                  </div>
                  <span className="text-ink-subtle font-mono text-sm">–</span>
                  <div>
                    <p className="text-xs text-ink-subtle">{teamNames.B}</p>
                    <p className="font-display text-4xl font-semibold font-mono tabular-nums text-club-brass-dark">
                      {bbFormat === 'match' ? bestBall.winsB : bestBall.totalB || '—'}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-ink-subtle">
                  {bbFormat === 'match' ? 'Holes Won' : 'Total Best Ball'} ·{' '}
                  {bbScoring === 'net' ? 'Net' : 'Gross'}
                </p>
              </div>

              <div className="border border-hairline rounded-xl divide-y divide-hairline text-xs">
                <div className="grid grid-cols-3 px-4 py-2 text-ink-subtle bg-surface">
                  <span>Best Ball</span>
                  <span className="text-right">{teamNames.A}</span>
                  <span className="text-right">{teamNames.B}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Front / Back</span>
                  <span className="text-right">
                    {bestBall.frontA || '—'} / {bestBall.backA || '—'}
                  </span>
                  <span className="text-right">
                    {bestBall.frontB || '—'} / {bestBall.backB || '—'}
                  </span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Holes Won</span>
                  <span className="text-right">{bestBall.winsA}</span>
                  <span className="text-right">{bestBall.winsB}</span>
                </div>
                <div className="grid grid-cols-3 px-4 py-2.5 font-mono tabular-nums">
                  <span className="font-sans text-ink-muted">Halved</span>
                  <span className="col-span-2 text-right">{bestBall.ties}</span>
                </div>
              </div>
            </>
          )}

          {/* Stroke Play Recap */}
          {gameMode === 'stroke' && (
            <div className="bg-surface border border-hairline rounded-2xl p-5 text-center space-y-2">
              <Trophy className="w-5 h-5 text-club-brass mx-auto" />
              <p className="text-xs font-medium text-club-green">
                Stroke Play · {strokeScoring === 'net' ? 'Net' : 'Gross'}
              </p>
              {strokeWinner ? (
                <>
                  <p className="font-display text-2xl font-semibold text-ink">
                    {strokeWinner.name}
                  </p>
                  <p className="font-mono tabular-nums text-3xl font-semibold text-club-green">
                    {strokeScoring === 'net' ? strokeWinner.totalNet : strokeWinner.totalGross}{' '}
                    <span className="text-base font-medium text-ink-muted">
                      (
                      {formatRelToPar(
                        strokeScoring === 'net' ? strokeWinner.relNet : strokeWinner.relGross,
                        strokeWinner.holesPlayed
                      )}
                      )
                    </span>
                  </p>
                </>
              ) : (
                <p className="text-sm text-ink-subtle">No holes scored yet</p>
              )}
            </div>
          )}

          {/* Player Scores / Leaderboard */}
          <div className="border border-hairline rounded-xl divide-y divide-hairline text-xs">
            {(gameMode === 'stroke' ? rankedPlayers : strokeTotals).map((st, idx) => (
              <div key={st.playerId} className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="font-medium text-ink">
                  {gameMode === 'stroke' && st.holesPlayed > 0 && (
                    <span className="font-mono text-ink-subtle mr-2">{idx + 1}.</span>
                  )}
                  {st.name}
                  {gameMode !== 'stroke' && (
                    <span className="text-ink-subtle font-normal"> · Team {st.team}</span>
                  )}
                </span>
                <span className="font-mono tabular-nums text-ink-muted">
                  Gross {st.holesPlayed > 0 ? st.totalGross : '—'} ·{' '}
                  <strong className="text-club-green">
                    Net {st.holesPlayed > 0 ? st.totalNet : '—'}
                  </strong>{' '}
                  (
                  {formatRelToPar(
                    gameMode === 'stroke' && strokeScoring === 'gross' ? st.relGross : st.relNet,
                    st.holesPlayed
                  )}
                  )
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-4 border-t border-hairline bg-surface flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-hairline bg-canvas text-sm font-medium text-ink cursor-pointer"
          >
            {isAlreadyCompleted ? 'Close' : 'Back'}
          </button>
          {!isAlreadyCompleted && (
            <button
              type="button"
              onClick={onSaveComplete}
              className="min-h-[44px] px-5 rounded-xl bg-club-green text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Save Round
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
