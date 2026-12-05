import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading-ink sm:text-[26px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted-text">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border border-soft-border bg-soft-white p-5 shadow-xs transition-colors ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'forest' }) {
  const toneClasses = {
    forest: 'bg-pale-sage text-forest-green dark:text-fresh-lime',
    orange: 'bg-citrus-orange/15 text-citrus-orange',
    red: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  };

  return (
    <Card className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-text">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-charcoal tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              toneClasses[tone] || toneClasses.forest
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {hint && <p className="text-xs text-muted-text">{hint}</p>}
    </Card>
  );
}

export function StatusBadge({ status, label }) {
  const map = {
    active:
      'bg-pale-sage text-forest-green border-leaf-green/30 dark:bg-emerald-950/60 dark:text-fresh-lime dark:border-emerald-800/60',
    paid:
      'bg-pale-sage text-forest-green border-leaf-green/30 dark:bg-emerald-950/60 dark:text-fresh-lime dark:border-emerald-800/60',
    delivered:
      'bg-pale-sage text-forest-green border-leaf-green/30 dark:bg-emerald-950/60 dark:text-fresh-lime dark:border-emerald-800/60',
    confirmed:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    preparing:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    packed:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    out_for_delivery:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
    draft:
      'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700',
    pending:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    awaiting_payment:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    awaiting_admin_approval:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
    processing:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    shipped:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
    rejected:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    refund_pending:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60',
    inactive:
      'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700',
    archived:
      'bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800/60 dark:text-stone-400 dark:border-stone-700',
    blocked:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    cancelled:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    failed:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    refunded:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60',
    warning:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
    alert:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60',
    info:
      'bg-pale-sage text-forest-green border-leaf-green/30 dark:bg-emerald-950/60 dark:text-fresh-lime dark:border-emerald-800/60',
  };

  const style =
    map[status] ||
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {label || String(status || '').replace(/_/g, ' ')}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  loading,
  ...props
}) {
  const variants = {
    primary:
      'bg-forest-green text-white hover:bg-leaf-green focus-visible:outline-forest-green shadow-xs',
    secondary:
      'border border-soft-border bg-soft-white text-charcoal hover:bg-pale-sage focus-visible:outline-forest-green',
    danger: 'bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700',
    ghost: 'text-charcoal hover:bg-pale-sage/80 focus-visible:outline-forest-green',
  };
  const sizes = {
    sm: 'h-9 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-11 px-5 text-sm',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({ label, error, id, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-muted-text">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`h-10 w-full rounded-xl border border-soft-border bg-soft-white px-3 text-sm text-charcoal placeholder:text-muted-text/70 focus:border-leaf-green focus:outline-none focus:ring-2 focus:ring-leaf-green/20 disabled:bg-pale-sage/50 ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export function Select({ label, id, children, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-muted-text">
          {label}
        </label>
      )}
      <select
        id={id}
        className={`h-10 w-full rounded-xl border border-soft-border bg-soft-white px-3 text-sm text-charcoal focus:border-leaf-green focus:outline-none focus:ring-2 focus:ring-leaf-green/20 ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function Textarea({ label, id, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-muted-text">
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`min-h-[88px] w-full rounded-xl border border-soft-border bg-soft-white p-3 text-sm text-charcoal placeholder:text-muted-text/70 focus:border-leaf-green focus:outline-none focus:ring-2 focus:ring-leaf-green/20 ${className}`}
        {...props}
      />
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-muted-text">
      <Loader2 className="h-7 w-7 animate-spin text-leaf-green" />
      <p className="mt-2.5 text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-soft-border bg-soft-white px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-pale-sage text-forest-green dark:text-fresh-lime">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-charcoal">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-muted-text">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`no-scrollbar max-h-[90vh] w-full ${maxWidth} overflow-y-auto scroll-smooth rounded-2xl border border-soft-border bg-soft-white shadow-xl`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-soft-border bg-soft-white/95 px-5 py-4 backdrop-blur-xs">
          <h2 className="text-lg font-semibold text-heading-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-xl p-1.5 text-muted-text transition-colors hover:bg-pale-sage hover:text-charcoal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-charcoal">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function InlineAlert({ type = 'info', message }) {
  if (!message) return null;
  const styles = {
    info: {
      box: 'bg-pale-sage border-leaf-green/30 text-heading-ink',
      Icon: Info,
    },
    success: {
      box: 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/60 dark:border-emerald-800/60 dark:text-emerald-200',
      Icon: CheckCircle2,
    },
    error: {
      box: 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/60 dark:border-red-800/60 dark:text-red-200',
      Icon: AlertTriangle,
    },
  };
  const { box, Icon } = styles[type] || styles.info;
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${box}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
