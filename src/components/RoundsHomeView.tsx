import { ChevronRight, Play, Plus, Trash2 } from 'lucide-react';
import { BestBallSummary, HighLowSummary, RoundState, StrokePlayerTotals } from '../types/golf';
import {
  calculateBestBall,
  calculateHighLow,
  calculateStrokeTotals,
  formatRelToPar,
  getGameModeLabel,
  getRoundGameMode,
} from '../utils/games';

interface RoundsHomeViewProps {
  activeRound: RoundState | null;
  activeHighLow: HighLowSummary | null;
  activeBestBall: BestBallSummary | null;
  activeStrokeTotals: StrokePlayerTotals[];
  history: RoundState[];
  onStartNewRound: () => void;
  onResumeRound: () => void;
  onDiscardActiveRound: () => void;
  onViewHistoryRound: (round: RoundState) => void;
  onDeleteHistoryRound: (roundId: string) => void;
}

function getRoundDisplay(
  round: RoundState,
  hl: HighLowSummary,
  bb: BestBallSummary,
  st: StrokePlayerTotals[]
) {
  const mode = getRoundGameMode(round);
  const modeLabel = getGameModeLabel(mode);

  if (mode === 'best_ball') {
    const bbFormat = round.config.bestBallRules?.format ?? 'total';
    const rightMain =
      bbFormat === 'match'
        ? `${bb.winsA} – ${bb.winsB}`
        : bb.holesScored > 0
          ? `${bb.totalA} – ${bb.totalB}`
          : '—';
    return { mode, modeLabel, rightMain, rightSub: bb.statusText };
  }

  if (mode === 'stroke') {
    const scoring = round.config.strokeRules?.scoring ?? 'net';
    const scored = st.filter((p) => p.holesPlayed > 0);
    if (scored.length === 0) {
      return { mode, modeLabel, rightMain: '—', rightSub: scoring === 'net' ? 'Net' : 'Gross' };
    }
    const leader = [...scored].sort((a, b) =>
      scoring === 'net' ? a.relNet - b.relNet : a.relGross - b.relGross
    )[0];
    const score = scoring === 'net' ? leader.totalNet : leader.totalGross;
    const rel = scoring === 'net' ? leader.relNet : leader.relGross;
    return {
      mode,
      modeLabel,
      rightMain: `${score} (${formatRelToPar(rel, leader.holesPlayed)})`,
      rightSub: leader.name.split(' ')[0],
    };
  }

  const winner =
    hl.netDiffA === 0
      ? 'Tied'
      : hl.netDiffA > 0
        ? round.config.teamNames.A
        : round.config.teamNames.B;
  return {
    mode,
    modeLabel,
    rightMain: `${hl.totalA} – ${hl.totalB}`,
    rightSub: winner,
  };
}

