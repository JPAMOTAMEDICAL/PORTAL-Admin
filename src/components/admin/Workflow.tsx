"use client";

import { ReactNode } from "react";
import { X } from "lucide-react";

export function StatCard({
  label,
  value,
  help,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: string;
  help?: string;
  tone?: "green" | "orange" | "red" | "neutral";
  icon?: ReactNode;
}) {
  const toneStyles = {
    green: "border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-white",
    orange: "border-orange-100 bg-gradient-to-br from-orange-50 via-white to-white",
    red: "border-rose-100 bg-gradient-to-br from-rose-50 via-white to-white",
    neutral: "border-slate-200 bg-gradient-to-br from-slate-50 via-white to-white",
  }[tone];

  return (
    <div className={`rounded-[var(--radius-card)] border ${toneStyles} p-5 shadow-[var(--shadow-card)]`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-[var(--muted)]">{label}</div>
          <div className="mt-2 text-2xl font-semibold text-[var(--foreground)]">{value}</div>
          {help ? <div className="mt-2 text-xs text-[var(--muted)]">{help}</div> : null}
        </div>
        {icon ? <div className="rounded-2xl bg-white/80 p-2 text-[#0B5D3B] shadow-sm">{icon}</div> : null}
      </div>
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
          {description ? <p className="mt-1 text-sm text-[var(--muted)]">{description}</p> : null}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ActionButton({
  children,
  tone = "primary",
  type = "button",
  disabled,
  onClick,
  title,
  ariaLabel,
}: {
  children: ReactNode;
  tone?: "primary" | "secondary" | "danger" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  title?: string;
  ariaLabel?: string;
}) {
  const styles = {
    primary: "border-[#0B5D3B] bg-[#0B5D3B] text-white hover:bg-[#094d31]",
    secondary: "border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100",
    danger: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
    ghost: "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]",
  }[tone];

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      aria-label={ariaLabel ?? title}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-medium transition ${styles} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {children}
    </button>
  );
}

export function TextField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  disabled,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="font-medium text-[var(--foreground)]">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100 disabled:bg-[var(--surface-muted)]"
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
}) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="font-medium text-[var(--foreground)]">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  rows = 4,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="font-medium text-[var(--foreground)]">{label}</span>
      <textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
      />
    </label>
  );
}

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "green" | "orange" | "red" | "neutral" | "blue";
}) {
  const toneStyles = {
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    orange: "border-orange-200 bg-orange-50 text-orange-700",
    red: "border-rose-200 bg-rose-50 text-rose-700",
    neutral: "border-slate-200 bg-slate-100 text-slate-700",
    blue: "border-sky-200 bg-sky-50 text-sky-700",
  }[tone];

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${toneStyles}`}>{label}</span>;
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-[28px] border border-[var(--border)] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-5">
          <div>
            <h3 className="text-lg font-semibold text-[var(--foreground)]">{title}</h3>
            {description ? <p className="mt-1 text-sm text-[var(--muted)]">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-[var(--border)] p-2 text-[var(--muted)] transition hover:bg-[var(--surface-muted)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-3 border-t border-[var(--border)] px-6 py-4">{footer}</div> : null}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-2xl overflow-y-auto border-l border-[var(--border)] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-5">
          <div>
            <h3 className="text-lg font-semibold text-[var(--foreground)]">{title}</h3>
            {description ? <p className="mt-1 text-sm text-[var(--muted)]">{description}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-[var(--border)] p-2 text-[var(--muted)] transition hover:bg-[var(--surface-muted)]"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
