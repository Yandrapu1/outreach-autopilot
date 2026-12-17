'use client';

import type { Lead } from '@/lib/db';
import { STATUS_CONFIG } from './types';

interface StatusChipProps {
  status: Lead['status'];
}

export function StatusChip({ status }: StatusChipProps) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.draft;
  return (
    <span
      style={{ backgroundColor: cfg.bgVar, color: cfg.fgVar }}
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium leading-4"
    >
      <span
        style={{ backgroundColor: cfg.dotVar }}
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        aria-hidden="true"
      />
      {cfg.label}
    </span>
  );
}
