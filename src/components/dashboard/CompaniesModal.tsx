'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Trash2, X } from 'lucide-react';
import type { AtsType } from '@/lib/ats-companies';
import { Button } from './Button';
import { formatRelativeTime, INPUT_CLASSES, LABEL_CLASSES } from './types';

interface CompanyItem {
  id: number;
  name: string;
  ats_type: AtsType;
  ats_token: string;
  enabled: boolean;
  last_polled_at: string | null;
}

interface CompaniesModalProps {
  open: boolean;
  onClose: () => void;
  onToast: (kind: 'success' | 'error', text: string) => void;
}

export function CompaniesModal({ open, onClose, onToast }: CompaniesModalProps) {
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/companies');
      const data = (await res.json()) as { companies?: CompanyItem[]; error?: string };
      if (!res.ok) {
        onToast('error', data.error || 'Failed to load companies.');
        return;
      }
      setCompanies(data.companies || []);
    } catch {
      onToast('error', 'Network error loading companies.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    if (open) {
      void loadCompanies();
    }
  }, [open, loadCompanies]);

  if (!open) return null;

  async function handleAddCompany(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlInput.trim(),
          name: nameInput.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        company?: CompanyItem;
        liveJobs?: number;
        error?: string;
      };
      if (!res.ok) {
        onToast('error', data.error || 'Could not add company.');
        return;
      }
      setUrlInput('');
      setNameInput('');
      await loadCompanies();
      onToast(
        'success',
        `Added ${data.company?.name} (${data.liveJobs ?? 0} live postings verified).`
      );
    } catch {
      onToast('error', 'Failed to verify ATS URL.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(company: CompanyItem) {
    const res = await fetch(`/api/companies/${company.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !company.enabled }),
    });
    if (res.ok) {
      await loadCompanies();
    }
  }

  async function handleDelete(company: CompanyItem) {
    const res = await fetch(`/api/companies/${company.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadCompanies();
      onToast('success', `Removed ${company.name}.`);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="companies-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-card border border-line bg-surface p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-control bg-accent-tint text-accent">
              <Building2 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="companies-modal-title" className="text-[16px] font-semibold text-ink">
                Target product companies ({companies.length})
              </h2>
              <p className="text-[12px] text-ink-muted">
                Greenhouse, Lever, Ashby, SmartRecruiters, and Workday feeds
              </p>
            </div>
          </div>
          <Button variant="ghost" iconOnly onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </div>

        <form onSubmit={handleAddCompany} className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className={LABEL_CLASSES}>Company name</label>
            <input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Auto-detected"
              className={INPUT_CLASSES}
            />
          </div>
          <div className="sm:col-span-6">
            <label className={LABEL_CLASSES}>Career / ATS board URL *</label>
            <input
              required
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://boards.greenhouse.io/company"
              className={`${INPUT_CLASSES} font-mono`}
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <Button type="submit" variant="primary" disabled={saving} className="w-full">
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>{saving ? 'Checking...' : 'Verify & add'}</span>
            </Button>
          </div>
        </form>

        <div className="flex-1 overflow-y-auto rounded-control border border-line">
          {loading && companies.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-ink-muted">
              Loading ATS feeds...
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {companies.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-ink">
                        {c.name}
                      </span>
                      <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                        {c.ats_type}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">
                      {c.ats_token}
                      {c.last_polled_at
                        ? ` · polled ${formatRelativeTime(c.last_polled_at)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant={c.enabled ? 'secondary' : 'ghost'}
                      onClick={() => void handleToggle(c)}
                    >
                      {c.enabled ? 'Active' : 'Paused'}
                    </Button>
                    <Button
                      variant="ghost"
                      iconOnly
                      onClick={() => void handleDelete(c)}
                      aria-label={`Remove ${c.name}`}
                    >
                      <Trash2 className="h-4 w-4 text-ink-muted" strokeWidth={1.75} />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
