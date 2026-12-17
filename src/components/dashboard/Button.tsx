'use client';

import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  iconOnly?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-fg border border-transparent hover:bg-accent-hover active:scale-[0.99]',
  secondary:
    'bg-surface text-ink border border-line hover:bg-subtle active:bg-subtle/80',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-subtle hover:text-ink active:bg-subtle/80',
  destructive:
    'bg-surface text-[var(--st-failed-fg)] border border-[var(--st-failed-fg)]/25 hover:bg-[var(--st-failed-bg)] active:opacity-90',
};

export function Button({
  variant = 'secondary',
  iconOnly = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control text-[13px] font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ground disabled:pointer-events-none disabled:opacity-45 ${
        iconOnly ? 'min-w-[44px] px-0' : 'px-3.5'
      } ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}
