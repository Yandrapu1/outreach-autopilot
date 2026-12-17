'use client';

import { CheckCircle2, ExternalLink, MapPin, Send } from 'lucide-react';
import type { Lead } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/validation';
import { StatusChip } from './StatusChip';
import { formatRelativeTime } from './types';

interface LeadRowProps {
  lead: Lead;
  selected: boolean;
  busyKey: string | null;
  onSelect: (lead: Lead) => void;
  onQuickApprove: (lead: Lead) => void;
  onRequestSend: (lead: Lead) => void;
}

export function LeadRow({
  lead,
  selected,
  busyKey,
  onSelect,
  onQuickApprove,
  onRequestSend,
}: LeadRowProps) {
  const initial = (lead.company.trim()[0] || '?').toUpperCase();
  const relTime = formatRelativeTime(lead.sent_at || lead.updated_at || lead.created_at);
  const safeJobUrl = sanitizeHttpUrl(lead.job_url);

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      onClick={() => onSelect(lead)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(lead);
        }
      }}
      className={`group flex min-h-[68px] cursor-pointer items-center justify-between gap-3 rounded-card border px-4 py-3 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        selected
          ? 'border-accent bg-accent-tint/45'
          : 'border-line bg-surface hover:border-ink-muted/35'
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-[14px] font-semibold ${
            selected ? 'bg-accent text-accent-fg' : 'bg-accent-tint text-accent'
          }`}
        >
          {initial}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[14px] font-semibold text-ink">
              {lead.company}
            </span>
            <StatusChip status={lead.status} />
            {lead.match_score > 0 && (
              <span className="rounded-full border border-line bg-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-accent">
                {lead.match_score}% match
              </span>
            )}
            {lead.location && (
              <span className="inline-flex items-center gap-1 text-[12px] text-ink-muted">
                <MapPin className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{lead.location}</span>
              </span>
            )}
          </div>

          <p className="mt-0.5 truncate text-[13px] text-ink-secondary">
            {lead.role_title}
          </p>

          <p className="mt-0.5 truncate font-mono text-[12px] text-ink-muted">
            {lead.email || 'No recipient email'}
          </p>
        </div>
      </div>

      <div
        className="flex shrink-0 items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mr-1 hidden font-mono text-[12px] text-ink-muted sm:inline">
          {relTime}
        </span>

        {lead.status === 'draft' && lead.email && (
          <button
            type="button"
            onClick={() => onQuickApprove(lead)}
            disabled={busyKey === `approve-${lead.id}`}
            aria-label={`Approve ${lead.company}`}
            title="Approve for cron queue"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 text-[12px] font-medium text-ink transition duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
            <span className="hidden md:inline">Approve</span>
          </button>
        )}

        {(lead.status === 'draft' || lead.status === 'approved' || lead.status === 'failed') &&
          lead.email && (
            <button
              type="button"
              onClick={() => onRequestSend(lead)}
              disabled={busyKey === `send-${lead.id}`}
              aria-label={`Send email to ${lead.company}`}
              title="Send now"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control bg-accent px-2.5 text-[12px] font-medium text-accent-fg transition duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden md:inline">Send</span>
            </button>
          )}

        {safeJobUrl && (
          <a
            href={safeJobUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open job posting for ${lead.company}`}
            title="Open job posting"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-line bg-surface text-ink-secondary transition duration-150 hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
          </a>
        )}
      </div>
    </div>
  );
}
