"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FileSpreadsheet, History, Mail, Phone, RefreshCw } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Drawer,
  Panel,
  SelectField,
  StatCard,
} from "@/components/admin/Workflow";
import {
  downloadSimplePdf,
  sendMail,
} from "@/lib/admin-workflows";
import { apiFetch, formatCurrency, formatDateTime, loadSession, type Session } from "@/lib/portal";

type AccountSummary = {
  facilityId: string;
  facilityName: string;
  facilityCode?: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  outstandingAmount: number;
  openInvoices: number;
  totalPaid: number;
  lastPayment?: string | null;
  lastVisit?: string | null;
  riskLevel: string;
  followUpStatus: string;
};

type FinanceSummary = {
  totals: {
    facilities: number;
    outstandingAmount: number;
    openInvoices: number;
  };
  accounts: AccountSummary[];
};

export default function OutstandingBalancesPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("All");
  const [selectedAccount, setSelectedAccount] = useState<AccountSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<FinanceSummary>("/reports/finance-summary", undefined, session.accessToken);
      setSummary(data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load outstanding balances.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [refresh]);

  const rows = useMemo(() => {
    return (summary?.accounts ?? []).filter((account) => {
      const matchesSearch = account.facilityName.toLowerCase().includes(query.toLowerCase());
      const matchesRisk = riskFilter === "All" || account.riskLevel === riskFilter;
      return matchesSearch && matchesRisk;
    });
  }, [query, riskFilter, summary?.accounts]);

  function downloadStatement(account: AccountSummary) {
    downloadSimplePdf(
      `${account.facilityName} Statement`,
      [
        `Facility: ${account.facilityName}`,
        `Facility code: ${account.facilityCode ?? "Not provided"}`,
        `Outstanding: ${formatCurrency(account.outstandingAmount)}`,
        `Open Invoices: ${String(account.openInvoices)}`,
        `Last Payment: ${account.lastPayment ? formatDateTime(account.lastPayment) : "Not provided"}`,
        `Last Visit: ${account.lastVisit ? formatDateTime(account.lastVisit) : "Not provided"}`,
        `Risk Level: ${account.riskLevel}`,
      ],
      `${account.facilityName.replaceAll(" ", "-").toLowerCase()}-statement.pdf`,
    );
  }

  return (
    <PageScaffold
      title="Outstanding Balances"
      description="Manage debt recovery, account risk, and follow-up workflows from a single finance operations dashboard."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Outstanding Balances" },
      ]}
      actions={
        <ActionButton tone="ghost" onClick={() => void refresh()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </ActionButton>
      }
    >
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="Outstanding Exposure" value={formatCurrency(summary?.totals.outstandingAmount ?? 0)} tone="red" />
        <StatCard label="Open Invoices" value={String(summary?.totals.openInvoices ?? 0)} tone="orange" />
        <StatCard label="Facilities" value={String(summary?.totals.facilities ?? 0)} tone="neutral" />
      </section>

      <Panel
        title="Debt Management Dashboard"
        description="Filter by risk and open each facility account for statements, reminders, and collection history."
        actions={
          <div className="flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search facility"
              className="min-w-[240px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
            />
            <div className="min-w-[180px]">
              <SelectField
                label="Risk"
                value={riskFilter}
                onChange={setRiskFilter}
                options={[
                  { label: "All", value: "All" },
                  { label: "HIGH", value: "HIGH" },
                  { label: "MEDIUM", value: "MEDIUM" },
                  { label: "LOW", value: "LOW" },
                ]}
              />
            </div>
          </div>
        }
      >
        <TableShell
          head={["Facility", "Outstanding Amount", "Open Invoices", "Last Payment", "Last Visit", "Risk", "Follow-Up", "Actions"]}
          rows={rows.map((account) => [
            account.facilityName,
            formatCurrency(account.outstandingAmount),
            String(account.openInvoices),
            account.lastPayment ? formatDateTime(account.lastPayment) : "Not provided",
            account.lastVisit ? formatDateTime(account.lastVisit) : "Not provided",
            account.riskLevel,
            account.followUpStatus,
            <div key={account.facilityId} className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSelectedAccount(account)} className="text-sm font-medium text-[#0B5D3B] hover:underline">
                Open Account
              </button>
              <button
                type="button"
                onClick={() => {
                  if (account.phone) {
                    window.location.href = `tel:${account.phone}`;
                  }
                }}
                disabled={!account.phone}
                className="text-sm font-medium text-slate-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
              >
                Call Facility
              </button>
              <button
                type="button"
                onClick={() => {
                  if (account.email) {
                    window.location.href = `mailto:${account.email}?subject=${encodeURIComponent(
                      `${account.facilityName} outstanding statement`,
                    )}`;
                    return;
                  }

                  sendMail(
                    `${account.facilityName} outstanding statement`,
                    `Outstanding balance: ${formatCurrency(account.outstandingAmount)}\nOpen invoices: ${account.openInvoices}`,
                  );
                }}
                className="text-sm font-medium text-orange-600 hover:underline"
              >
                Send Reminder
              </button>
            </div>,
          ])}
          loading={loading}
          empty="No outstanding accounts match the active filters."
        />
      </Panel>

      <Drawer
        open={Boolean(selectedAccount)}
        title={selectedAccount ? `${selectedAccount.facilityName} account` : "Facility account"}
        description="Debt history, latest activity, and follow-up tools."
        onClose={() => setSelectedAccount(null)}
      >
        {selectedAccount ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <MiniTile label="Outstanding Amount" value={formatCurrency(selectedAccount.outstandingAmount)} />
              <MiniTile label="Open Invoices" value={String(selectedAccount.openInvoices)} />
              <MiniTile label="Last Payment" value={selectedAccount.lastPayment ? formatDateTime(selectedAccount.lastPayment) : "Not provided"} />
              <MiniTile label="Last Visit" value={selectedAccount.lastVisit ? formatDateTime(selectedAccount.lastVisit) : "Not provided"} />
              <MiniTile label="Finance Contact" value={selectedAccount.contactPerson || "Not provided"} />
              <MiniTile label="Contact Phone" value={selectedAccount.phone || "Not provided"} />
            </div>
            <div className="flex flex-wrap gap-3">
              <ActionButton onClick={() => downloadStatement(selectedAccount)}>
                <FileSpreadsheet className="h-4 w-4" />
                Generate Statement
              </ActionButton>
              <ActionButton tone="ghost" onClick={() => downloadStatement(selectedAccount)}>
                <History className="h-4 w-4" />
                View History
              </ActionButton>
              <ActionButton
                tone="ghost"
                onClick={() => {
                  if (selectedAccount.email) {
                    window.location.href = `mailto:${selectedAccount.email}?subject=${encodeURIComponent(
                      `${selectedAccount.facilityName} statement`,
                    )}`;
                    return;
                  }

                  sendMail(
                    `${selectedAccount.facilityName} statement`,
                    `Outstanding amount: ${formatCurrency(selectedAccount.outstandingAmount)}`,
                  );
                }}
              >
                <Mail className="h-4 w-4" />
                Email Statement
              </ActionButton>
              <ActionButton
                tone="ghost"
                onClick={() => {
                  if (selectedAccount.phone) {
                    window.location.href = `tel:${selectedAccount.phone}`;
                  }
                }}
                disabled={!selectedAccount.phone}
              >
                <Phone className="h-4 w-4" />
                Call Facility
              </ActionButton>
            </div>
          </div>
        ) : null}
      </Drawer>
    </PageScaffold>
  );
}

function MiniTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
