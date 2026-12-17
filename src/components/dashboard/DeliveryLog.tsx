'use client';

import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Send, XCircle } from 'lucide-react';
import { formatRelativeTime, type LogItem } from './types';

interface DeliveryLogProps {
  logs: LogItem[];
  limit?: number;
  title?: string;
}

function getEventIcon(eventType: string) {
  if (eventType === 'failed') {
    return {
      Icon: XCircle,
      bg: 'var(--st-failed-bg)',
      fg: 'var(--st-failed-fg)',
    };
  }
  if (eventType === 'followup_sent') {
    return {
      Icon: Send,
      bg: 'var(--st-followup-bg)',
      fg: 'var(--st-followup-fg)',
    };
  }
  if (eventType === 'initial_sent') {
    return {
      Icon: CheckCircle2,
      bg: 'var(--st-replied-bg)',
      fg: 'var(--st-replied-fg)',
    };
  }
  return {
    Icon: Clock,
    bg: 'var(--st-draft-bg)',
    fg: 'var(--st-draft-fg)',
  };
}

export function DeliveryLog({
  logs,
  limit = 6,
  title = 'Delivery log',
}: DeliveryLogProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const visibleLogs = logs.slice(0, limit);

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <h3 className="text-[12px] font-semibold uppercase tracking-wider text-ink-muted">
        {title}
      </h3>

      {visibleLogs.length === 0 ? (
        <p className="mt-3 text-[13px] text-ink-muted">No outbound activity logged yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {visibleLogs.map((log) => {
            const { Icon, bg, fg } = getEventIcon(log.event_type);
            const isExpanded = expandedId === log.id;
            const hasDetails = Boolean(log.details || log.subject || log.recipient);

            return (
              <li key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => hasDetails && setExpandedId(isExpanded ? null : log.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-control text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{ backgroundColor: bg, color: fg }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <span className="text-[13px] font-medium text-ink">
                        {log.company || `#${log.lead_id}`}
                      </span>{' '}
                      <span className="font-mono text-[12px] text-ink-muted">
                        {log.event_type}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[12px] text-ink-muted">
                    <span>{formatRelativeTime(log.created_at)}</span>
                    {hasDetails &&
                      (isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                      ))}
                  </div>
                </button>

                {isExpanded && hasDetails && (
                  <div className="mt-1.5 ml-9 rounded-control border border-line bg-subtle/70 p-2.5 font-mono text-[12px] text-ink-secondary">
                    {log.recipient && <p className="truncate">To: {log.recipient}</p>}
                    {log.subject && <p className="mt-0.5 truncate">Subject: {log.subject}</p>}
                    {log.details && (
                      <p className="mt-1 break-words text-ink-muted">{log.details}</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
