import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Search, X } from 'lucide-react';
import {
  AllocationMode,
  BestBallRules,
  BirdieMode,
  Course,
  GameMode,
  HighLowRules,
  HoleDefinition,
  PlayerProfile,
  RoundConfig,
  RoundPlayer,
  SourceCitation,
  StrokePlayRules,
  TeamId,
  TeeBox,
} from '../types/golf';
import {
  calculateRoundHandicaps,
  formatCourseHandicap,
  formatHandicapIndex,
  parseHandicapIndex,
} from '../utils/handicap';
import { getGameModeLabel } from '../utils/games';
import { generateId } from '../utils/storage';

interface RoundSetupModalProps {
  mode: 'new' | 'edit';
  courses: Course[];
  savedPlayers: PlayerProfile[];
  initialConfig?: RoundConfig;
  onCancel: () => void;
  onConfirm: (config: RoundConfig, newProfiles: PlayerProfile[]) => void;
  onSaveCourse: (course: Course) => void;
}

export function RoundSetupModal({
  mode,
  courses,
  savedPlayers,
  initialConfig,
  onCancel,
  onConfirm,
  onSaveCourse,
}: RoundSetupModalProps) {
  const defaultCourse = initialConfig?.courseSnapshot ?? courses[0];
  const [courseId, setCourseId] = useState(defaultCourse?.id ?? '');
  const [showCourseSearch, setShowCourseSearch] = useState(false);
  const [courseQuery, setCourseQuery] = useState('');
  const [searchingCourse, setSearchingCourse] = useState(false);
  const [loadingCourseId, setLoadingCourseId] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; name: string; cityState: string; par: number; holes: number; type?: string }>
  >([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [courseError, setCourseError] = useState<string | null>(null);

  const [gameMode, setGameMode] = useState<GameMode>(initialConfig?.gameMode ?? 'high_low');
  const [showGameSettings, setShowGameSettings] = useState(false);

  const selectedCourse =
    mode === 'edit' && initialConfig
      ? initialConfig.courseSnapshot
      : courses.find((c) => c.id === courseId) ?? defaultCourse;

  const defaultTeeName =
    selectedCourse?.tees[1]?.name ?? selectedCourse?.tees[0]?.name ?? 'White';

  const [players, setPlayers] = useState<RoundPlayer[]>(() => {
    if (initialConfig) return initialConfig.players;
    const seeded: RoundPlayer[] = [];
    for (let i = 0; i < 4; i++) {
      const sp = savedPlayers[i];
      const preferred =
        sp?.preferredTeeName &&
        selectedCourse?.tees.some(
          (t) => t.name.toLowerCase() === sp.preferredTeeName!.toLowerCase()
        )
          ? sp.preferredTeeName
          : defaultTeeName;
      seeded.push({
        id: sp ? sp.id : generateId('rp'),
        profileId: sp?.id,
        name: sp?.name ?? '',
        ghinIndex: sp?.ghinIndex ?? 12.0,
        teeName: preferred,
        team: i < 2 ? 'A' : 'B',
      });
    }
    return seeded;
  });

  const [ghinDrafts, setGhinDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of players) map[p.id] = formatHandicapIndex(p.ghinIndex);
    return map;
  });

  const teamNames = initialConfig?.teamNames ?? { A: 'Team A', B: 'Team B' };
  const [allocationMode, setAllocationMode] = useState<AllocationMode>(
    initialConfig?.allocationMode ?? 'off_low'
  );
  const [highLowRules, setHighLowRules] = useState<HighLowRules>(() => ({
    highLowPoints: initialConfig?.highLowRules?.highLowPoints ?? 2,
    birdiePoints: initialConfig?.highLowRules?.birdiePoints ?? 1,
    birdieMode: initialConfig?.highLowRules?.birdieMode ?? 'net',
    eagleBonus: initialConfig?.highLowRules?.eagleBonus ?? true,
    kpPoints: initialConfig?.highLowRules?.kpPoints ?? 1,
  }));
  const [strokeRules, setStrokeRules] = useState<StrokePlayRules>(
    initialConfig?.strokeRules ?? { scoring: 'net' }
  );
  const [bestBallRules, setBestBallRules] = useState<BestBallRules>(
    initialConfig?.bestBallRules ?? { scoring: 'net', format: 'total' }
  );

  const [newPlayerSlots, setNewPlayerSlots] = useState<Record<number, boolean>>({});

  const previewHandicaps = useMemo(() => {
    if (!selectedCourse) return {};
    return calculateRoundHandicaps(selectedCourse, players, 100, allocationMode);
  }, [selectedCourse, players, allocationMode]);

  const updatePlayer = (idx: number, patch: Partial<RoundPlayer>) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handleSelectExisting = (idx: number, value: string) => {
    if (value === '__new__') {
      const id = generateId('rp');
      updatePlayer(idx, {
        id,
        profileId: undefined,
        name: '',
        ghinIndex: 0,
      });
      setGhinDrafts((prev) => ({ ...prev, [id]: '' }));
      setNewPlayerSlots((prev) => ({ ...prev, [idx]: true }));
      return;
    }

    const found = savedPlayers.find((sp) => sp.id === value);
    if (!found) return;
    setNewPlayerSlots((prev) => ({ ...prev, [idx]: false }));
    const validTee =
      found.preferredTeeName &&
      selectedCourse?.tees.some(
        (t) => t.name.toLowerCase() === found.preferredTeeName!.toLowerCase()
      )
        ? found.preferredTeeName
        : players[idx].teeName;
    updatePlayer(idx, {
      profileId: found.id,
      name: found.name,
      ghinIndex: found.ghinIndex,
      teeName: validTee,
    });
    setGhinDrafts((prev) => ({
      ...prev,
      [players[idx].id]: formatHandicapIndex(found.ghinIndex),
    }));
  };

  const handleGhinChange = (playerId: string, idx: number, value: string) => {
    setGhinDrafts((prev) => ({ ...prev, [playerId]: value }));
    const parsed = parseHandicapIndex(value);
    if (parsed !== null) {
      updatePlayer(idx, { ghinIndex: parsed });
    }
  };

  const handleCourseChange = (newId: string) => {
    setCourseId(newId);
    const nextCourse = courses.find((c) => c.id === newId);
    if (!nextCourse) return;
    const fallbackTee = nextCourse.tees[1]?.name ?? nextCourse.tees[0]?.name ?? 'White';
    setPlayers((prev) =>
      prev.map((p) => {
        const hasTee = nextCourse.tees.some((t) => t.name === p.teeName);
        return hasTee ? p : { ...p, teeName: fallbackTee };
      })
    );
  };

  const handleLookupCourse = async () => {
    const trimmed = courseQuery.trim();
    if (trimmed.length < 2) return;
    setSearchingCourse(true);
    setHasSearched(true);
    setCourseError(null);

    try {
      const res = await fetch(`/api/courses/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) {
        setSearchResults([]);
        setCourseError(data?.error || 'Could not search courses right now.');
        return;
      }
      setSearchResults(Array.isArray(data.courses) ? data.courses : []);
    } catch {
      setSearchResults([]);
      setCourseError('Unable to reach course database.');
    } finally {
      setSearchingCourse(false);
    }
  };

  const handlePickSearchResult = async (resultId: string) => {
    setLoadingCourseId(resultId);
    setCourseError(null);

    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(resultId)}`);
      const data = await res.json();
      if (!res.ok || !data?.course) {
        setCourseError(data?.error || 'Could not load that course scorecard.');
        return;
      }
      const c = data.course as {
        externalId?: string;
        name: string;
        cityState: string;
        description?: string;
        verificationNote?: string;
        tees: TeeBox[];
        holes: HoleDefinition[];
        sources?: SourceCitation[];
      };
      const stableId = c.externalId ? `og-${c.externalId}` : generateId('course');
      const newCourse: Course = {
        id: stableId,
        name: c.name,
        cityState: c.cityState,
        description: c.description,
        verificationNote: c.verificationNote,
        tees: c.tees,
        holes: c.holes,
        sources: c.sources,
        updatedAt: new Date().toISOString(),
      };
      onSaveCourse(newCourse);
      setCourseId(newCourse.id);
      const preferredMale = newCourse.tees.find(
        (t) => t.gender === 'M' && /white|sand|middle/i.test(t.name)
      );
      const fallbackTee =
        preferredMale?.name ?? newCourse.tees[1]?.name ?? newCourse.tees[0]?.name ?? 'White';
      setPlayers((prev) => prev.map((p) => ({ ...p, teeName: fallbackTee })));
      setCourseQuery('');
      setSearchResults([]);
      setHasSearched(false);
      setShowCourseSearch(false);
    } catch {
      setCourseError('Unable to load course details. Check connection.');
    } finally {
      setLoadingCourseId(null);
    }
  };

  const toggleTeam = (idx: number) => {
    const next: TeamId = players[idx].team === 'A' ? 'B' : 'A';
    updatePlayer(idx, { team: next });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;

    const newProfiles: PlayerProfile[] = [];
    const normalizedPlayers = players.map((p, i) => {
      const typedName = p.name.trim();
      const finalName = typedName || `Player ${i + 1}`;
      if (mode === 'new' && !p.profileId && typedName) {
        const existingMatch =
          savedPlayers.find((sp) => sp.name.toLowerCase() === typedName.toLowerCase()) ??
          newProfiles.find((np) => np.name.toLowerCase() === typedName.toLowerCase());
        if (existingMatch) {
          return { ...p, name: existingMatch.name, profileId: existingMatch.id };
        }
        const prof: PlayerProfile = {
          id: generateId('p'),
          name: typedName,
          ghinIndex: p.ghinIndex,
          preferredTeeName: p.teeName,
        };
        newProfiles.push(prof);
        return { ...p, name: typedName, profileId: prof.id };
      }
      return { ...p, name: finalName };
    });

    onConfirm(
      {
        courseId: selectedCourse.id,
        courseSnapshot: selectedCourse,
        players: normalizedPlayers,
        allocationMode,
        gameMode,
        teamNames: {
          A: teamNames.A.trim() || 'Team A',
          B: teamNames.B.trim() || 'Team B',
        },
        highLowRules,
        strokeRules,
        bestBallRules,
      },
      newProfiles
    );
  };

  const isTeamGame = gameMode === 'high_low' || gameMode === 'best_ball';
  const teamACount = players.filter((p) => p.team === 'A').length;
  const teamBCount = players.filter((p) => p.team === 'B').length;
  const cannotSubmit = !selectedCourse || (isTeamGame && (teamACount === 0 || teamBCount === 0));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg bg-canvas rounded-t-3xl sm:rounded-2xl border border-hairline max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="w-10 h-1 bg-hairline rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">
            {mode === 'new' ? 'New Round' : 'Round Settings'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-lg hover:bg-surface-muted flex items-center justify-center text-ink-muted cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {/* Course */}
          {mode === 'new' && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="course-select" className="text-xs font-semibold text-ink-muted">
                  Course
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setShowCourseSearch((v) => !v);
                    setCourseError(null);
                    setSearchResults([]);
                    setHasSearched(false);
                  }}
                  className="text-xs font-semibold text-club-green hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Search className="w-3 h-3" />
                  {showCourseSearch ? 'Cancel search' : 'Search database'}
                </button>
              </div>

              {showCourseSearch ? (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={courseQuery}
                      onChange={(e) => setCourseQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleLookupCourse();
                        }
                      }}
                      placeholder="Search course name (e.g. Chambers Bay)"
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-club-green"
                      autoFocus
                    />
                    <button
                      type="button"
                      disabled={searchingCourse || courseQuery.trim().length < 2}
                      onClick={handleLookupCourse}
                      className="min-h-[44px] px-4 rounded-xl bg-club-green text-white text-xs font-semibold disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                    >
                      {searchingCourse ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search'}
                    </button>
                  </div>

                  {courseError && <p className="text-xs text-danger">{courseError}</p>}

                  {hasSearched && !searchingCourse && !courseError && searchResults.length === 0 && (
                    <p className="text-xs text-ink-subtle px-1">
                      No courses found. Try just the club name without city/state.
                    </p>
                  )}

                  {searchResults.length > 0 && (
                    <div className="border border-hairline rounded-xl divide-y divide-hairline max-h-56 overflow-y-auto bg-canvas">
                      {searchResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={loadingCourseId !== null}
                          onClick={() => handlePickSearchResult(item.id)}
                          className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-surface transition cursor-pointer disabled:opacity-50"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-ink truncate">{item.name}</p>
                            <p className="text-xs text-ink-subtle truncate">
                              {[item.cityState, `Par ${item.par}`, `${item.holes} holes`]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                          {loadingCourseId === item.id ? (
                            <Loader2 className="w-4 h-4 text-club-green animate-spin shrink-0" />
                          ) : (
                            <span className="text-xs font-semibold text-club-green shrink-0">
                              Select
                            </span>
                          )}
                        </button>
                      ))}
                      <p className="px-3.5 py-1.5 text-[10px] text-ink-subtle bg-surface/60">
                        Course data via OpenGolfAPI
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <select
                    id="course-select"
                    value={courseId}
                    onChange={(e) => handleCourseChange(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-hairline bg-surface text-sm text-ink focus:outline-none focus:border-club-green"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Par {c.tees[0]?.par ?? 72})
                      </option>
                    ))}
                  </select>
                  {selectedCourse?.verificationNote && (
                    <p className="text-[11px] text-club-brass-dark">
                      {selectedCourse.verificationNote}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Golfers Picker */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Golfers</span>
              {isTeamGame && (
                <span className="text-[11px] text-ink-subtle">Tap team to switch</span>
              )}
            </div>

            <div className="space-y-2">
              {players.map((p, idx) => {
                const hc = previewHandicaps[p.id];
                const isNewSlot = mode === 'new' && Boolean(newPlayerSlots[idx] || !p.profileId);

                return (
                  <div
                    key={p.id}
                    className="border border-hairline rounded-xl p-3 bg-surface/40 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      {isTeamGame && (
                        <button
                          type="button"
                          onClick={() => toggleTeam(idx)}
                          className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition ${
                            p.team === 'A'
                              ? 'bg-club-green-light text-club-green'
                              : 'bg-club-brass-light text-club-brass-dark'
                          }`}
                        >
                          {p.team === 'A' ? teamNames.A : teamNames.B}
                        </button>
                      )}

                      {mode === 'new' ? (
                        <select
                          aria-label={`Golfer ${idx + 1}`}
                          value={isNewSlot ? '__new__' : (p.profileId ?? '__new__')}
                          onChange={(e) => handleSelectExisting(idx, e.target.value)}
                          className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg border border-hairline bg-canvas text-sm font-medium text-ink focus:outline-none focus:border-club-green"
                        >
                          {savedPlayers.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name} ({formatHandicapIndex(sp.ghinIndex)})
                            </option>
                          ))}
                          <option value="__new__">+ Create new golfer</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          placeholder={`Golfer ${idx + 1}`}
                          className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-club-green"
                        />
                      )}
                    </div>

                    {isNewSlot && (
                      <div className="grid grid-cols-[1fr_92px] gap-2">
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                          placeholder="Golfer name"
                          autoFocus={Boolean(newPlayerSlots[idx])}
                          className="min-w-0 min-h-[38px] px-2.5 rounded-lg border border-hairline bg-canvas text-sm text-ink focus:outline-none focus:border-club-green"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Handicap for new golfer ${idx + 1}`}
                          placeholder="Index"
                          value={ghinDrafts[p.id] ?? ''}
                          onChange={(e) => handleGhinChange(p.id, idx, e.target.value)}
                          className="min-h-[38px] px-2 rounded-lg border border-hairline bg-canvas font-mono tabular-nums text-sm text-center text-ink focus:outline-none focus:border-club-green"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        {!isNewSlot && (
                          <input
                            type="text"
                            inputMode="decimal"
                            aria-label={`Handicap for golfer ${idx + 1}`}
                            value={ghinDrafts[p.id] ?? formatHandicapIndex(p.ghinIndex)}
                            onChange={(e) => handleGhinChange(p.id, idx, e.target.value)}
                            className="w-16 min-h-[34px] px-2 rounded-lg border border-hairline bg-canvas font-mono tabular-nums text-center text-ink focus:outline-none focus:border-club-green"
                          />
                        )}
                        <select
                          aria-label={`Tee for golfer ${idx + 1}`}
                          value={p.teeName}
                          onChange={(e) => updatePlayer(idx, { teeName: e.target.value })}
                          className="min-h-[34px] px-2 rounded-lg border border-hairline bg-canvas text-xs text-ink-muted focus:outline-none focus:border-club-green"
                        >
                          {selectedCourse?.tees.map((t) => (
                            <option key={t.name} value={t.name}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <span className="font-mono tabular-nums text-ink-muted shrink-0">
                        CH {formatCourseHandicap(hc?.courseHandicap ?? 0)} ·{' '}
                        <strong className="text-club-green">
                          {formatCourseHandicap(hc?.strokesReceived ?? 0)} str
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Strokes: Off the Low or Full Handicap */}
          <section className="space-y-2">
            <span className="text-xs font-semibold text-ink-muted block">Strokes</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-xl">
              <button
                type="button"
                onClick={() => setAllocationMode('off_low')}
                className={`min-h-[42px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                  allocationMode === 'off_low'
                    ? 'bg-canvas text-club-green shadow-sm'
                    : 'text-ink-muted'
                }`}
              >
                Off the Low
              </button>
              <button
                type="button"
                onClick={() => setAllocationMode('individual')}
                className={`min-h-[42px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                  allocationMode === 'individual'
                    ? 'bg-canvas text-club-green shadow-sm'
                    : 'text-ink-muted'
                }`}
              >
                Full Handicap
              </button>
            </div>
          </section>

          {/* Game Mode Selection + Expandable Settings for the Selected Game */}
          <section className="border-t border-hairline pt-4 space-y-3">
            <span className="text-xs font-semibold text-ink-muted block">Game Mode</span>

            <div className="grid grid-cols-3 gap-1 p-1 bg-surface-muted rounded-xl">
              {(['high_low', 'best_ball', 'stroke'] as GameMode[]).map((gm) => (
                <button
                  key={gm}
                  type="button"
                  onClick={() => setGameMode(gm)}
                  className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                    gameMode === gm
                      ? 'bg-canvas text-club-green shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {getGameModeLabel(gm)}
                </button>
              ))}
            </div>

            <div className="border border-hairline rounded-xl overflow-hidden bg-surface/40">
              <button
                type="button"
                onClick={() => setShowGameSettings((v) => !v)}
                className="w-full min-h-[44px] px-4 flex items-center justify-between text-sm font-semibold text-ink hover:bg-surface-muted/60 transition cursor-pointer"
              >
                <span>{getGameModeLabel(gameMode)}</span>
                {showGameSettings ? (
                  <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
                )}
              </button>

              {showGameSettings && gameMode === 'high_low' && (
                <div className="px-4 pb-4 pt-3 border-t border-hairline space-y-4 bg-canvas">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-ink-subtle mb-1">Low/High</label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={highLowRules.highLowPoints}
                        onChange={(e) =>
                          setHighLowRules((p) => ({
                            ...p,
                            highLowPoints: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-hairline bg-surface text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-subtle mb-1">Birdie</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={highLowRules.birdiePoints}
                        onChange={(e) =>
                          setHighLowRules((p) => ({
                            ...p,
                            birdiePoints: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-hairline bg-surface text-xs font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-subtle mb-1">Par 3 KP</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={highLowRules.kpPoints}
                        onChange={(e) =>
                          setHighLowRules((p) => ({
                            ...p,
                            kpPoints: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-hairline bg-surface text-xs font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="inline-flex gap-1 p-0.5 bg-surface-muted rounded-lg">
                      {(['net', 'gross'] as BirdieMode[]).map((bm) => (
                        <button
                          key={bm}
                          type="button"
                          onClick={() => setHighLowRules((p) => ({ ...p, birdieMode: bm }))}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                            highLowRules.birdieMode === bm
                              ? 'bg-canvas text-club-green shadow-sm'
                              : 'text-ink-muted'
                          }`}
                        >
                          {bm} birdie
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setHighLowRules((p) => ({ ...p, eagleBonus: !p.eagleBonus }))
                      }
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        highLowRules.eagleBonus
                          ? 'bg-club-green-light text-club-green border-club-green/30'
                          : 'bg-surface text-ink-muted border-hairline'
                      }`}
                    >
                      Eagle 2×: {highLowRules.eagleBonus ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>
              )}

              {showGameSettings && gameMode === 'best_ball' && (
                <div className="px-4 pb-4 pt-3 border-t border-hairline space-y-3 bg-canvas">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex gap-1 p-0.5 bg-surface-muted rounded-lg">
                      {(['net', 'gross'] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setBestBallRules((p) => ({ ...p, scoring: sc }))}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                            bestBallRules.scoring === sc
                              ? 'bg-canvas text-club-green shadow-sm'
                              : 'text-ink-muted'
                          }`}
                        >
                          {sc}
                        </button>
                      ))}
                    </div>
                    <div className="inline-flex gap-1 p-0.5 bg-surface-muted rounded-lg">
                      {([
                        { id: 'total', label: 'Total Score' },
                        { id: 'match', label: 'Match Play' },
                      ] as const).map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setBestBallRules((p) => ({ ...p, format: fmt.id }))}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                            bestBallRules.format === fmt.id
                              ? 'bg-canvas text-club-green shadow-sm'
                              : 'text-ink-muted'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {showGameSettings && gameMode === 'stroke' && (
                <div className="px-4 pb-4 pt-3 border-t border-hairline flex items-center justify-between bg-canvas">
                  <span className="text-xs text-ink-muted">Score counted</span>
                  <div className="inline-flex gap-1 p-0.5 bg-surface-muted rounded-lg">
                    {(['net', 'gross'] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setStrokeRules({ scoring: sc })}
                        className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                          strokeRules.scoring === sc
                            ? 'bg-canvas text-club-green shadow-sm'
                            : 'text-ink-muted'
                        }`}
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-hairline bg-surface flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[46px] px-4 rounded-xl border border-hairline bg-canvas text-sm font-medium text-ink hover:bg-surface-muted transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={cannotSubmit}
            className="min-h-[46px] px-6 rounded-xl bg-club-green text-white text-sm font-semibold hover:bg-club-green-dark disabled:opacity-50 transition cursor-pointer"
          >
            {mode === 'new' ? 'Start Round' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
