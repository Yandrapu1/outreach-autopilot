import type { Lead } from '@/lib/db';

export type NavSection = 'leads' | 'activity' | 'templates' | 'settings';

export type FilterTab =
  | 'all'
  | 'draft'
  | 'approved'
  | 'sent'
  | 'followup_sent'
  | 'replied'
  | 'failed';

export interface Stats {
  total: number;
  draft: number;
  approved: number;
  sent: number;
  replied: number;
  sent_today: number;
}

export interface LogItem {
  id: number;
  lead_id: number;
  company: string | null;
  event_type: string;
  recipient: string | null;
  subject: string | null;
  details: string | null;
  created_at: string;
}

export interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export const STATUS_CONFIG: Record<
  Lead['status'],
  { label: string; bgVar: string; fgVar: string; dotVar: string }
> = {
  draft: {
    label: 'Draft',
    bgVar: 'var(--st-draft-bg)',
    fgVar: 'var(--st-draft-fg)',
    dotVar: 'var(--st-draft-dot)',
  },
  approved: {
    label: 'Approved',
    bgVar: 'var(--st-approved-bg)',
    fgVar: 'var(--st-approved-fg)',
    dotVar: 'var(--st-approved-dot)',
  },
  sent: {
    label: 'Sent',
    bgVar: 'var(--st-sent-bg)',
    fgVar: 'var(--st-sent-fg)',
    dotVar: 'var(--st-sent-dot)',
  },
  followup_sent: {
    label: 'Follow-up',
    bgVar: 'var(--st-followup-bg)',
    fgVar: 'var(--st-followup-fg)',
    dotVar: 'var(--st-followup-dot)',
  },
  replied: {
    label: 'Replied',
    bgVar: 'var(--st-replied-bg)',
    fgVar: 'var(--st-replied-fg)',
    dotVar: 'var(--st-replied-dot)',
  },
  interviewing: {
    label: 'Interview',
    bgVar: 'var(--st-replied-bg)',
    fgVar: 'var(--st-replied-fg)',
    dotVar: 'var(--st-replied-dot)',
  },
  skipped: {
    label: 'Skipped',
    bgVar: 'var(--st-draft-bg)',
    fgVar: 'var(--st-draft-fg)',
    dotVar: 'var(--st-draft-dot)',
  },
  failed: {
    label: 'Failed',
    bgVar: 'var(--st-failed-bg)',
    fgVar: 'var(--st-failed-fg)',
    dotVar: 'var(--st-failed-dot)',
  },
};

export function formatRelativeTime(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const INPUT_CLASSES =
  'min-h-[44px] w-full rounded-control border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-ink-muted transition duration-150 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40';

export const LABEL_CLASSES = 'mb-1.5 block text-[12px] font-medium text-ink-secondary';
