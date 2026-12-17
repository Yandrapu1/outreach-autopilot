'use client';

import { Activity, FileText, Settings, Users, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { NavSection } from './types';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Users }> = [
  { id: 'leads', label: 'Leads', icon: Users },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'templates', label: 'Templates', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full w-[232px] flex-col justify-between border-r border-line bg-surface px-3 py-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <BrandLogo />

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="inline-flex h-11 w-11 items-center justify-center rounded-control text-ink-muted hover:bg-subtle hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <nav aria-label="Primary" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-[13px] font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? 'bg-accent-tint text-accent'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="rounded-card border border-line bg-subtle/70 p-3">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--st-replied-dot)' }}
            aria-hidden="true"
          />
          <span className="text-[12px] font-medium text-ink">Autopilot running</span>
        </div>
        <p className="mt-1 pl-4 font-mono text-[12px] text-ink-muted">
          Neon · Vercel · GH Actions
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:block lg:w-[232px]">
        {content}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/40 lg:hidden"
          onClick={onCloseMobile}
        >
          <div onClick={(e) => e.stopPropagation()} className="h-full shadow-lg">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
