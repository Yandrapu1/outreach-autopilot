'use client';

interface StatCardProps {
  label: string;
  value: number;
  emphasized?: boolean;
  valueColor?: string;
  delta?: string | null;
}

export function StatCard({
  label,
  value,
  emphasized = false,
  valueColor,
  delta,
}: StatCardProps) {
  return (
    <div
      className={`rounded-card border p-4 transition duration-150 ${
        emphasized
          ? 'border-accent bg-accent text-accent-fg'
          : 'border-line bg-surface text-ink'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={`text-[12px] font-medium ${
            emphasized ? 'text-white/80' : 'text-ink-muted'
          }`}
        >
          {label}
        </p>
        {delta && (
          <span
            className={`font-mono text-[12px] font-medium ${
              emphasized ? 'text-white/90' : 'text-ink-secondary'
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      <p
        style={!emphasized && valueColor ? { color: valueColor } : undefined}
        className="mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums"
      >
        {value}
      </p>
    </div>
  );
}
