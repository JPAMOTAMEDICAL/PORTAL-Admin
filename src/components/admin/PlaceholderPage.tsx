"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, Filter, Plus, RefreshCw } from "lucide-react";
import { Controls, PageScaffold, TableShell } from "@/components/admin/Scaffold";

type Stat = {
  label: string;
  value: string;
  tone: "green" | "orange" | "red" | "neutral";
};

type PlaceholderPageProps = {
  title: string;
  description: string;
  breadcrumb: Array<{ label: string; href?: string }>;
  stats: Stat[];
  tableHead: string[];
  tableRows: string[][];
  empty: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
};

export function PlaceholderPage({
  title,
  description,
  breadcrumb,
  stats,
  tableHead,
  tableRows,
  empty,
  primaryAction,
  secondaryAction,
}: PlaceholderPageProps) {
  const [query, setQuery] = useState("");
  const filteredRows = useMemo(() => {
    if (!query.trim()) {
      return tableRows;
    }

    return tableRows.filter((row) =>
      row.join(" ").toLowerCase().includes(query.toLowerCase()),
    );
  }, [query, tableRows]);

  return (
    <PageScaffold
      title={title}
      description={description}
      breadcrumb={breadcrumb}
      actions={
        <div className="flex flex-wrap gap-2">
          {secondaryAction ? (
            <Link
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
              href={secondaryAction.href}
            >
              <RefreshCw className="h-4 w-4" />
              <span>{secondaryAction.label}</span>
            </Link>
          ) : null}
          {primaryAction ? (
            <Link
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#08482e]"
              href={primaryAction.href}
            >
              <Plus className="h-4 w-4" />
              <span>{primaryAction.label}</span>
            </Link>
          ) : null}
        </div>
      }
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium text-[var(--muted)]">
          <Filter className="h-4 w-4" />
          <span>Search, filter, and pagination shell</span>
        </div>
        <Controls onSearch={setQuery} />
        <div className="mt-4">
          <TableShell
            empty={empty}
            head={tableHead}
            rows={filteredRows}
          />
        </div>
      </div>
    </PageScaffold>
  );
}

function StatCard({ label, value, tone }: Stat) {
  const styles = {
    green: "border-emerald-100 bg-gradient-to-br from-emerald-50 to-white",
    orange: "border-orange-100 bg-gradient-to-br from-orange-50 to-white",
    red: "border-rose-100 bg-gradient-to-br from-rose-50 to-white",
    neutral: "border-slate-200 bg-gradient-to-br from-slate-50 to-white",
  }[tone];

  return (
    <article className={`rounded-[var(--radius-card)] border ${styles} p-5 shadow-[var(--shadow-card)]`}>
      <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
        <BarChart3 className="h-4 w-4 text-[var(--primary)]" />
        <span>{label}</span>
      </div>
      <div className="mt-2 text-3xl font-semibold text-[var(--foreground)]">{value}</div>
    </article>
  );
}
