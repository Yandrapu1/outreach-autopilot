'use client';

import { useState } from 'react';
import { Send, Upload, X } from 'lucide-react';
import type { Lead } from '@/lib/db';
import { Button } from './Button';
import { INPUT_CLASSES, LABEL_CLASSES } from './types';

export interface NewLeadInput {
  company: string;
  contact_name: string;
  email: string;
  role_title: string;
  location: string;
  job_url: string;
  custom_hook: string;
  auto_approve: boolean;
}

const INITIAL_FORM: NewLeadInput = {
  company: '',
  contact_name: '',
  email: '',
  role_title: 'Full Stack Engineer (Next.js / Node.js)',
  location: 'Hyderabad',
  job_url: '',
  custom_hook: '',
  auto_approve: false,
};

interface AddLeadModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onCreate: (input: NewLeadInput) => Promise<boolean>;
}

export function AddLeadModal({ open, busy, onClose, onCreate }: AddLeadModalProps) {
  const [form, setForm] = useState<NewLeadInput>(INITIAL_FORM);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await onCreate(form);
    if (ok) {
      setForm(INITIAL_FORM);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="add-lead-title" className="text-[16px] font-semibold text-ink">
            Add startup lead
          </h2>
          <Button
            variant="ghost"
            iconOnly
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASSES}>Company *</label>
              <input
                required
                autoFocus
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Razonica"
                className={INPUT_CLASSES}
              />
            </div>
            <div>
              <label className={LABEL_CLASSES}>Location</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Hyderabad"
                className={INPUT_CLASSES}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL_CLASSES}>Contact name</label>
              <input
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                placeholder="Optional"
                className={INPUT_CLASSES}
              />
            </div>
            <div>
              <label className={LABEL_CLASSES}>Recipient email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="hiring@startup.com"
                className={`${INPUT_CLASSES} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASSES}>Role *</label>
            <input
              required
              value={form.role_title}
              onChange={(e) => setForm({ ...form, role_title: e.target.value })}
              className={INPUT_CLASSES}
            />
          </div>

          <div>
            <label className={LABEL_CLASSES}>Job URL</label>
            <input
              type="url"
              value={form.job_url}
              onChange={(e) => setForm({ ...form, job_url: e.target.value })}
              placeholder="https://wellfound.com/..."
              className={INPUT_CLASSES}
            />
          </div>

          <div>
            <label className={LABEL_CLASSES}>Personalized hook</label>
            <input
              value={form.custom_hook}
              onChange={(e) => setForm({ ...form, custom_hook: e.target.value })}
              placeholder="1 specific line about their product or team"
              className={INPUT_CLASSES}
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[13px] text-ink-secondary">
            <input
              type="checkbox"
              checked={form.auto_approve}
              onChange={(e) => setForm({ ...form, auto_approve: e.target.checked })}
              className="h-4 w-4 rounded border-line accent-[var(--accent)]"
            />
            <span>Approve immediately for automated sending</span>
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save & generate draft'}
          </Button>
        </div>
      </form>
    </div>
  );
}

interface ConfirmSendModalProps {
  lead: Lead | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (lead: Lead) => void;
}

export function ConfirmSendModal({
  lead,
  busy,
  onCancel,
  onConfirm,
}: ConfirmSendModalProps) {
  if (!lead) return null;

  const isFollowup = lead.status === 'sent';
  const subject = isFollowup
    ? lead.subject?.startsWith('Re:')
      ? lead.subject
      : `Re: ${lead.subject || `${lead.role_title} at ${lead.company}`}`
    : lead.subject || `${lead.role_title} at ${lead.company}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-send-title"
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-card border border-line bg-surface p-5 shadow-xl"
      >
        <h2 id="confirm-send-title" className="text-[16px] font-semibold text-ink">
          {isFollowup ? 'Send threaded follow-up?' : 'Send outreach email?'}
        </h2>
        <p className="mt-1 text-[13px] text-ink-secondary">
          This will immediately send a plain-text email via Gmail SMTP to{' '}
          <span className="font-mono text-ink">{lead.email}</span>.
        </p>

        <div className="mt-3 rounded-control border border-line bg-subtle/70 p-3">
          <p className="text-[12px] font-medium text-ink-muted">Subject</p>
          <p className="mt-0.5 text-[13px] font-medium text-ink">{subject}</p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => onConfirm(lead)} disabled={busy}>
            <Send className="h-4 w-4" strokeWidth={1.75} />
            <span>{busy ? 'Sending...' : 'Confirm send'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface BulkImportLine {
  company: string;
  email?: string;
  role_title?: string;
  location?: string;
  custom_hook?: string;
}

interface BulkImportModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onImport: (items: BulkImportLine[], autoApprove: boolean) => Promise<boolean>;
}

function parseBulkLines(raw: string): BulkImportLine[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const sep = line.includes('\t') ? '\t' : ',';
      const parts = line.split(sep).map((p) => p.trim());
      return {
        company: parts[0] || '',
        email: parts[1] || undefined,
        role_title: parts[2] || undefined,
        location: parts[3] || undefined,
        custom_hook: parts.slice(4).join(', ') || undefined,
      };
    })
    .filter((item) => item.company.length > 0 && item.company.toLowerCase() !== 'company');
}

export function BulkImportModal({
  open,
  busy,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);

  if (!open) return null;

  const parsed = parseBulkLines(rawText);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.length === 0) return;
    const ok = await onImport(parsed, autoApprove);
    if (ok) {
      setRawText('');
      setAutoApprove(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-import-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-card border border-line bg-surface p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 id="bulk-import-title" className="text-[16px] font-semibold text-ink">
              Bulk import startups
            </h2>
            <p className="text-[12px] text-ink-muted">
              One per line (comma or tab separated): Company, Email, Role, Location, Hook
            </p>
          </div>
          <Button variant="ghost" iconOnly onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </div>

        <textarea
          rows={7}
          autoFocus
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={
            'Razonica, careers@razonica.com, Full Stack Developer, Hyderabad, Saw your Next.js + Postgres stack\nBotFriday AI, jobs@botfriday.ai, Full Stack Software Developer, Hyderabad'
          }
          className="w-full rounded-control border border-line bg-subtle/50 p-3 font-mono text-[12px] leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[12px] text-ink-secondary">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="h-4 w-4 rounded border-line accent-[var(--accent)]"
            />
            <span>Auto-approve rows that have an email</span>
          </label>
          <span className="font-mono text-[12px] text-ink-muted tabular-nums">
            {parsed.length} valid row{parsed.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={busy || parsed.length === 0}
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            <span>{busy ? 'Importing...' : `Import ${parsed.length || ''}`}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
