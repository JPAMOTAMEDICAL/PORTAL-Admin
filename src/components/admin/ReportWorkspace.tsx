"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";
import { Controls, PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { ActionButton, Panel, StatCard } from "@/components/admin/Workflow";
import {
  downloadWorkbook,
  downloadSimplePdf,
  printHtmlDocument,
} from "@/lib/admin-workflows";
import {
  apiFetch,
  formatCurrency,
  formatDate,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";

type ReportPayload = {
  range: string;
  generatedAt: string;
  since: string;
  until: string;
  totals: {
    totalCollectedKg: number;
    collections: number;
    visits: number;
    payments: number;
    invoices: number;
    complaints: number;
    totalPayments: number;
    totalInvoiced?: number;
    overdueInvoices?: number;
  };
  dailyRecords: Array<{
    hospital: string;
    date: string;
    time: string;
    kg: number;
    wasteType: string;
    collectionStaff: string;
    driver: string;
    vehicle: string;
    manifestNumber: string;
    invoiceNumber: string;
    paymentStatus: string;
    remarks: string;
  }>;
  weeklyRecords: Array<{
    hospital: string;
    totalKg: number;
    totalCollections: number;
    totalRevenue: number;
    outstandingBalance: number;
    trend: string;
  }>;
  monthlyRecords: Array<{
    hospital: string;
    totalKg: number;
    totalCollections: number;
    totalRevenue: number;
    totalPayments: number;
    outstandingBalance: number;
    complaints: number;
    lastCollectionDate: string | null;
  }>;
};

export function ReportWorkspace({
  title,
  range,
}: {
  title: string;
  range: "daily" | "weekly" | "monthly";
}) {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState(range === "daily" ? "date" : "revenue");
  const [filter, setFilter] = useState("All");

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = await apiFetch<ReportPayload>(
        `/reports/operational?range=${range}`,
        undefined,
        session.accessToken,
      );
      setReport(payload);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load report.");
    } finally {
      setLoading(false);
    }
  }, [range, session]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [refresh]);

  function downloadPdf() {
    if (!report) {
      return;
    }

    const lines = getExportRows(range, report, filteredRows).map((row) =>
      row.join(" | "),
    );
    downloadSimplePdf(
      `${title} Report`,
      [
        `Generated: ${formatDateTime(report.generatedAt)}`,
        `Window: ${formatDate(report.since)} to ${formatDate(report.until)}`,
        `Collected KG: ${String(report.totals.totalCollectedKg)}`,
        `Payments: ${formatCurrency(report.totals.totalPayments)}`,
        `Invoices: ${String(report.totals.invoices)}`,
        `Complaints: ${String(report.totals.complaints)}`,
        "",
        ...lines,
      ],
      `${range}-report.pdf`,
    );
  }

  async function downloadExcel() {
    if (!report) {
      return;
    }

    await downloadWorkbook(
      `${range}-report.xlsx`,
      `${title.replace(/\s+/g, " ")}`,
      getExportRows(range, report, filteredRows),
    );
  }

  function printReport() {
    if (!report) {
      return;
    }

    const table = buildPrintableTable(range, filteredRows);
    printHtmlDocument(
      `${title} Report`,
      `<h1>${title}</h1>
      <p class="muted">Generated ${formatDateTime(report.generatedAt)}</p>
      <p class="muted">Reporting window ${formatDate(report.since)} to ${formatDate(report.until)}</p>
      <div class="grid">
        <div class="card"><strong>Collected KG</strong><br />${report.totals.totalCollectedKg}</div>
        <div class="card"><strong>Payments</strong><br />${formatCurrency(report.totals.totalPayments)}</div>
        <div class="card"><strong>Invoices</strong><br />${report.totals.invoices}</div>
        <div class="card"><strong>Complaints</strong><br />${report.totals.complaints}</div>
      </div>
      ${table}`,
    );
  }

  const filteredRows = useMemo(() => {
    if (!report) {
      return [];
    }

    const rows =
      range === "daily"
        ? report.dailyRecords
        : range === "weekly"
          ? report.weeklyRecords
          : report.monthlyRecords;

    return [...rows]
      .filter((row) => {
        const haystack = Object.values(row).join(" ").toLowerCase();
        const matchesSearch = haystack.includes(search.toLowerCase());
        if (filter === "All") {
          return matchesSearch;
        }

        if ("paymentStatus" in row) {
          return matchesSearch && row.paymentStatus === filter;
        }

        if ("trend" in row) {
          return matchesSearch && row.trend === filter;
        }

        return matchesSearch;
      })
      .sort((left, right) => compareRows(left, right, sortBy));
  }, [filter, range, report, search, sortBy]);

  const tableHead = useMemo(() => {
    if (range === "daily") {
      return [
        "Hospital",
        "Date",
        "Time",
        "KG",
        "Waste Type",
        "Collection Staff",
        "Driver",
        "Vehicle",
        "Manifest Number",
        "Invoice Number",
        "Payment Status",
        "Remarks",
      ];
    }

    if (range === "weekly") {
      return [
        "Hospital",
        "Total KG",
        "Total Collections",
        "Total Revenue",
        "Outstanding Balance",
        "Trend",
      ];
    }

    return [
      "Hospital",
      "Total KG",
      "Total Collections",
      "Total Revenue",
      "Total Payments",
      "Outstanding Balance",
      "Complaints",
      "Last Collection",
    ];
  }, [range]);

  const tableRows = useMemo(() => {
    return filteredRows.map((row) => {
      if ("paymentStatus" in row) {
        return [
          row.hospital,
          formatDate(row.date),
          formatDateTime(row.time).split(", ").at(-1) ?? formatDateTime(row.time),
          String(row.kg),
          row.wasteType,
          row.collectionStaff,
          row.driver,
          row.vehicle,
          row.manifestNumber,
          row.invoiceNumber,
          row.paymentStatus,
          row.remarks,
        ];
      }

      if ("trend" in row) {
        return [
          row.hospital,
          String(row.totalKg),
          String(row.totalCollections),
          formatCurrency(row.totalRevenue),
          formatCurrency(row.outstandingBalance),
          row.trend,
        ];
      }

      return [
        row.hospital,
        String(row.totalKg),
        String(row.totalCollections),
        formatCurrency(row.totalRevenue),
        formatCurrency(row.totalPayments),
        formatCurrency(row.outstandingBalance),
        String(row.complaints),
        row.lastCollectionDate ? formatDate(row.lastCollectionDate) : "N/A",
      ];
    });
  }, [filteredRows]);

  const filterOptions = useMemo(() => {
    if (range === "daily") {
      return ["All", "PAID", "PENDING", "OVERDUE", "NOT_INVOICED"];
    }

    if (range === "weekly") {
      return ["All", "UP", "DOWN", "STABLE", "NEW_ACTIVITY"];
    }

    return ["All"];
  }, [range]);

  return (
    <PageScaffold
      title={title}
      description="Generate production reports directly from live collections, visits, invoices, payments, and complaint records."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Reports", href: "/admin/reports" },
        { label: title },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()} title="Reload the latest live report data">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          <ActionButton tone="ghost" onClick={downloadPdf} title="Export the current report table to PDF">
            <Download className="h-4 w-4" />
            Export PDF
          </ActionButton>
          <ActionButton tone="ghost" onClick={() => void downloadExcel()} title="Export the current report table to Excel">
            <Download className="h-4 w-4" />
            Export Excel
          </ActionButton>
          <ActionButton tone="ghost" onClick={printReport} title="Open a printer-friendly version of this report">
            <Printer className="h-4 w-4" />
            Print
          </ActionButton>
        </div>
      }
    >
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected KG" value={String(report?.totals.totalCollectedKg ?? 0)} tone="green" />
        <StatCard label="Payments" value={formatCurrency(report?.totals.totalPayments ?? 0)} tone="orange" />
        <StatCard label="Invoices" value={String(report?.totals.invoices ?? 0)} tone="neutral" />
        <StatCard label="Complaints" value={String(report?.totals.complaints ?? 0)} tone="red" />
      </section>

      <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_220px]">
        <Controls onSearch={setSearch} />
        <select
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          {filterOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <select
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
        >
          {getSortOptions(range).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel
          title="Summary"
          description={`Reporting window: ${formatDate(report?.since)} to ${formatDate(report?.until)}`}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <MiniMetric label="Collections" value={String(report?.totals.collections ?? 0)} />
            <MiniMetric label="Visits" value={String(report?.totals.visits ?? 0)} />
            <MiniMetric label="Payments" value={String(report?.totals.payments ?? 0)} />
            <MiniMetric label="Overdue Invoices" value={String(report?.totals.overdueInvoices ?? 0)} />
          </div>
        </Panel>

        <Panel
          title={range === "daily" ? "Daily Activity" : range === "weekly" ? "Weekly Aggregation" : "Monthly Statistics"}
          description={
            range === "daily"
              ? "Detailed operational rows grouped by hospital, manifest, invoice, vehicle, and payment state."
              : range === "weekly"
                ? "Merged weekly performance per hospital with revenue, outstanding balance, and collection trend."
                : "Aggregated monthly hospital performance with revenue, payments, complaints, and last collection date."
          }
        >
          <TableShell
            head={tableHead}
            rows={tableRows}
            loading={loading}
            empty="No report records are available for the selected range."
          />
        </Panel>
      </section>
    </PageScaffold>
  );
}

