"use client";

import { useEffect, useMemo, useState } from "react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  apiFetch,
  formatCurrency,
  formatNumber,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { Activity, AlertTriangle, Bell, Brain, Building2, Receipt, ShieldCheck, Truck, Wallet } from "lucide-react";
import { Panel, StatCard } from "@/components/admin/Workflow";

type Notification = { id: string; title: string; message: string; createdAt: string; readAt?: string | null };
type Facility = { id: string; name: string; code: string; status: string; createdAt: string; outstandingBalance?: number | null };
type Collection = { id: string; collectionTime: string; weightKg: number; facility?: { name: string } | null };
type Invoice = { id: string; amountDue: number; dueDate: string; status: string; facility?: { name: string } | null };
type Payment = { id: string; amount: number; paymentDate: string; status: string };
type Approval = { id: string; status: string; type: string; facility?: { name: string } | null };
type MissedCollection = { facilityName: string; daysSinceCollection: number };
type RiskFacility = { facilityName: string; deviation: number; riskLevel: string };
type OverduePayment = { facilityName: string; invoiceNo: string; dueDate: string };

export default function AdminDashboardPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const referenceDate = useMemo(() => new Date(), []);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [missedCollections, setMissedCollections] = useState<MissedCollection[]>([]);
  const [overdueInvoices, setOverdueInvoices] = useState<OverduePayment[]>([]);
  const [riskFacilities, setRiskFacilities] = useState<RiskFacility[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) return;
      setLoading(true);
      try {
        const [facilities, collections, invoices, payments, approvals, notes, missed, overdue, risks] = await Promise.all([
          apiFetch<Facility[]>("/facilities", undefined, session.accessToken),
          apiFetch<Collection[]>("/collections", undefined, session.accessToken),
          apiFetch<Invoice[]>("/invoices", undefined, session.accessToken),
          apiFetch<Payment[]>("/payments", undefined, session.accessToken),
          apiFetch<Approval[]>("/approvals", undefined, session.accessToken),
          apiFetch<Notification[]>(`/notifications?userId=${session.user.id}`, undefined, session.accessToken),
          apiFetch<MissedCollection[]>("/ai/missing-collections", undefined, session.accessToken),
          apiFetch<OverduePayment[]>("/ai/payment-monitoring", undefined, session.accessToken),
          apiFetch<RiskFacility[]>("/ai/risk-detection", undefined, session.accessToken),
        ]);
        if (!mounted) return;
        setFacilities(facilities);
        setCollections(collections);
        setInvoices(invoices);
        setPayments(payments);
        setApprovals(approvals);
        setNotifications(notes);
        setMissedCollections(missed);
        setOverdueInvoices(overdue);
        setRiskFacilities(risks);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void run();
    return () => {
      mounted = false;
    };
  }, [session]);

  const unread = notifications.filter((n) => !n.readAt).length;
  const now = referenceDate;
  const totalKgToday = collections
    .filter((collection) => new Date(collection.collectionTime).toDateString() === now.toDateString())
    .reduce((sum, collection) => sum + Number(collection.weightKg), 0);
  const totalKgThisMonth = collections
    .filter((collection) => {
      const date = new Date(collection.collectionTime);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    })
    .reduce((sum, collection) => sum + Number(collection.weightKg), 0);
  const revenueThisMonth = payments
    .filter((payment) => {
      const date = new Date(payment.paymentDate);
      return payment.status === "VERIFIED" && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    })
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const revenueThisYear = payments
    .filter((payment) => payment.status === "VERIFIED" && new Date(payment.paymentDate).getFullYear() === now.getFullYear())
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  const outstandingInvoices = invoices
    .filter((invoice) => invoice.status !== "PAID")
    .reduce((sum, invoice) => sum + Number(invoice.amountDue), 0);
  const pendingApprovals = approvals.filter((approval) => approval.status === "PENDING_APPROVAL").length;
  const dueForRenewal = facilities.filter((facility) => {
    const createdAt = new Date(facility.createdAt);
    return (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24) >= 330;
  });

  return (
    <PageScaffold
      title="Executive Command Center"
      description="A focused admin dashboard for KPIs, color-coded operational trends, AI recommendations, recent activity, and notifications."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Dashboard" }]}
      actions={null}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
        <StatCard label="Total Facilities" value={String(facilities.length)} tone="green" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label="Active Facilities" value={String(facilities.filter((facility) => facility.status === "ACTIVE").length)} tone="neutral" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="Total KG This Month" value={formatNumber(totalKgThisMonth)} tone="green" icon={<Truck className="h-4 w-4" />} />
        <StatCard label="Total KG Today" value={formatNumber(totalKgToday)} tone="orange" icon={<Truck className="h-4 w-4" />} />
        <StatCard label="Outstanding Invoices" value={formatCurrency(outstandingInvoices)} tone="red" icon={<Receipt className="h-4 w-4" />} />
        <StatCard label="Revenue This Month" value={formatCurrency(revenueThisMonth)} tone="green" icon={<Wallet className="h-4 w-4" />} />
        <StatCard label="Revenue This Year" value={formatCurrency(revenueThisYear)} tone="neutral" icon={<Wallet className="h-4 w-4" />} />
        <StatCard label="Pending Approvals" value={String(pendingApprovals)} tone="orange" icon={<Bell className="h-4 w-4" />} />
        <StatCard label="Unread Alerts" value={String(unread)} tone="red" icon={<Bell className="h-4 w-4" />} />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Executive Trend Snapshot" description="White-surface operational cards with green, orange, and red emphasis.">
          <ul className="grid gap-3 sm:grid-cols-3 text-sm text-[var(--muted)]">
            <li className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4">
              <div className="font-medium text-[var(--foreground)]">Collections</div>
              <div className="mt-1">{collections.length}</div>
            </li>
            <li className="rounded-2xl border border-orange-100 bg-gradient-to-br from-orange-50 to-white p-4">
              <div className="font-medium text-[var(--foreground)]">Invoices</div>
              <div className="mt-1">{invoices.length}</div>
            </li>
            <li className="rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 to-white p-4">
              <div className="font-medium text-[var(--foreground)]">Payments</div>
              <div className="mt-1">{payments.length}</div>
            </li>
          </ul>
        </Panel>
        <Panel title="AI Intelligence Panel" description="Facilities with overdue invoices, missed collections, unusual drops, and renewals due.">
          <div className="space-y-3 text-sm">
            {overdueInvoices.slice(0, 2).map((item) => (
              <AiAlert
                key={item.invoiceNo}
                title="Overdue Invoice"
                detail={`${item.facilityName} is overdue on ${item.invoiceNo}.`}
                tone="red"
              />
            ))}
            {missedCollections.slice(0, 2).map((item) => (
              <AiAlert
                key={item.facilityName}
                title="Missed Collection"
                detail={`${item.facilityName} has not been collected for ${item.daysSinceCollection} days.`}
                tone="orange"
              />
            ))}
            {riskFacilities.slice(0, 2).map((item) => (
              <AiAlert
                key={item.facilityName}
                title="Unusual Collection Drop"
                detail={`${item.facilityName} shows ${(item.deviation * 100).toFixed(0)}% deviation with ${item.riskLevel.toLowerCase()} risk.`}
                tone="green"
              />
            ))}
            {dueForRenewal.slice(0, 2).map((item) => (
              <AiAlert
                key={item.id}
                title="Facility Due For Renewal"
                detail={`${item.name} is approaching annual renewal review.`}
                tone="orange"
              />
            ))}
            {!overdueInvoices.length && !missedCollections.length && !riskFacilities.length && !dueForRenewal.length ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-5 text-[var(--muted)]">
                No high priority AI alerts.
              </div>
            ) : null}
          </div>
        </Panel>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel title="Recent Activity" description="Latest collection and finance activity.">
          <div className="text-sm text-[var(--muted)]">
            {collections.slice(0, 5).map((item) => (
              <div key={item.id} className="mb-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="font-medium text-[var(--foreground)]">{item.facility?.name ?? "Facility"} collection</div>
                <div className="mt-1">{formatNumber(item.weightKg)} KG recorded on {formatDateTime(item.collectionTime)}</div>
              </div>
            ))}
            {!collections.length ? "No recent operations available." : null}
          </div>
        </Panel>
        <Panel title="Notifications" description="Unread operational alerts.">
          <div className="space-y-3">
            {notifications.slice(0, 6).map((n) => (
              <div key={n.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
                <div className="font-medium text-[var(--foreground)]">{n.title}</div>
                <div className="mt-1 text-[var(--muted)]">{n.message}</div>
                <div className="mt-1 text-xs text-[var(--muted)]">{formatDateTime(n.createdAt)}</div>
              </div>
            ))}
            {!notifications.length ? <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-5 text-[var(--muted)]">No notifications.</div> : null}
          </div>
        </Panel>
      </section>
    </PageScaffold>
  );
}

function AiAlert({
  title,
  detail,
  tone,
}: {
  title: string;
  detail: string;
  tone: "green" | "orange" | "red";
}) {
  const toneStyles = {
    green: "border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-white",
    orange: "border-orange-100 bg-gradient-to-r from-orange-50 via-white to-white",
    red: "border-rose-100 bg-gradient-to-r from-rose-50 via-white to-white",
  }[tone];

  return (
    <div className={`flex items-start justify-between rounded-2xl border p-4 ${toneStyles}`}>
      <div className="flex items-start gap-2 text-[var(--muted)]">
        <Brain className="mt-0.5 h-4 w-4 text-[#0B5D3B]" />
        <div>
          <div className="font-medium text-[var(--foreground)]">{title}</div>
          <div className="mt-1">{detail}</div>
        </div>
      </div>
      <AlertTriangle className="h-4 w-4 text-orange-500" />
    </div>
  );
}
