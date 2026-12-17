'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  Inbox,
  MailCheck,
  Moon,
  Plus,
  Radar,
  Search,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { Lead } from '@/lib/db';
import { Button } from './dashboard/Button';
import { CompaniesModal } from './dashboard/CompaniesModal';
import { DeliveryLog } from './dashboard/DeliveryLog';
import { LeadDetail, type LeadDraftPayload } from './dashboard/LeadDetail';
import { LeadRow } from './dashboard/LeadRow';
import {
  AddLeadModal,
  BulkImportModal,
  ConfirmSendModal,
  type BulkImportLine,
  type NewLeadInput,
} from './dashboard/Modals';
import { Sidebar } from './dashboard/Sidebar';
import { StatCard } from './dashboard/StatCard';
import { TopBar } from './dashboard/TopBar';
import type {
  FilterTab,
  LogItem,
  NavSection,
  Stats,
  ToastMessage,
} from './dashboard/types';

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'approved', label: 'Approved' },
  { id: 'sent', label: 'Sent' },
  { id: 'followup_sent', label: 'Follow-up' },
  { id: 'replied', label: 'Replied' },
  { id: 'failed', label: 'Failed' },
];

const SECTION_HEADERS: Record<NavSection, { title: string; subtitle: string }> = {
  leads: {
    title: 'Leads',
    subtitle: 'Review drafts, approve, and track replies in one place.',
  },
  activity: {
    title: 'Activity',
    subtitle: 'Real-time outbound delivery timeline and error diagnostics.',
  },
  templates: {
    title: 'Templates',
    subtitle: 'Plain-text outreach structure used for initial and threaded follow-up sends.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Theme preference, GitHub Actions schedule, and daily safety caps.',
  },
};

const INITIAL_TEMPLATE_PREVIEW = `Hi {{firstName}},

{{customHook}}

Over the past year I've shipped 5+ live production platforms end-to-end (React/Next.js, TypeScript, Node.js, PostgreSQL)—including UI/UX, technical SEO, HTTP-only JWT + RBAC admin portals, Razorpay/Stripe webhooks, and Ubuntu/Nginx VPS deployments with 99.9% uptime.

Two quick live examples:
- Bagel Master (UK client): https://bagelmaster.co.uk (Stripe + zero-loss Neon-to-VPS PostgreSQL migration)
- Fittza: https://fittza.com (storefront + RBAC admin & Razorpay webhooks)

Portfolio & architecture notes: https://yandrapu-pradeep.vercel.app
Resume: https://yandrapu-pradeep.vercel.app/pradeep_resume.pdf`;

const FOLLOWUP_TEMPLATE_PREVIEW = `Hi {{firstName}},

Just floating this back up in case it got buried—still very interested in contributing to {{company}} as a {{roleTitle}}.

If helpful, happy to share a quick walkthrough of my live Next.js + Node.js + PostgreSQL systems (https://yandrapu-pradeep.vercel.app) or complete a practical take-home build.

Best,
Yandrapu Pradeep`;

