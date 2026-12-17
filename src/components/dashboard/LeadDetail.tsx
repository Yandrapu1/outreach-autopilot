'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Lead } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/validation';
import { Button } from './Button';
import { StatusChip } from './StatusChip';
import { INPUT_CLASSES, LABEL_CLASSES } from './types';

export interface LeadDraftPayload {
  contact_name: string;
  email: string;
  role_title: string;
  location: string;
  custom_hook: string;
  subject: string;
  body: string;
  status: Lead['status'];
}

interface LeadDetailProps {
  lead: Lead | null;
  loading: boolean;
  busyKey: string | null;
  onSave: (leadId: number, payload: LeadDraftPayload, regenerate?: boolean) => Promise<void>;
  onApprove: (lead: Lead) => Promise<void>;
  onRequestSend: (lead: Lead) => void;
  onDelete: (leadId: number) => Promise<void>;
  onToast?: (kind: 'success' | 'error', text: string) => void;
  onCloseMobile?: () => void;
}

function getCounts(text: string) {
  const trimmed = text.trim();
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    chars: text.length,
  };
}

export function LeadDetail({
  lead,
  loading,
  busyKey,
  onSave,
  onApprove,
  onRequestSend,
  onDelete,
  onToast,
  onCloseMobile,
}: LeadDetailProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReferral, setShowReferral] = useState(false);
  const [draft, setDraft] = useState<LeadDraftPayload>({
    contact_name: '',
    email: '',
    role_title: '',
    location: '',
    custom_hook: '',
    subject: '',
    body: '',
    status: 'draft',
  });

  useEffect(() => {
    if (!lead) return;
    setConfirmDelete(false);
    setShowReferral(false);
    // Open editor immediately if draft has missing email or hasn't been sent yet
    setEditing(lead.status === 'draft' || !lead.email);
    setDraft({
      contact_name: lead.contact_name || '',
      email: lead.email || '',
      role_title: lead.role_title,
      location: lead.location || '',
      custom_hook: lead.custom_hook || '',
      subject: lead.subject || '',
      body: lead.body || '',
      status: lead.status,
    });
  }, [lead]);

  const isDirty = useMemo(() => {
    if (!lead) return false;
    return (
      draft.contact_name !== (lead.contact_name || '') ||
      draft.email !== (lead.email || '') ||
      draft.role_title !== lead.role_title ||
      draft.location !== (lead.location || '') ||
      draft.custom_hook !== (lead.custom_hook || '') ||
      draft.subject !== (lead.subject || '') ||
      draft.body !== (lead.body || '') ||
      draft.status !== lead.status
    );
  }, [draft, lead]);

  const counts = useMemo(() => getCounts(draft.body), [draft.body]);

  if (loading && !lead) {
    return (
      <div className="rounded-card border border-line bg-surface p-4" aria-busy="true">
        <div className="h-5 w-36 animate-pulse rounded bg-subtle" />
        <div className="mt-3 h-4 w-48 animate-pulse rounded bg-subtle" />
        <div className="mt-4 h-28 w-full animate-pulse rounded-control bg-subtle" />
        <div className="mt-4 flex gap-2">
          <div className="h-11 flex-1 animate-pulse rounded-control bg-subtle" />
          <div className="h-11 flex-1 animate-pulse rounded-control bg-subtle" />
        </div>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-control bg-subtle text-ink-muted">
          <Mail className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <p className="text-[14px] font-medium text-ink">No lead selected</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          Select a lead row or use j/k + Enter to inspect and send its outreach draft.
        </p>
      </div>
    );
  }

  const isSending = busyKey === `send-${lead.id}`;
  const isSaving = busyKey === `save-${lead.id}`;
  const isRegenerating = busyKey === `regen-${lead.id}`;
  const isApproving = busyKey === `approve-${lead.id}`;
  const isDeleting = busyKey === `delete-${lead.id}`;
  const safeJobUrl = sanitizeHttpUrl(lead.job_url);
  const matchedSkills = lead.matched_skills
    ? lead.matched_skills.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const referralSkillLine =
    matchedSkills.length > 0
      ? matchedSkills.slice(0, 3).join(', ')
      : 'React/Next.js, Node.js, and PostgreSQL';

  const referralDm = `Hi! I noticed ${lead.company} is hiring for ${lead.role_title}. I have 1+ yr shipping production ${referralSkillLine} systems (RBAC portals, Stripe/Razorpay webhooks, and Linux VPS ops)—portfolio: https://yandrapu-pradeep.vercel.app. Would you be open to referring me?`;

  const primaryActionLabel =
    lead.status === 'sent'
      ? 'Send follow-up'
      : lead.status === 'failed'
        ? 'Retry send'
        : 'Send email';

  return (
    <div className="rounded-card border border-line bg-surface p-4 transition duration-150">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[16px] font-semibold text-ink">{lead.company}</h2>
            <StatusChip status={lead.status} />
            {lead.match_score > 0 && (
              <span className="rounded-full border border-line bg-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-accent">
                {lead.match_score}% match
              </span>
            )}
            {isDirty && (
              <span className="rounded-full bg-[var(--st-approved-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--st-approved-fg)]">
                Unsaved
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-[12px] text-ink-muted">
            #{lead.id} · {lead.source || 'Manual'}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            iconOnly
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              void onDelete(lead.id);
            }}
            disabled={isDeleting}
            aria-label={confirmDelete ? `Confirm delete ${lead.company}` : `Delete ${lead.company}`}
            title={confirmDelete ? 'Click again to confirm delete' : 'Delete lead'}
            className={confirmDelete ? 'text-[var(--st-failed-fg)] bg-[var(--st-failed-bg)]' : ''}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </Button>
          {onCloseMobile && (
            <Button
              variant="ghost"
              iconOnly
              onClick={onCloseMobile}
              aria-label="Close detail panel"
              className="lg:hidden"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          )}
        </div>
      </div>

      {/* Failed banner with Retry */}
      {lead.status === 'failed' && lead.last_error && (
        <div className="mt-3 rounded-control border border-[var(--st-failed-fg)]/20 bg-[var(--st-failed-bg)] p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--st-failed-fg)]"
                strokeWidth={1.75}
              />
              <div>
                <p className="text-[12px] font-semibold text-[var(--st-failed-fg)]">
                  Delivery failed
                </p>
                <p className="mt-0.5 font-mono text-[12px] text-[var(--st-failed-fg)]/90">
                  {lead.last_error}
                </p>
              </div>
            </div>
            {lead.email && (
              <Button
                variant="destructive"
                onClick={() => onRequestSend(lead)}
                disabled={isSending}
                className="shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Retry</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Recipient & Direct ATS Link */}
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            Recipient
          </p>
          <p className="mt-0.5 truncate font-mono text-[13px] text-ink">
            {draft.email || 'No recipient email set'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowReferral((prev) => !prev)}
            aria-expanded={showReferral}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-line bg-subtle/70 px-2.5 text-[12px] font-medium text-ink transition duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <MessageSquare className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
            <span>Referral DM</span>
          </button>
          {safeJobUrl && (
            <a
              href={safeJobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-control border border-line bg-subtle/70 px-2.5 text-[12px] font-medium text-ink transition duration-150 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>Open ATS</span>
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
            </a>
          )}
        </div>
      </div>

      {showReferral && (
        <div className="mt-3 rounded-control border border-accent/25 bg-accent-tint/45 p-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
              LinkedIn Referral DM ({referralDm.length} chars)
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(referralDm);
                onToast?.('success', 'Referral DM copied.');
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-accent hover:bg-accent-tint"
            >
              <Copy className="h-3 w-3" strokeWidth={1.75} />
              <span>Copy DM</span>
            </button>
          </div>
          <p className="font-mono text-[12px] leading-relaxed text-ink-secondary">
            {referralDm}
          </p>
        </div>
      )}

      {matchedSkills.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {matchedSkills.map((skill) => (
            <span
              key={skill}
              className="rounded-md border border-line bg-subtle/60 px-2 py-0.5 font-mono text-[11px] text-ink-secondary"
            >
              {skill}
            </span>
          ))}
        </div>
      )}

      {/* Preview vs Editable Mode */}
      {!editing ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-control border border-line bg-subtle/80 p-3">
            <p className="text-[12px] font-medium text-ink">
              {draft.subject || 'No subject'}
            </p>
            <p className="mt-2 max-h-44 overflow-y-auto whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-ink-secondary">
              {draft.body || 'Email draft preview appears here.'}
            </p>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-2 font-mono text-[11px] text-ink-muted">
              <span>{counts.words} words</span>
              <span>{counts.chars} chars</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)} className="flex-1">
              <Edit3 className="h-4 w-4" strokeWidth={1.75} />
              <span>Edit draft</span>
            </Button>

            {lead.email && (
              <Button
                variant="primary"
                onClick={() => onRequestSend(lead)}
                disabled={isSending}
                className="flex-1"
              >
                <Send className="h-4 w-4" strokeWidth={1.75} />
                <span>{isSending ? 'Sending...' : primaryActionLabel}</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={LABEL_CLASSES}>Contact</label>
              <input
                value={draft.contact_name}
                onChange={(e) => setDraft((p) => ({ ...p, contact_name: e.target.value }))}
                placeholder="Founder / CTO"
                className={INPUT_CLASSES}
              />
            </div>
            <div>
              <label className={LABEL_CLASSES}>Recipient email</label>
              <input
                type="email"
                value={draft.email}
                onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))}
                placeholder="hiring@startup.com"
                className={`${INPUT_CLASSES} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={LABEL_CLASSES}>Role</label>
              <input
                value={draft.role_title}
                onChange={(e) => setDraft((p) => ({ ...p, role_title: e.target.value }))}
                className={INPUT_CLASSES}
              />
            </div>
            <div>
              <label className={LABEL_CLASSES}>Status</label>
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, status: e.target.value as Lead['status'] }))
                }
                className={INPUT_CLASSES}
              >
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="sent">Sent</option>
                <option value="followup_sent">Follow-up</option>
                <option value="replied">Replied</option>
                <option value="interviewing">Interview</option>
                <option value="skipped">Skipped</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASSES}>Personalized hook</label>
            <input
              value={draft.custom_hook}
              onChange={(e) => setDraft((p) => ({ ...p, custom_hook: e.target.value }))}
              placeholder="1 line specific to their product"
              className={INPUT_CLASSES}
            />
          </div>

          <div>
            <label className={LABEL_CLASSES}>Subject</label>
            <input
              value={draft.subject}
              onChange={(e) => setDraft((p) => ({ ...p, subject: e.target.value }))}
              className={INPUT_CLASSES}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12px] font-medium text-ink-secondary">Body</label>
              <span className="font-mono text-[12px] text-ink-muted tabular-nums">
                {counts.words}w · {counts.chars}c
              </span>
            </div>
            <textarea
              rows={8}
              value={draft.body}
              onChange={(e) => setDraft((p) => ({ ...p, body: e.target.value }))}
              className="w-full rounded-control border border-line bg-subtle/50 p-3 font-mono text-[12px] leading-relaxed text-ink transition duration-150 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              variant="secondary"
              onClick={() => void onSave(lead.id, draft, false)}
              disabled={!isDirty || isSaving}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </Button>

            <Button
              variant="secondary"
              onClick={() => void onSave(lead.id, draft, true)}
              disabled={isRegenerating}
            >
              <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <span>{isRegenerating ? 'Drafting...' : 'Regenerate'}</span>
            </Button>

            {lead.status === 'draft' && draft.email && (
              <Button
                variant="secondary"
                onClick={() => void onApprove(lead)}
                disabled={isApproving}
              >
                <CheckCircle2 className="h-4 w-4 text-accent" strokeWidth={1.75} />
                <span>Approve</span>
              </Button>
            )}

            {draft.email && (
              <Button
                variant="primary"
                onClick={() => onRequestSend(lead)}
                disabled={isSending || isDirty}
                title={isDirty ? 'Save changes before sending' : primaryActionLabel}
                className="ml-auto"
              >
                <Send className="h-4 w-4" strokeWidth={1.75} />
                <span>{isSending ? 'Sending...' : primaryActionLabel}</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
