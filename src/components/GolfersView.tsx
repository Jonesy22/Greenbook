import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PlayerProfile } from '../types/golf';
import { formatHandicapIndex, parseHandicapIndex } from '../utils/handicap';
import { generateId } from '../utils/storage';

interface GolfersViewProps {
  players: PlayerProfile[];
  onSavePlayer: (player: PlayerProfile) => void;
  onDeletePlayer: (playerId: string) => void;
}

export function GolfersView({
  players,
  onSavePlayer,
  onDeletePlayer,
}: GolfersViewProps) {
  const [name, setName] = useState('');
  const [handicapInput, setHandicapInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const parsed = parseHandicapIndex(handicapInput || '0');
    if (!trimmed) {
      setError('Enter a name.');
      return;
    }
    if (parsed === null) {
      setError('Enter a valid index (e.g. 8.4 or +1.2).');
      return;
    }
    setError(null);
    onSavePlayer({
      id: generateId('p'),
      name: trimmed,
      ghinIndex: parsed,
    });
    setName('');
    setHandicapInput('');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          Golfers
        </h1>
        <span className="text-xs font-mono tabular-nums text-ink-subtle">
          {players.length} saved
        </span>
      </div>

      {/* Quick Add Golfer Form */}
      <form
        onSubmit={handleAdd}
        className="bg-canvas border border-hairline rounded-2xl p-4 space-y-3"
      >
        <div className="grid grid-cols-12 gap-2.5">
          <input
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="col-span-7 sm:col-span-6 min-h-[46px] px-3.5 rounded-xl border border-hairline bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-club-green"
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Handicap (e.g. 8.4)"
            value={handicapInput}
            onChange={(e) => setHandicapInput(e.target.value)}
            className="col-span-5 sm:col-span-3 min-h-[46px] px-3 rounded-xl border border-hairline bg-surface text-sm font-mono tabular-nums text-ink placeholder:text-ink-subtle focus:outline-none focus:border-club-green"
          />
          <button
            type="submit"
            className="col-span-12 sm:col-span-3 min-h-[46px] px-4 rounded-xl bg-club-green text-white text-sm font-semibold hover:bg-club-green-dark transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </form>

      {/* Clean Golfer List */}
      {players.length === 0 ? (
        <div className="bg-canvas border border-hairline rounded-2xl px-5 py-10 text-center">
          <p className="text-sm text-ink-subtle">No golfers added yet.</p>
        </div>
      ) : (
        <div className="bg-canvas border border-hairline rounded-2xl divide-y divide-hairline overflow-hidden">
          {players.map((p) => (
            <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-sm sm:text-base font-medium text-ink truncate flex-1 min-w-0">
                {p.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <label className="sr-only" htmlFor={`hcp-${p.id}`}>
                  Handicap for {p.name}
                </label>
                <input
                  id={`hcp-${p.id}`}
                  type="text"
                  inputMode="decimal"
                  defaultValue={formatHandicapIndex(p.ghinIndex)}
                  key={`${p.id}-${p.ghinIndex}`}
                  onBlur={(e) => {
                    const parsed = parseHandicapIndex(e.target.value);
                    if (parsed !== null && parsed !== p.ghinIndex) {
                      onSavePlayer({ ...p, ghinIndex: parsed });
                    } else {
                      e.target.value = formatHandicapIndex(p.ghinIndex);
                    }
                  }}
                  className="w-18 min-h-[40px] px-2 rounded-lg border border-hairline bg-surface text-sm font-mono tabular-nums text-center text-ink focus:outline-none focus:border-club-green"
                  title="Edit handicap index"
                />
                <button
                  type="button"
                  onClick={() => onDeletePlayer(p.id)}
                  className="w-10 h-10 rounded-lg hover:bg-danger-light text-ink-subtle hover:text-danger flex items-center justify-center transition cursor-pointer"
                  aria-label={`Remove ${p.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
