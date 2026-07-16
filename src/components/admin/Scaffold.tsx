"use client";

import Link from "next/link";
import { ReactNode } from "react";

export function PageScaffold({
  title,
  description,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  description?: string;
  breadcrumb: Array<{ label: string; href?: string }>;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="text-sm text-[var(--muted)]">
          {breadcrumb.map((b, i) => (
            <span key={b.label}>
              {b.href ? (
                <Link className="hover:underline" href={b.href}>
                  {b.label}
                </Link>
              ) : (
                <span>{b.label}</span>
              )}
              {i < breadcrumb.length - 1 ? <span className="mx-2">/</span> : null}
            </span>
          ))}
        </nav>
        {actions}
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">{title}</h1>
        {description ? <p className="max-w-3xl text-sm text-[var(--muted)]">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function Controls({
  onSearch,
}: {
  onSearch?: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <input
        className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
        placeholder="Search"
        onChange={(e) => onSearch?.(e.target.value)}
      />
      <select className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
        <option>Filter</option>
        <option>All</option>
        <option>Active</option>
        <option>Archived</option>
      </select>
    </div>
  );
}

export function TableShell({
  head,
  rows,
  loading,
  empty,
}: {
  head: string[];
  rows: Array<ReactNode[]>;
  loading?: boolean;
  empty?: string;
}) {
  if (loading) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="h-8 w-40 animate-pulse rounded bg-[var(--surface-strong)]" />
        <div className="mt-4 grid gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-[var(--surface-strong)]" />
          ))}
        </div>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-6 text-sm text-[var(--muted)]">
        {empty || "No data available"}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-card)]">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i} className="border-t border-[var(--border)] transition hover:bg-[var(--surface-muted)]/70">
              {cells.map((c, ci) => (
                <td key={ci} className="px-4 py-3 text-[var(--foreground)]">
                  {renderTableCell(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-sm text-[var(--muted)]">
        <span>Page 1</span>
        <div className="flex gap-2">
          <button className="rounded-2xl border border-[var(--border)] px-3 py-1">Prev</button>
          <button className="rounded-2xl border border-[var(--border)] px-3 py-1">Next</button>
        </div>
      </div>
    </div>
  );
}

function renderTableCell(value: ReactNode) {
  if (typeof value !== "string") {
    return value;
  }

  const normalized = value.trim().toUpperCase();
  const statusStyles: Record<string, string> = {
    SUCCESS: "border-emerald-200 bg-emerald-50 text-emerald-700",
    COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-700",
    VERIFIED: "border-emerald-200 bg-emerald-50 text-emerald-700",
    ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-700",
    GREEN: "border-emerald-200 bg-emerald-50 text-emerald-700",
    PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
    APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-700",
    PENDING: "border-orange-200 bg-orange-50 text-orange-700",
    OPEN: "border-orange-200 bg-orange-50 text-orange-700",
    AMBER: "border-orange-200 bg-orange-50 text-orange-700",
    IN_PROGRESS: "border-orange-200 bg-orange-50 text-orange-700",
    REVIEW: "border-orange-200 bg-orange-50 text-orange-700",
    DRAFT: "border-slate-200 bg-slate-100 text-slate-700",
    ARCHIVED: "border-slate-200 bg-slate-100 text-slate-700",
    READ: "border-slate-200 bg-slate-100 text-slate-700",
    OVERDUE: "border-rose-200 bg-rose-50 text-rose-700",
    FAILED: "border-rose-200 bg-rose-50 text-rose-700",
    REJECTED: "border-rose-200 bg-rose-50 text-rose-700",
    RED: "border-rose-200 bg-rose-50 text-rose-700",
    UNREAD: "border-violet-200 bg-violet-50 text-violet-700",
  };

  const style = statusStyles[normalized];
  if (!style) {
    return value;
  }

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}>
      {value}
    </span>
  );
}