function getSortOptions(range: "daily" | "weekly" | "monthly") {
  if (range === "daily") {
    return [
      { label: "Newest first", value: "date" },
      { label: "Highest KG", value: "kg" },
      { label: "Hospital", value: "hospital" },
    ];
  }

  if (range === "weekly") {
    return [
      { label: "Highest revenue", value: "revenue" },
      { label: "Highest KG", value: "kg" },
      { label: "Hospital", value: "hospital" },
    ];
  }

  return [
    { label: "Highest revenue", value: "revenue" },
    { label: "Highest payments", value: "payments" },
    { label: "Hospital", value: "hospital" },
  ];
}

function compareRows(left: Record<string, unknown>, right: Record<string, unknown>, sortBy: string) {
  if (sortBy === "hospital") {
    return String(left.hospital).localeCompare(String(right.hospital));
  }

  const leftValue = Number(left[sortBy] ?? left.totalRevenue ?? 0);
  const rightValue = Number(right[sortBy] ?? right.totalRevenue ?? 0);

  if (sortBy === "date") {
    return new Date(String(right.date ?? 0)).getTime() - new Date(String(left.date ?? 0)).getTime();
  }

  return rightValue - leftValue;
}

function getExportRows(
  range: "daily" | "weekly" | "monthly",
  report: ReportPayload,
  rows: Array<Record<string, unknown>>,
) {
  const summary = [
    ["Report", range],
    ["Generated At", formatDateTime(report.generatedAt)],
    ["Window Start", formatDate(report.since)],
    ["Window End", formatDate(report.until)],
    ["Collected KG", String(report.totals.totalCollectedKg)],
    ["Payments", formatCurrency(report.totals.totalPayments)],
    ["Invoices", String(report.totals.invoices)],
    ["Complaints", String(report.totals.complaints)],
    [""],
  ];

  if (range === "daily") {
    return [
      ...summary,
      [
        "Hospital",
        "Date",
        "Time",
        "KG",
        "Waste Type",
        "Collection Staff",
        "Driver",
        "Vehicle",
        "Manifest Number",
        "Invoice Number",
        "Payment Status",
        "Remarks",
      ],
      ...rows.map((row) => [
        String(row.hospital),
        formatDate(String(row.date)),
        formatDateTime(String(row.time)).split(", ").at(-1) ?? formatDateTime(String(row.time)),
        String(row.kg),
        String(row.wasteType),
        String(row.collectionStaff),
        String(row.driver),
        String(row.vehicle),
        String(row.manifestNumber),
        String(row.invoiceNumber),
        String(row.paymentStatus),
        String(row.remarks),
      ]),
    ];
  }

  if (range === "weekly") {
    return [
      ...summary,
      ["Hospital", "Total KG", "Total Collections", "Total Revenue", "Outstanding Balance", "Trend"],
      ...rows.map((row) => [
        String(row.hospital),
        String(row.totalKg),
        String(row.totalCollections),
        String(row.totalRevenue),
        String(row.outstandingBalance),
        String(row.trend),
      ]),
    ];
  }

  return [
    ...summary,
    ["Hospital", "Total KG", "Total Collections", "Total Revenue", "Total Payments", "Outstanding Balance", "Complaints", "Last Collection"],
    ...rows.map((row) => [
      String(row.hospital),
      String(row.totalKg),
      String(row.totalCollections),
      String(row.totalRevenue),
      String(row.totalPayments),
      String(row.outstandingBalance),
      String(row.complaints),
      row.lastCollectionDate ? formatDate(String(row.lastCollectionDate)) : "N/A",
    ]),
  ];
}

