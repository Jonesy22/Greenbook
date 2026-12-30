import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Flag, Users, WifiOff } from 'lucide-react';
import {
  AppTab,
  Course,
  PersistedAppData,
  PlayerProfile,
  RoundConfig,
  RoundState,
  TeamId,
} from './types/golf';
import {
  calculateBestBall,
  calculateHighLow,
  calculateStrokeTotals,
  getRoundHandicapMap,
} from './utils/games';
import {
  generateId,
  loadAppData,
  saveAppData,
} from './utils/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RoundsHomeView } from './components/RoundsHomeView';
import { GolfersView } from './components/GolfersView';
import { LiveRoundView } from './components/LiveRoundView';
import { ScorecardView } from './components/ScorecardView';
import { RoundSetupModal } from './components/RoundSetupModal';
import { RoundSummaryModal } from './components/RoundSummaryModal';

export default function App() {
  const [data, setData] = useState<PersistedAppData>(() => loadAppData());
  const [tab, setTab] = useState<AppTab>('rounds');
  const [inLiveRound, setInLiveRound] = useState(false);

  const [setupModal, setSetupModal] = useState<{
    open: boolean;
    mode: 'new' | 'edit';
  }>({ open: false, mode: 'new' });

  const [summaryRound, setSummaryRound] = useState<{
    round: RoundState;
    isHistory: boolean;
  } | null>(null);

  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const activeHandicaps = useMemo(
    () => (data.activeRound ? getRoundHandicapMap(data.activeRound) : {}),
    [data.activeRound]
  );
  const activeHighLow = useMemo(
    () => (data.activeRound ? calculateHighLow(data.activeRound, activeHandicaps) : null),
    [data.activeRound, activeHandicaps]
  );
  const activeBestBall = useMemo(
    () => (data.activeRound ? calculateBestBall(data.activeRound, activeHandicaps) : null),
    [data.activeRound, activeHandicaps]
  );
  const activeStrokeTotals = useMemo(
    () => (data.activeRound ? calculateStrokeTotals(data.activeRound, activeHandicaps) : []),
    [data.activeRound, activeHandicaps]
  );

  const summaryMetrics = useMemo(() => {
    if (!summaryRound) return null;
    const hcp = getRoundHandicapMap(summaryRound.round);
    const hl = calculateHighLow(summaryRound.round, hcp);
    const bb = calculateBestBall(summaryRound.round, hcp);
    const st = calculateStrokeTotals(summaryRound.round, hcp);
    return { hl, bb, st };
  }, [summaryRound]);

  const handleConfirmSetup = (config: RoundConfig, newProfiles: PlayerProfile[]) => {
    if (setupModal.mode === 'new') {
      const nextRound: RoundState = {
        id: generateId('round'),
        status: 'active',
        startedAt: new Date().toISOString(),
        currentHole: 1,
        config,
        scores: {},
        kpWinners: {},
      };
      setData((prev) => ({
        ...prev,
        players: newProfiles.length > 0 ? [...prev.players, ...newProfiles] : prev.players,
        activeRound: nextRound,
      }));
      setSetupModal({ open: false, mode: 'new' });
      setTab('rounds');
      setInLiveRound(true);
      showToast('Round started');
      return;
    }

    setData((prev) =>
      prev.activeRound
        ? { ...prev, activeRound: { ...prev.activeRound, config } }
        : prev
    );
    setSetupModal({ open: false, mode: 'new' });
    showToast('Settings saved');
  };

  const handleSelectHole = (holeNumber: number) => {
    const clamped = Math.max(1, Math.min(18, holeNumber));
    setData((prev) =>
      prev.activeRound
        ? { ...prev, activeRound: { ...prev.activeRound, currentHole: clamped } }
        : prev
    );
    setTab('rounds');
    setInLiveRound(true);
  };

  const handleChangeScore = (
    playerId: string,
    holeNumber: number,
    score: number | undefined
  ) => {
    setData((prev) => {
      if (!prev.activeRound) return prev;
      const existing = { ...(prev.activeRound.scores[playerId] ?? {}) };
      if (score === undefined) delete existing[holeNumber];
      else existing[holeNumber] = score;
      return {
        ...prev,
        activeRound: {
          ...prev.activeRound,
          scores: { ...prev.activeRound.scores, [playerId]: existing },
        },
      };
    });
  };

  const handleSetKpWinner = (holeNumber: number, team: TeamId | null) => {
    setData((prev) => {
      if (!prev.activeRound) return prev;
      return {
        ...prev,
        activeRound: {
          ...prev.activeRound,
          kpWinners: { ...prev.activeRound.kpWinners, [holeNumber]: team },
        },
      };
    });
  };

  const handleSaveCompleteRound = () => {
    if (!data.activeRound) return;
    const completed: RoundState = {
      ...data.activeRound,
      status: 'completed',
      completedAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      activeRound: null,
      history: [completed, ...prev.history],
    }));
    setSummaryRound(null);
    setInLiveRound(false);
    setTab('rounds');
    showToast('Round saved');
  };

  const handleDiscardActiveRound = () => {
    setData((prev) => ({ ...prev, activeRound: null }));
    setConfirmDiscardOpen(false);
    setInLiveRound(false);
    showToast('Round discarded');
  };

  const handleSaveCourse = (course: Course) => {
    setData((prev) => {
      const exists = prev.courses.some((c) => c.id === course.id);
      return {
        ...prev,
        courses: exists
          ? prev.courses.map((c) => (c.id === course.id ? course : c))
          : [course, ...prev.courses],
      };
    });
    showToast(`Added ${course.name}`);
  };

  const handleSavePlayer = (player: PlayerProfile) => {
    setData((prev) => {
      const exists = prev.players.some((p) => p.id === player.id);
      return {
        ...prev,
        players: exists
          ? prev.players.map((p) => (p.id === player.id ? player : p))
          : [...prev.players, player],
      };
    });
    showToast(`Saved ${player.name}`);
  };

  const handleDeletePlayer = (playerId: string) => {
    setData((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== playerId),
    }));
  };

  const handleDeleteHistoryRound = (roundId: string) => {
    setData((prev) => ({
      ...prev,
      history: prev.history.filter((r) => r.id !== roundId),
    }));
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Flag }> = [
    { id: 'rounds', label: 'Rounds', icon: Flag },
    { id: 'card', label: 'Card', icon: ClipboardList },
    { id: 'golfers', label: 'Golfers', icon: Users },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-surface text-ink">
      {/* Minimal Header (48px mobile / 56px desktop) */}
      <header className="sticky top-0 z-30 h-12 md:h-14 bg-canvas/95 backdrop-blur-md border-b border-hairline">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setTab('rounds');
              setInLiveRound(false);
            }}
            className="font-display text-lg font-semibold tracking-tight text-club-green whitespace-nowrap shrink-0 cursor-pointer"
          >
            Greenbook
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted">
            {navItems.map((item) => {
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id === 'rounds') setInLiveRound(false);
                  }}
                  className={`py-1 border-b-2 transition whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-ink border-club-green'
                      : 'border-transparent hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {inLiveRound && data.activeRound ? (
              <button
                type="button"
                onClick={() => setInLiveRound(false)}
                className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-ink-muted hover:text-ink cursor-pointer whitespace-nowrap"
              >
                All Rounds
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSetupModal({ open: true, mode: 'new' })}
                className="min-h-[36px] px-3.5 rounded-lg bg-club-green text-white text-xs font-semibold hover:bg-club-green-dark transition whitespace-nowrap cursor-pointer"
              >
                New Round
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Quiet Offline Banner */}
      {!isOnline && (
        <div className="bg-club-brass-light border-b border-club-brass/20 px-4 py-1.5 text-center text-xs text-club-brass-dark flex items-center justify-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5" />
          Offline — scores save locally on this device.
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-12">
        {tab === 'rounds' && inLiveRound && data.activeRound && activeHighLow && activeBestBall && (
          <LiveRoundView
            round={data.activeRound}
            handicaps={activeHandicaps}
            highLow={activeHighLow}
            bestBall={activeBestBall}
            strokeTotals={activeStrokeTotals}
            onSelectHole={handleSelectHole}
            onChangeScore={handleChangeScore}
            onSetKpWinner={handleSetKpWinner}
            onOpenSettings={() => setSetupModal({ open: true, mode: 'edit' })}
            onFinishRound={() =>
              setSummaryRound({ round: data.activeRound!, isHistory: false })
            }
          />
        )}

        {tab === 'rounds' && !(inLiveRound && data.activeRound) && (
          <RoundsHomeView
            activeRound={data.activeRound}
            activeHighLow={activeHighLow}
            activeBestBall={activeBestBall}
            activeStrokeTotals={activeStrokeTotals}
            history={data.history}
            onStartNewRound={() => setSetupModal({ open: true, mode: 'new' })}
            onResumeRound={() => setInLiveRound(true)}
            onDiscardActiveRound={() => setConfirmDiscardOpen(true)}
            onViewHistoryRound={(round) => setSummaryRound({ round, isHistory: true })}
            onDeleteHistoryRound={handleDeleteHistoryRound}
          />
        )}

        {tab === 'card' && (
          <ScorecardView
            round={data.activeRound}
            handicaps={activeHandicaps}
            highLow={activeHighLow}
            bestBall={activeBestBall}
            strokeTotals={activeStrokeTotals}
            onJumpToHole={handleSelectHole}
            onStartNewRound={() => setSetupModal({ open: true, mode: 'new' })}
            onFinishRound={() => {
              if (data.activeRound) {
                setSummaryRound({ round: data.activeRound, isHistory: false });
              }
            }}
          />
        )}

        {tab === 'golfers' && (
          <GolfersView
            players={data.players}
            onSavePlayer={handleSavePlayer}
            onDeletePlayer={handleDeletePlayer}
          />
        )}
      </main>

      {/* Clean 3-Tab Mobile Bottom Bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-canvas/95 backdrop-blur-md border-t border-hairline pb-safe"
      >
        <div className="grid grid-cols-3 h-[58px] items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  if (item.id === 'rounds' && tab === 'rounds') {
                    setInLiveRound(false);
                  }
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  isActive ? 'text-club-green' : 'text-ink-subtle'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[11px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Setup Modal */}
      {setupModal.open && (
        <RoundSetupModal
          mode={setupModal.mode}
          courses={data.courses}
          savedPlayers={data.players}
          initialConfig={setupModal.mode === 'edit' ? data.activeRound?.config : undefined}
          onCancel={() => setSetupModal({ open: false, mode: 'new' })}
          onConfirm={handleConfirmSetup}
          onSaveCourse={handleSaveCourse}
        />
      )}

      {/* Round Summary Modal */}
      {summaryRound && summaryMetrics && (
        <RoundSummaryModal
          round={summaryRound.round}
          highLow={summaryMetrics.hl}
          bestBall={summaryMetrics.bb}
          strokeTotals={summaryMetrics.st}
          isAlreadyCompleted={summaryRound.isHistory}
          onClose={() => setSummaryRound(null)}
          onSaveComplete={handleSaveCompleteRound}
        />
      )}

      {/* Discard Dialog */}
      {confirmDiscardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-xs bg-canvas border border-hairline rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Discard round?</h2>
            <p className="text-sm text-ink-muted">
              Current hole scores will be cleared.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-hairline text-sm font-medium text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDiscardActiveRound}
                className="min-h-[42px] px-4 rounded-xl bg-danger text-white text-sm font-semibold cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-xs font-medium px-4 py-2 rounded-xl shadow-lg pointer-events-none whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