export function RoundsHomeView({
  activeRound,
  activeHighLow,
  activeBestBall,
  activeStrokeTotals,
  history,
  onStartNewRound,
  onResumeRound,
  onDiscardActiveRound,
  onViewHistoryRound,
  onDeleteHistoryRound,
}: RoundsHomeViewProps) {
  const activeDisplay =
    activeRound && activeHighLow && activeBestBall
      ? getRoundDisplay(activeRound, activeHighLow, activeBestBall, activeStrokeTotals)
      : null;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Primary Action */}
      <section className="space-y-3">
        {activeRound && activeDisplay ? (
          <div className="bg-canvas border border-hairline rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-club-green">
                  In Progress · {activeDisplay.modeLabel} · Hole {activeRound.currentHole}
                </p>
                <h1 className="font-display text-2xl font-semibold text-ink truncate mt-0.5">
                  {activeRound.config.courseSnapshot.name}
                </h1>
              </div>
              <button
                type="button"
                onClick={onDiscardActiveRound}
                className="text-xs text-ink-subtle hover:text-danger transition py-1 cursor-pointer shrink-0"
              >
                Discard
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-3 border-y border-hairline font-mono tabular-nums text-sm">
              {activeDisplay.mode === 'stroke' ? (
                <span className="font-sans text-ink truncate">
                  <span className="text-ink-subtle">Leader: </span>
                  <span className="font-semibold text-club-green">{activeDisplay.rightSub}</span>
                </span>
              ) : (
                <span className="font-sans text-ink truncate">
                  <span className="font-semibold text-club-green">
                    {activeRound.config.players
                      .filter((p) => p.team === 'A')
                      .map((p) => p.name.split(' ')[0])
                      .join(', ')}
                  </span>
                  <span className="mx-1.5 text-ink-subtle font-normal">vs</span>
                  <span className="font-semibold text-club-brass-dark">
                    {activeRound.config.players
                      .filter((p) => p.team === 'B')
                      .map((p) => p.name.split(' ')[0])
                      .join(', ')}
                  </span>
                </span>
              )}
              <span className="font-semibold text-ink shrink-0">{activeDisplay.rightMain}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onResumeRound}
                className="min-h-[48px] px-5 rounded-xl bg-club-green text-white text-sm font-semibold hover:bg-club-green-dark active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Round
              </button>
              <button
                type="button"
                onClick={onStartNewRound}
                className="min-h-[48px] px-5 rounded-xl bg-surface border border-hairline text-ink text-sm font-medium hover:bg-surface-muted transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Round
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Rounds</h1>
            <button
              type="button"
              onClick={onStartNewRound}
              className="w-full min-h-[52px] px-6 rounded-2xl bg-club-green text-white text-base font-semibold hover:bg-club-green-dark active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              Start New Round
            </button>
          </div>
        )}
      </section>

      {/* Past Rounds */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-ink-muted">Past Rounds</h2>
          {history.length > 0 && (
            <span className="text-xs font-mono tabular-nums text-ink-subtle">
              {history.length}
            </span>
          )}
        </div>

        {history.length === 0 ? (
          <div className="bg-canvas border border-hairline rounded-2xl px-5 py-10 text-center">
            <p className="text-sm text-ink-subtle">No finished rounds yet.</p>
          </div>
        ) : (
          <div className="bg-canvas border border-hairline rounded-2xl divide-y divide-hairline overflow-hidden">
            {history.map((r) => {
              const mode = getRoundGameMode(r);
              const hl = calculateHighLow(r);
              const bb = calculateBestBall(r);
              const st = mode === 'stroke' ? calculateStrokeTotals(r) : [];
              const display = getRoundDisplay(r, hl, bb, st);
              const dateLabel = new Date(r.completedAt ?? r.startedAt).toLocaleDateString(
                undefined,
                {
                  month: 'short',
                  day: 'numeric',
                }
              );
              const teamANames = r.config.players
                .filter((p) => p.team === 'A')
                .map((p) => p.name.split(' ')[0])
                .join(', ');
              const teamBNames = r.config.players
                .filter((p) => p.team === 'B')
                .map((p) => p.name.split(' ')[0])
                .join(', ');

              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 px-4 py-3.5 hover:bg-surface/60 transition"
                >
                  <button
                    type="button"
                    onClick={() => onViewHistoryRound(r)}
                    className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">
                        {r.config.courseSnapshot.name}
                      </p>
                      <p className="text-xs text-ink-subtle mt-0.5 truncate">
                        {dateLabel} · {display.modeLabel}
                      </p>
                      {mode === 'stroke' ? (
                        <p className="text-xs text-ink-muted mt-0.5 truncate">
                          {r.config.players.map((p) => p.name.split(' ')[0]).join(', ')}
                        </p>
                      ) : (
                        <p className="text-xs mt-0.5 truncate">
                          <span className="font-medium text-club-green">{teamANames}</span>
                          <span className="mx-1.5 text-ink-subtle">vs</span>
                          <span className="font-medium text-club-brass-dark">{teamBNames}</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        <p className="font-mono tabular-nums text-sm font-semibold text-ink">
                          {display.rightMain}
                        </p>
                        <p className="text-[11px] text-ink-subtle">{display.rightSub}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-ink-subtle" />
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryRound(r.id)}
                    className="w-9 h-9 rounded-lg hover:bg-danger-light text-ink-subtle hover:text-danger flex items-center justify-center transition shrink-0 cursor-pointer"
                    aria-label="Delete round"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