function buildPrintableTable(range: "daily" | "weekly" | "monthly", rows: Array<Record<string, unknown>>) {
  const headers =
    range === "daily"
      ? ["Hospital", "Date", "Time", "KG", "Waste Type", "Collection Staff", "Driver", "Vehicle", "Manifest Number", "Invoice Number", "Payment Status", "Remarks"]
      : range === "weekly"
        ? ["Hospital", "Total KG", "Total Collections", "Total Revenue", "Outstanding Balance", "Trend"]
        : ["Hospital", "Total KG", "Total Collections", "Total Revenue", "Total Payments", "Outstanding Balance", "Complaints", "Last Collection"];

  const body = rows
    .map((row) => {
      const values =
        range === "daily"
          ? [
              String(row.hospital),
              formatDate(String(row.date)),
              formatDateTime(String(row.time)).split(", ").at(-1) ?? formatDateTime(String(row.time)),
              String(row.kg),
              String(row.wasteType),
              String(row.collectionStaff),
              String(row.driver),
              String(row.vehicle),
              String(row.manifestNumber),
              String(row.invoiceNumber),
              String(row.paymentStatus),
              String(row.remarks),
            ]
          : range === "weekly"
            ? [
                String(row.hospital),
                String(row.totalKg),
                String(row.totalCollections),
                formatCurrency(Number(row.totalRevenue)),
                formatCurrency(Number(row.outstandingBalance)),
                String(row.trend),
              ]
            : [
                String(row.hospital),
                String(row.totalKg),
                String(row.totalCollections),
                formatCurrency(Number(row.totalRevenue)),
                formatCurrency(Number(row.totalPayments)),
                formatCurrency(Number(row.outstandingBalance)),
                String(row.complaints),
                row.lastCollectionDate ? formatDate(String(row.lastCollectionDate)) : "N/A",
              ];

      return `<tr>${values.map((value) => `<td>${value}</td>`).join("")}</tr>`;
    })
    .join("");

  return `<table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
