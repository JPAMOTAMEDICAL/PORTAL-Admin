"use client";

import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import { Panel, StatCard } from "@/components/admin/Workflow";

const ranges = [
  {
    title: "Daily Reports",
    href: "/admin/reports/daily",
    description: "Today’s collections, payments, complaints, and field activities.",
  },
  {
    title: "Weekly Reports",
    href: "/admin/reports/weekly",
    description: "Seven-day operational summary across finance and service delivery.",
  },
  {
    title: "Monthly Reports",
    href: "/admin/reports/monthly",
    description: "Month-end executive reporting with invoice and payment trends.",
  },
];

export default function ReportsHome() {
  return (
    <PageScaffold
      title="Reports Center"
      description="Choose a live reporting window and export operational or finance summaries directly from the database."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Reports" }]}
    >
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="Reports Home" value="Live" tone="green" />
        <StatCard label="Exports" value="PDF / Excel / Print" tone="orange" />
        <StatCard label="Source" value="Real Database" tone="neutral" />
      </section>

      <Panel
        title="Available Reports"
        description="Navigate to the report range you need. Each page includes KPIs, live tables, filters, and export actions."
      >
        <div className="grid gap-4 xl:grid-cols-3">
          {ranges.map((range) => (
            <Link
              key={range.href}
              href={range.href}
              className="rounded-[var(--radius-card)] border border-[var(--border)] bg-gradient-to-br from-white via-white to-emerald-50/40 p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-emerald-200"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)]">{range.title}</h3>
                  <p className="mt-2 text-sm text-[var(--muted)]">{range.description}</p>
                </div>
                <div className="rounded-2xl bg-white/90 p-2 text-[#0B5D3B] shadow-sm">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Panel>
    </PageScaffold>
  );
}
