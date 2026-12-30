interface StrokeDotsProps {
  strokes: number;
  variant?: 'default' | 'compact' | 'light';
}

export function StrokeDots({ strokes, variant = 'default' }: StrokeDotsProps) {
  if (strokes === 0) return null;

  const isGivingBack = strokes < 0;
  const count = Math.min(Math.abs(strokes), 3);

  const dotColor =
    variant === 'light'
      ? isGivingBack
        ? 'border border-white/80 bg-transparent'
        : 'bg-white'
      : isGivingBack
        ? 'border border-danger bg-transparent'
        : 'bg-club-green';

  const sizeClass = variant === 'compact' ? 'h-1.5 w-1.5' : 'h-2 w-2';

  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      aria-label={
        isGivingBack
          ? `Gives back ${Math.abs(strokes)} stroke${Math.abs(strokes) > 1 ? 's' : ''}`
          : `Receives ${strokes} stroke${strokes > 1 ? 's' : ''}`
      }
      title={
        isGivingBack
          ? `Plus handicap: +${Math.abs(strokes)} added to hole score`
          : `Receives ${strokes} handicap stroke${strokes > 1 ? 's' : ''}`
      }
    >
      {Array.from({ length: count }).map((_, idx) => (
        <span key={idx} className={`${sizeClass} rounded-full ${dotColor}`} />
      ))}
      {Math.abs(strokes) > 3 && (
        <span className="text-[10px] font-mono tabular-nums text-ink-muted ml-0.5">
          {strokes > 0 ? `+${strokes}` : strokes}
        </span>
      )}
    </span>
  );
}