export function OutreachDashboard() {
  const [section, setSection] = useState<NavSection>('leads');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    draft: 0,
    approved: 0,
    sent: 0,
    replied: 0,
    sent_today: 0,
  });
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [companiesModalOpen, setCompaniesModalOpen] = useState(false);
  const [pendingSendLead, setPendingSendLead] = useState<Lead | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const pushToast = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Hydrate saved theme preference
  useEffect(() => {
    const saved = window.localStorage.getItem('outreach-theme');
    const next = saved === 'dark' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', next === 'dark');
      window.localStorage.setItem('outreach-theme', next);
      return next;
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const fetchLeads = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim());

        const res = await fetch(`/api/leads?${params.toString()}`);
        if (res.status === 401) {
          window.location.reload();
          return;
        }
        const data = (await res.json()) as {
          leads?: Lead[];
          stats?: Stats;
          logs?: LogItem[];
          error?: string;
        };
        if (!res.ok) {
          if (!silent) pushToast('error', data.error || 'Failed to load leads.');
          return;
        }
        const rows = data.leads || [];
        setLeads(rows);
        if (data.stats) setStats(data.stats);
        setLogs(data.logs || []);

        // Keep selected lead synced with latest server row or auto-select first on desktop
        setSelectedLead((prev) => {
          if (prev) {
            const match = rows.find((r) => r.id === prev.id);
            if (match) return match;
          }
          return rows[0] ?? null;
        });
      } catch {
        if (!silent) pushToast('error', 'Unable to reach API.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter, debouncedQuery, pushToast]
  );

  useEffect(() => {
    void fetchLeads(false);
  }, [fetchLeads]);

  // Poll silently every 30s and when tab regains focus so cron/reply updates appear live
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLeads(true);
      }
    }, 30_000);

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void fetchLeads(true);
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchLeads]);

  // Global keyboard shortcuts: / to focus search, j/k to navigate rows, Enter to open detail, Esc to close
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

      if (e.key === 'Escape') {
        setAddModalOpen(false);
        setBulkModalOpen(false);
        setCompaniesModalOpen(false);
        setPendingSendLead(null);
        setMobileSheetOpen(false);
        setMobileNavOpen(false);
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.key === 'j' || e.key === 'k') && leads.length > 0 && section === 'leads') {
        e.preventDefault();
        const currentIdx = selectedLead
          ? leads.findIndex((l) => l.id === selectedLead.id)
          : -1;
        const delta = e.key === 'j' ? 1 : -1;
        const nextIdx =
          currentIdx === -1
            ? 0
            : Math.min(leads.length - 1, Math.max(0, currentIdx + delta));
        setSelectedLead(leads[nextIdx]);
      } else if (e.key === 'Enter' && selectedLead && section === 'leads') {
        setMobileSheetOpen(true);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [leads, selectedLead, section]);

  async function handleCreateLead(input: NewLeadInput): Promise<boolean> {
    setBusyKey('create');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as { lead?: Lead; error?: string };
      if (!res.ok) {
        pushToast('error', data.error || 'Could not create lead.');
        return false;
      }
      setAddModalOpen(false);
      await fetchLeads();
      if (data.lead) {
        setSelectedLead(data.lead);
        setMobileSheetOpen(true);
      }
      pushToast('success', `Added ${input.company} with personalized draft.`);
      return true;
    } catch {
      pushToast('error', 'Network error while creating lead.');
      return false;
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveLead(
    leadId: number,
    payload: LeadDraftPayload,
    regenerate = false
  ) {
    setBusyKey(regenerate ? `regen-${leadId}` : `save-${leadId}`);
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, regenerate_draft: regenerate }),
      });
      const data = (await res.json()) as { lead?: Lead; error?: string };
      if (!res.ok) {
        pushToast('error', data.error || 'Update failed.');
        return;
      }
      if (data.lead) setSelectedLead(data.lead);
      await fetchLeads();
      pushToast('success', regenerate ? 'Draft regenerated.' : 'Changes saved.');
    } catch {
      pushToast('error', 'Network error while saving.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickApprove(lead: Lead) {
    setBusyKey(`approve-${lead.id}`);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' }),
      });
      const data = (await res.json()) as { lead?: Lead; error?: string };
      if (!res.ok) {
        pushToast('error', data.error || 'Approval failed.');
        return;
      }
      if (data.lead && selectedLead?.id === lead.id) setSelectedLead(data.lead);
      await fetchLeads();
      pushToast('success', `${lead.company} approved for automated sending.`);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleConfirmedSend(lead: Lead) {
    setBusyKey(`send-${lead.id}`);
    try {
      const res = await fetch(`/api/leads/${lead.id}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: lead.status === 'sent' ? 'followup' : 'initial',
        }),
      });
      const data = (await res.json()) as {
        lead?: Lead;
        mode?: string;
        error?: string;
      };
      if (!res.ok) {
        pushToast('error', data.error || 'Email delivery failed.');
        await fetchLeads();
        return;
      }
      setPendingSendLead(null);
      if (data.lead && selectedLead?.id === lead.id) setSelectedLead(data.lead);
      await fetchLeads();
      pushToast(
        'success',
        data.mode === 'followup'
          ? `Threaded follow-up sent to ${lead.email}.`
          : `Email sent to ${lead.email}.`
      );
    } catch {
      pushToast('error', 'Network error while sending email.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteLead(leadId: number) {
    setBusyKey(`delete-${leadId}`);
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
      if (!res.ok) {
        pushToast('error', 'Failed to delete lead.');
        return;
      }
      setMobileSheetOpen(false);
      setSelectedLead(null);
      await fetchLeads();
      pushToast('success', 'Lead deleted.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/login', { method: 'DELETE' });
    window.location.reload();
  }

  async function handleCopyTemplate(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    pushToast('success', `${label} copied to clipboard.`);
  }

  async function handleBulkImport(
    items: BulkImportLine[],
    autoApprove: boolean
  ): Promise<boolean> {
    setBusyKey('bulk');
    try {
      const res = await fetch('/api/leads/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, auto_approve: autoApprove }),
      });
      const data = (await res.json()) as {
        inserted?: number;
        skipped?: number;
        error?: string;
      };
      if (!res.ok) {
        pushToast('error', data.error || 'Bulk import failed.');
        return false;
      }
      setBulkModalOpen(false);
      await fetchLeads(false);
      pushToast(
        'success',
        `Imported ${data.inserted ?? 0} lead(s)${
          data.skipped ? ` (${data.skipped} duplicate skipped)` : ''
        }.`
      );
      return true;
    } catch {
      pushToast('error', 'Network error during bulk import.');
      return false;
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunWorker(action: 'discover' | 'replies') {
    setBusyKey(`worker-${action}`);
    try {
      const res = await fetch('/api/workers/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        checked?: number;
        inserted?: number;
        checkedMessages?: number;
        matchedReplies?: number;
        error?: string;
      };
      if (!res.ok) {
        pushToast('error', data.error || 'Worker run failed.');
        return;
      }
      await fetchLeads(false);
      if (action === 'discover') {
        pushToast(
          'success',
          `Checked ${data.checked ?? 0} roles, added ${data.inserted ?? 0} new draft(s).`
        );
      } else {
        pushToast(
          'success',
          `Scanned ${data.checkedMessages ?? 0} inbox emails, matched ${data.matchedReplies ?? 0} reply(ies).`
        );
      }
    } catch {
      pushToast('error', 'Unable to run worker.');
    } finally {
      setBusyKey(null);
    }
  }

  const statItems = useMemo(
    () => [
      { label: 'Total leads', value: stats.total },
      { label: 'Drafts', value: stats.draft },
      {
        label: 'Approved',
        value: stats.approved,
        valueColor: 'var(--st-approved-fg)',
      },
      {
        label: 'Sent',
        value: stats.sent,
        emphasized: true,
        delta: stats.sent_today > 0 ? `+${stats.sent_today} 24h` : null,
      },
      {
        label: 'Replies',
        value: stats.replied,
        valueColor: 'var(--st-replied-fg)',
      },
      {
        label: 'Last 24h',
        value: stats.sent_today,
        valueColor: 'var(--st-sent-fg)',
      },
    ],
    [stats]
  );

  const headerMeta = SECTION_HEADERS[section];

  return (
    <div className="min-h-screen bg-ground text-ink">
      <Sidebar
        activeSection={section}
        onSelectSection={setSection}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="lg:pl-[232px]">
        <TopBar
          title={headerMeta.title}
          subtitle={headerMeta.subtitle}
          query={query}
          onQueryChange={setQuery}
          searchInputRef={searchInputRef}
          loading={loading}
          theme={theme}
          onToggleTheme={toggleTheme}
          onRefresh={() => void fetchLeads()}
          onAddLead={() => setAddModalOpen(true)}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onLogout={() => void handleLogout()}
        />

        <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8">
          {section === 'leads' && (
            <>
              {/* Summary Stats */}
              <section
                aria-label="Pipeline metrics"
                className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
              >
                {statItems.map((card) => (
                  <StatCard
                    key={card.label}
                    label={card.label}
                    value={card.value}
                    emphasized={card.emphasized}
                    valueColor={card.valueColor}
                    delta={card.delta}
                  />
                ))}
              </section>

              {/* Filter Bar + Quick Actions + Mobile Search */}
              <section className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div
                  role="tablist"
                  aria-label="Filter leads by status"
                  className="inline-flex flex-wrap items-center gap-1 rounded-card border border-line bg-subtle/80 p-1"
                >
                  {FILTER_TABS.map((tab) => {
                    const active = statusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStatusFilter(tab.id)}
                        className={`min-h-[44px] rounded-control px-3 text-[13px] font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] ${
                          active
                            ? 'bg-surface text-ink'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {tab.label}
                        {tab.id === 'all' ? ` ${stats.total}` : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setCompaniesModalOpen(true)}
                  >
                    <Building2 className="h-4 w-4" strokeWidth={1.75} />
                    <span>Companies</span>
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setBulkModalOpen(true)}
                  >
                    <Upload className="h-4 w-4" strokeWidth={1.75} />
                    <span>Bulk import</span>
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void handleRunWorker('discover')}
                    disabled={busyKey === 'worker-discover'}
                  >
                    <Radar className="h-4 w-4 text-accent" strokeWidth={1.75} />
                    <span>
                      {busyKey === 'worker-discover' ? 'Discovering...' : 'Discover jobs'}
                    </span>
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void handleRunWorker('replies')}
                    disabled={busyKey === 'worker-replies'}
                  >
                    <MailCheck className="h-4 w-4 text-accent" strokeWidth={1.75} />
                    <span>
                      {busyKey === 'worker-replies' ? 'Syncing...' : 'Sync replies'}
                    </span>
                  </Button>
                </div>

                <div className="relative w-full md:hidden">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter leads..."
                    aria-label="Filter leads"
                    className="min-h-[44px] w-full rounded-control border border-line bg-surface pl-9 pr-9 text-[13px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-ink-muted"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </section>

              {/* Master-Detail Split */}
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                {/* Left: Flexible Lead List */}
                <div
                  role="listbox"
                  aria-label="Startup leads"
                  className="min-w-0 flex-1 space-y-2.5"
                >
                  {loading && leads.length === 0 ? (
                    <div className="space-y-2.5" aria-busy="true">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="h-20 animate-pulse rounded-card border border-line bg-surface p-4"
                        />
                      ))}
                    </div>
                  ) : leads.length === 0 ? (
                    <div className="rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
                      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-card bg-accent-tint text-accent">
                        <Inbox className="h-5 w-5" strokeWidth={1.75} />
                      </div>
                      <h2 className="text-[16px] font-semibold text-ink">
                        {query || statusFilter !== 'all'
                          ? 'No matching leads'
                          : 'Your outreach pipeline is empty'}
                      </h2>
                      <p className="mx-auto mt-1 max-w-sm text-[13px] text-ink-secondary">
                        {query || statusFilter !== 'all'
                          ? 'Try clearing your filter or search query to view all startups.'
                          : 'Add a Hyderabad or remote startup lead to generate a tailored draft and schedule outreach.'}
                      </p>
                      <div className="mt-5 flex justify-center gap-2">
                        {(query || statusFilter !== 'all') && (
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setQuery('');
                              setStatusFilter('all');
                            }}
                          >
                            Reset filters
                          </Button>
                        )}
                        <Button variant="primary" onClick={() => setAddModalOpen(true)}>
                          <Plus className="h-4 w-4" strokeWidth={2} />
                          <span>Add your first lead</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    leads.map((lead) => (
                      <LeadRow
                        key={lead.id}
                        lead={lead}
                        selected={selectedLead?.id === lead.id}
                        busyKey={busyKey}
                        onSelect={(item) => {
                          setSelectedLead(item);
                          setMobileSheetOpen(true);
                        }}
                        onQuickApprove={(item) => void handleQuickApprove(item)}
                        onRequestSend={(item) => setPendingSendLead(item)}
                      />
                    ))
                  )}
                </div>

                {/* Right: Sticky Desktop Detail + Delivery Log (380px) */}
                <aside className="hidden w-full shrink-0 space-y-4 lg:sticky lg:top-6 lg:block lg:w-[380px]">
                  <LeadDetail
                    lead={selectedLead}
                    loading={loading}
                    busyKey={busyKey}
                    onSave={handleSaveLead}
                    onApprove={handleQuickApprove}
                    onRequestSend={(item) => setPendingSendLead(item)}
                    onDelete={handleDeleteLead}
                    onToast={pushToast}
                  />
                  <DeliveryLog logs={logs} limit={5} />
                </aside>
              </div>
            </>
          )}

          {section === 'activity' && (
            <div className="space-y-4">
              <DeliveryLog logs={logs} limit={50} title="Full delivery timeline" />
            </div>
          )}

          {section === 'templates' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="rounded-card border border-line bg-surface p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink">
                      Initial outreach template
                    </h2>
                    <p className="text-[12px] text-ink-muted">
                      Plain-text structure tailored to your shipped work
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void handleCopyTemplate(INITIAL_TEMPLATE_PREVIEW, 'Initial template')
                    }
                  >
                    <Copy className="h-4 w-4" strokeWidth={1.75} />
                    <span>Copy</span>
                  </Button>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-control border border-line bg-subtle/60 p-3.5 font-mono text-[12px] leading-relaxed text-ink-secondary">
                  {INITIAL_TEMPLATE_PREVIEW}
                </pre>
              </div>

              <div className="rounded-card border border-line bg-surface p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[16px] font-semibold text-ink">
                      5-day threaded follow-up
                    </h2>
                    <p className="text-[12px] text-ink-muted">
                      Sent automatically using In-Reply-To headers if no reply is logged
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void handleCopyTemplate(FOLLOWUP_TEMPLATE_PREVIEW, 'Follow-up template')
                    }
                  >
                    <Copy className="h-4 w-4" strokeWidth={1.75} />
                    <span>Copy</span>
                  </Button>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-control border border-line bg-subtle/60 p-3.5 font-mono text-[12px] leading-relaxed text-ink-secondary">
                  {FOLLOWUP_TEMPLATE_PREVIEW}
                </pre>
              </div>
            </div>
          )}

          {section === 'settings' && (
            <div className="max-w-2xl space-y-4">
              <div className="rounded-card border border-line bg-surface p-5">
                <h2 className="text-[16px] font-semibold text-ink">Appearance</h2>
                <p className="mt-1 text-[13px] text-ink-secondary">
                  Switch between warm daylight ground (#F6F5F1) and dark surfaces (#0E1113).
                </p>
                <div className="mt-4 flex gap-2">
                  <Button
                    variant={theme === 'light' ? 'primary' : 'secondary'}
                    onClick={() => theme !== 'light' && toggleTheme()}
                  >
                    <Sun className="h-4 w-4" strokeWidth={1.75} />
                    <span>Light mode</span>
                  </Button>
                  <Button
                    variant={theme === 'dark' ? 'primary' : 'secondary'}
                    onClick={() => theme !== 'dark' && toggleTheme()}
                  >
                    <Moon className="h-4 w-4" strokeWidth={1.75} />
                    <span>Dark mode</span>
                  </Button>
                </div>
              </div>

              <div className="rounded-card border border-line bg-surface p-5">
                <h2 className="text-[16px] font-semibold text-ink">Automation schedule</h2>
                <dl className="mt-3 divide-y divide-line text-[13px]">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-ink-secondary">Job discovery cron</dt>
                    <dd className="font-mono text-ink">Daily 09:00 IST</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-ink-secondary">Staggered outbound sender</dt>
                    <dd className="font-mono text-ink">Mon–Fri · 10, 12, 14, 16 IST</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-ink-secondary">Daily safety cap</dt>
                    <dd className="font-mono text-ink">18 emails / 24h (max 5 / batch)</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-ink-secondary">Follow-up delay</dt>
                    <dd className="font-mono text-ink">5 days (threaded)</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Sheet for Selected Lead */}
      {mobileSheetOpen && selectedLead && section === 'leads' && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/45 lg:hidden"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86vh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-ground p-4 shadow-xl"
          >
            <LeadDetail
              lead={selectedLead}
              loading={loading}
              busyKey={busyKey}
              onSave={handleSaveLead}
              onApprove={handleQuickApprove}
              onRequestSend={(item) => setPendingSendLead(item)}
              onDelete={handleDeleteLead}
              onToast={pushToast}
              onCloseMobile={() => setMobileSheetOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <AddLeadModal
        open={addModalOpen}
        busy={busyKey === 'create'}
        onClose={() => setAddModalOpen(false)}
        onCreate={handleCreateLead}
      />

      <BulkImportModal
        open={bulkModalOpen}
        busy={busyKey === 'bulk'}
        onClose={() => setBulkModalOpen(false)}
        onImport={handleBulkImport}
      />

      <CompaniesModal
        open={companiesModalOpen}
        onClose={() => setCompaniesModalOpen(false)}
        onToast={pushToast}
      />

      <ConfirmSendModal
        lead={pendingSendLead}
        busy={Boolean(pendingSendLead && busyKey === `send-${pendingSendLead.id}`)}
        onCancel={() => setPendingSendLead(null)}
        onConfirm={(lead) => void handleConfirmedSend(lead)}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-[13px] font-medium text-ink shadow-lg"
            >
              {toast.kind === 'success' ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--st-replied-dot)]"
                  strokeWidth={1.75}
                />
              ) : (
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[var(--st-failed-fg)]"
                  strokeWidth={1.75}
                />
              )}
              <span>{toast.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
