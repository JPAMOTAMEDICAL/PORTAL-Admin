"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { ActionButton, Panel, StatCard } from "@/components/admin/Workflow";
import { apiFetch, loadSession, type Session } from "@/lib/portal";

type MissingCollectionInsight = {
  facilityId: string;
  facilityName: string;
  daysSinceCollection: number;
  threshold: number;
  status: string;
};

type MissingInvoiceInsight = {
  facilityId: string;
  facilityName: string;
  issue: string;
};

type OverduePaymentInsight = {
  invoiceId: string;
  invoiceNo: string;
  facilityName: string;
  amountDue: number;
  dueDate: string;
};

type RiskInsight = {
  facilityId: string;
  facilityName: string;
  predictedWeight: number;
  currentWeight: number;
  deviation: number;
  riskLevel: string;
};

export default function AiCenterPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missingCollections, setMissingCollections] = useState<MissingCollectionInsight[]>([]);
  const [missingInvoices, setMissingInvoices] = useState<MissingInvoiceInsight[]>([]);
  const [overduePayments, setOverduePayments] = useState<OverduePaymentInsight[]>([]);
  const [riskFacilities, setRiskFacilities] = useState<RiskInsight[]>([]);

  useEffect(() => {
    let active = true;

    async function loadInsights() {
      if (!session) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [missingCollectionsResult, missingInvoicesResult, overduePaymentsResult, riskFacilitiesResult] =
          await Promise.all([
            apiFetch<MissingCollectionInsight[]>("/ai/missing-collections", undefined, session.accessToken),
            apiFetch<MissingInvoiceInsight[]>("/ai/invoice-monitoring", undefined, session.accessToken),
            apiFetch<OverduePaymentInsight[]>("/ai/payment-monitoring", undefined, session.accessToken),
            apiFetch<RiskInsight[]>("/ai/risk-detection", undefined, session.accessToken),
          ]);

        if (!active) {
          return;
        }

        setMissingCollections(missingCollectionsResult);
        setMissingInvoices(missingInvoicesResult);
        setOverduePayments(overduePaymentsResult);
        setRiskFacilities(riskFacilitiesResult);
      } catch (caught) {
        if (!active) {
          return;
        }

        setError(caught instanceof Error ? caught.message : "Unable to load AI insights.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadInsights();
    return () => {
      active = false;
    };
  }, [session]);

  const totalInsights =
    missingCollections.length +
    missingInvoices.length +
    overduePayments.length +
    riskFacilities.length;

  return (
    <PageScaffold
      title="AI Center"
      description="Review live operational signals generated from facility collections, invoices, payments, and service history."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "AI Center" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/reports">
            <ActionButton tone="ghost">Open Reports</ActionButton>
          </Link>
          <Link href="/admin/service-monitoring">
            <ActionButton tone="secondary">Service Monitoring</ActionButton>
          </Link>
        </div>
      }
    >
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Live Insights" value={String(totalInsights)} tone="green" />
        <StatCard label="Collection Risks" value={String(missingCollections.length)} tone="orange" />
        <StatCard label="Invoice Gaps" value={String(missingInvoices.length)} tone="red" />
        <StatCard label="Payment Alerts" value={String(overduePayments.length)} tone="neutral" />
      </section>

      <Panel title="Risk Facilities" description="Facilities with unusual collection variance based on recent collection history.">
        <TableShell
          head={["Facility", "Predicted KG", "Current KG", "Deviation", "Risk"]}
          rows={riskFacilities.map((item) => [
            item.facilityName,
            item.predictedWeight.toFixed(2),
            item.currentWeight.toFixed(2),
            `${(item.deviation * 100).toFixed(1)}%`,
            item.riskLevel,
          ])}
          loading={loading}
          empty="No insights available yet."
        />
      </Panel>

      <section className="grid gap-6 xl:grid-cols-2">
        <Panel title="Missing Collections" description="Facilities that have gone beyond their expected collection window.">
          <TableShell
            head={["Facility", "Days Since Collection", "Threshold", "Status"]}
            rows={missingCollections.map((item) => [
              item.facilityName,
              String(item.daysSinceCollection),
              String(item.threshold),
              item.status,
            ])}
            loading={loading}
            empty="No insights available yet."
          />
        </Panel>

        <Panel title="Missing Invoices" description="Facilities without a current-period invoice in the live database.">
          <TableShell
            head={["Facility", "Issue"]}
            rows={missingInvoices.map((item) => [
              item.facilityName,
              item.issue.replaceAll("_", " "),
            ])}
            loading={loading}
            empty="No insights available yet."
          />
        </Panel>
      </section>

      <Panel title="Overdue Payments" description="Invoices that are due or overdue and still awaiting settlement.">
        <TableShell
          head={["Invoice", "Facility", "Amount Due", "Due Date"]}
          rows={overduePayments.map((item) => [
            item.invoiceNo,
            item.facilityName,
            item.amountDue.toLocaleString("en-NG", { style: "currency", currency: "NGN" }),
            new Date(item.dueDate).toLocaleDateString("en-NG"),
          ])}
          loading={loading}
          empty="No insights available yet."
        />
      </Panel>
    </PageScaffold>
  );
}
