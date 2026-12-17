'use client';

import { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from './dashboard/BrandLogo';
import { Button } from './dashboard/Button';
import { INPUT_CLASSES, LABEL_CLASSES } from './dashboard/types';

export function LoginForm() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || 'Invalid credentials');
        return;
      }
      window.location.reload();
    } catch {
      setError('Connection failed. Please retry.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ground px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-lg"
      >
        <div className="mb-6 flex items-center justify-between">
          <BrandLogo />
          <span className="font-mono text-[11px] text-ink-muted">Admin</span>
        </div>

        <label htmlFor="admin-password" className={LABEL_CLASSES}>
          Password
        </label>
        <div className="relative mb-4">
          <input
            id="admin-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter admin password"
            autoFocus
            required
            className={`${INPUT_CLASSES} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-0 top-0 flex h-[44px] w-[44px] items-center justify-center text-ink-muted transition duration-150 hover:text-ink"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {error && (
          <p className="mb-4 rounded-control border border-[var(--st-failed-fg)]/25 bg-[var(--st-failed-bg)] px-3 py-2 text-[12px] text-[var(--st-failed-fg)]">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" disabled={loading} className="w-full">
          <span>{loading ? 'Authenticating...' : 'Continue'}</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </Button>
      </form>
    </div>
  );
}
