'use client';

import { useEffect, useRef, useState } from 'react';
import { LogOut, Menu, Moon, Plus, RefreshCw, Search, Sun, User } from 'lucide-react';
import { Button } from './Button';

interface TopBarProps {
  title: string;
  subtitle: string;
  query: string;
  onQueryChange: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  loading: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRefresh: () => void;
  onAddLead: () => void;
  onOpenMobileNav: () => void;
  onLogout: () => void;
}

export function TopBar({
  title,
  subtitle,
  query,
  onQueryChange,
  searchInputRef,
  loading,
  theme,
  onToggleTheme,
  onRefresh,
  onAddLead,
  onOpenMobileNav,
  onLogout,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="border-b border-line bg-ground/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            iconOnly
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu className="h-4 w-4" strokeWidth={1.75} />
          </Button>
          <div>
            <h1 className="text-[20px] font-semibold leading-tight tracking-tight text-ink">
              {title}
            </h1>
            <p className="text-[13px] text-ink-secondary">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-end gap-2 sm:flex-initial">
          <div className="relative hidden w-56 md:block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              strokeWidth={1.75}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search leads"
              aria-label="Global search"
              className="min-h-[44px] w-full rounded-control border border-line bg-surface pl-9 pr-9 text-[13px] text-ink placeholder:text-ink-muted transition duration-150 focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
              /
            </kbd>
          </div>

          <Button
            variant="secondary"
            iconOnly
            onClick={onRefresh}
            aria-label="Refresh pipeline"
            title="Refresh"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
          </Button>

          <div className="relative" ref={menuRef}>
            <Button
              variant="secondary"
              iconOnly
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="User menu"
              aria-expanded={menuOpen}
            >
              <User className="h-4 w-4" strokeWidth={1.75} />
            </Button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-40 mt-2 w-56 rounded-card border border-line bg-surface p-1.5 shadow-lg"
              >
                <div className="border-b border-line px-3 py-2">
                  <p className="text-[13px] font-medium text-ink">Yandrapu Pradeep</p>
                  <p className="font-mono text-[12px] text-ink-muted">Admin session</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleTheme();
                    setMenuOpen(false);
                  }}
                  className="mt-1 flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-[13px] text-ink-secondary transition duration-150 hover:bg-subtle hover:text-ink"
                >
                  {theme === 'light' ? (
                    <Moon className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <Sun className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  <span>{theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={onLogout}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-[13px] text-[var(--st-failed-fg)] transition duration-150 hover:bg-[var(--st-failed-bg)]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>

          <Button variant="primary" onClick={onAddLead}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Add lead</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
