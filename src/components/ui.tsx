import { useId, type ReactNode } from 'react';

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const id = `lg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const url = `url(#${id})`;
  return (
    <svg viewBox="0 0 48 48" className={cx(s, 'shrink-0')} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3e3b3" />
          <stop offset=".5" stopColor="#c9a24a" />
          <stop offset="1" stopColor="#8c6c28" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22.5" fill="none" stroke={url} strokeWidth="1.5" />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke={url} strokeWidth=".6" opacity=".6" />
      {/* navalha */}
      <path d="M14 30.5 30.5 14c1.2-1.2 3.2-1.2 4.4 0l-.1.1L18.6 34.6l-4.6-4.1Z" fill={url} />
      <path d="M18.6 34.6 22 31.2l2.6 2.6c.6.6.6 1.6 0 2.2l-1 1c-.6.6-1.6.6-2.2 0l-2.8-2.4Z" fill={url} opacity=".75" />
    </svg>
  );
}

export function Card({ children, className, gold }: { children: ReactNode; className?: string; gold?: boolean }) {
  return (
    <div className={cx('rounded-2xl', gold ? 'gold-border' : 'border border-line bg-surface', className)}>{children}</div>
  );
}

export const btn = {
  gold: 'btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold tracking-wide transition',
  ghost:
    'inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong px-4 py-2.5 text-sm font-medium text-text-2 transition hover:border-gold-500 hover:text-gold-200',
  danger:
    'inline-flex items-center justify-center gap-2 rounded-xl border border-bad/40 px-4 py-2.5 text-sm font-medium text-bad transition hover:bg-bad/10',
  icon: 'inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line text-text-2 transition hover:border-gold-500 hover:text-gold-200',
};

export const STATUS: Record<string, { label: string; cls: string }> = {
  confirmed: { label: 'Confirmado', cls: 'bg-info/12 text-info border-info/30' },
  completed: { label: 'Concluído', cls: 'bg-ok/12 text-ok border-ok/30' },
  cancelled: { label: 'Cancelado', cls: 'bg-text-3/10 text-text-3 border-text-3/30' },
  no_show: { label: 'Não compareceu', cls: 'bg-bad/12 text-bad border-bad/30' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, cls: '' };
  return <span className={cx('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', s.cls)}>{s.label}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-gold-100 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-text-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-2">
      {children}
      {hint && <span className="ml-1 normal-case tracking-normal text-text-3">· {hint}</span>}
    </span>
  );
}
