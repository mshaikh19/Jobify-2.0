import React from 'react';

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat('en-US').format(Number(value));
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...options,
  });
}

export function formatRelative(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value, { hour: undefined, minute: undefined });
}

export function formatBytes(bytes) {
  if (!bytes || Number(bytes) <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exponent).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return `${parts[0][0] || ''}${parts[1]?.[0] || ''}`.toUpperCase();
}

export const STATUS_STYLES = {
  healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  degraded: 'bg-amber-50 text-amber-700 border-amber-200',
  unhealthy: 'bg-rose-50 text-rose-700 border-rose-200',
  unknown: 'bg-surface-container-low text-on-surface-variant border-surface-container-high',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  investigating: 'bg-sky-50 text-sky-700 border-sky-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  dismissed: 'bg-surface-container-low text-on-surface-variant border-surface-container-high',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  critical: 'bg-rose-50 text-rose-700 border-rose-200',
  admin: 'bg-primary text-secondary-container border-primary',
  employer: 'bg-secondary-container/40 text-on-secondary-fixed border-secondary-fixed-dim',
  job_seeker: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function StatusBadge({ status, label, className = '' }) {
  const key = String(status || 'unknown').toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
        STATUS_STYLES[key] || STATUS_STYLES.unknown
      } ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label || key.replace(/_/g, ' ')}
    </span>
  );
}

export function PageHeader({ eyebrow, title, description, icon = 'shield_person', actions }) {
  return (
    <div className="admin-enter flex flex-col gap-4 border-b border-surface-container-high/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex items-start gap-3.5">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-secondary-container shadow-[0_8px_24px_-10px_rgba(0,27,14,0.6)]">
          <span className="material-symbols-outlined text-[23px]">{icon}</span>
        </span>
        <div>
          {eyebrow && (
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.18em] text-secondary">
              {eyebrow}
            </span>
          )}
          <h1 className="font-headline-lg text-2xl font-bold tracking-tight text-primary sm:text-[28px]">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-on-surface-variant sm:text-sm">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  );
}

export function ActionButton({ children, icon, variant = 'secondary', className = '', ...props }) {
  const variants = {
    primary:
      'bg-primary text-on-primary hover:bg-primary-container shadow-[0_8px_20px_-12px_rgba(0,27,14,0.8)]',
    accent:
      'bg-secondary-container text-on-secondary-fixed hover:bg-secondary-fixed-dim shadow-[0_8px_20px_-12px_rgba(204,242,26,0.9)]',
    secondary:
      'border border-surface-container-high bg-surface-container-lowest text-primary hover:bg-surface-container-low',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    ghost: 'text-on-surface-variant hover:bg-surface-container-low hover:text-primary',
  };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant] || variants.secondary} ${className}`}
    >
      {icon && <span className="material-symbols-outlined text-[17px]">{icon}</span>}
      {children}
    </button>
  );
}

export function Card({ children, className = '', padded = true }) {
  return (
    <section
      className={`rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest shadow-[0_1px_2px_rgba(20,48,34,0.04)] ${
        padded ? 'p-5 sm:p-6' : ''
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionHeading({ title, description, icon, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        {icon && (
          <span className="material-symbols-outlined mt-0.5 text-[20px] text-primary">{icon}</span>
        )}
        <div>
          <h2 className="font-headline-sm text-base font-bold text-primary">{title}</h2>
          {description && <p className="mt-0.5 text-[11px] text-on-surface-variant">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = 'primary', loading = false }) {
  const tones = {
    primary: 'bg-primary text-secondary-container',
    accent: 'bg-secondary-container text-on-secondary-fixed',
    sky: 'bg-sky-100 text-sky-700',
    amber: 'bg-amber-100 text-amber-700',
    rose: 'bg-rose-100 text-rose-700',
    emerald: 'bg-emerald-100 text-emerald-700',
  };
  return (
    <div className="admin-card group relative overflow-hidden rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest p-5 shadow-[0_1px_2px_rgba(20,48,34,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-[0_18px_40px_-24px_rgba(20,48,34,0.45)]">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-on-surface-variant">
          {label}
        </span>
        <span
          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${
            tones[tone] || tones.primary
          }`}
        >
          <span className="material-symbols-outlined text-[19px]">{icon}</span>
        </span>
      </div>
      {loading ? (
        <div className="admin-skeleton mt-3 h-9 w-24 rounded-lg" />
      ) : (
        <div className="mt-2 font-headline-lg text-3xl font-bold tracking-tight text-primary">
          {typeof value === 'number' ? formatNumber(value) : value}
        </div>
      )}
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-on-surface-variant">{hint}</p>}
    </div>
  );
}

export function SkeletonRows({ rows = 5, columns = 5 }) {
  return (
    <div className="space-y-2 p-4">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((__, cellIndex) => (
            <div key={cellIndex} className="admin-skeleton h-8 rounded-lg" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container-low text-on-surface-variant">
        <span className="material-symbols-outlined text-[28px]">{icon}</span>
      </span>
      <h3 className="font-headline-sm text-base font-bold text-primary">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-xs text-on-surface-variant">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <span className="material-symbols-outlined text-[26px]">cloud_off</span>
      </span>
      <h3 className="font-headline-sm text-base font-bold text-primary">Could not load this data</h3>
      <p className="mt-1 max-w-md text-xs text-on-surface-variant">{message || 'Check the API connection and try again.'}</p>
      {onRetry && (
        <ActionButton icon="refresh" onClick={onRetry} className="mt-4">
          Try again
        </ActionButton>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, footer, width = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[10060] flex items-end justify-center bg-primary/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div
        className={`admin-modal-in relative z-10 flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-t-3xl border border-surface-container-high bg-surface-container-lowest shadow-[0_30px_80px_-20px_rgba(0,27,14,0.55)] sm:rounded-3xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-surface-container-high px-5 py-4">
          <div>
            <h2 className="font-headline-sm text-lg font-bold text-primary">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-on-surface-variant">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-surface-container-high bg-surface-container-low/50 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-on-surface-variant">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-on-surface-variant">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full rounded-xl border border-surface-container-high bg-surface-container-lowest px-3.5 py-2.5 text-xs font-medium text-on-surface outline-none transition-all focus:border-primary/50 focus:ring-2 focus:ring-primary/10';

export function MiniBar({ value, max = 100, tone = 'bg-primary' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-low">
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${tone}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
