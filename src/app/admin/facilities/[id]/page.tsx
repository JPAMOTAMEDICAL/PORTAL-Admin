"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, Mail, Printer, ReceiptText, ShieldCheck } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { ActionButton, Badge, Panel, StatCard } from "@/components/admin/Workflow";
import {
  apiFetch,
  buildPortalAssetUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import {
  downloadSimplePdf,
  printHtmlDocument,
  sendMail,
} from "@/lib/admin-workflows";

type Facility = {
  id: string;
  name: string;
  code: string;
  type: string;
  address: string;
  city?: string | null;
  state?: string | null;
  contactPerson: string;
  phone: string;
  email: string;
  logoUrl?: string | null;
  billingType: string;
  collectionFrequency: string;
  invoiceCycle?: string | null;
  ratePerKg?: number | null;
  fixedMonthlyRate?: number | null;
  outstandingBalance: number;
  status: string;
};

type Collection = {
  id: string;
  collectionTime: string;
  weightKg: number;
  wasteType: string;
  manifestNo: string;
  status: string;
};

type Invoice = {
  id: string;
  invoiceNo: string;
  dueDate: string;
  amountDue: number;
  status: string;
  createdAt: string;
};

type Payment = {
  id: string;
  reference: string;
  amount: number;
  paymentDate: string;
  method: string;
  status: string;
  receiptNumber?: string | null;
};

type Complaint = {
  id: string;
  reference: string;
  type: string;
  priority?: string | null;
  status: string;
  createdAt: string;
  resolutionNotes?: string | null;
};

type FacilityDocument = {
  id: string;
  type: "INVOICE" | "RECEIPT" | "PAYMENT_PROOF" | "COMPLAINT_EVIDENCE";
  title: string;
  fileName: string;
  detail: string;
  createdAt: string;
  status: string;
};

type Timeline = {
  collections: Collection[];
  visits: Array<{ id: string; purpose: string; createdAt: string; status: string }>;
  invoices: Invoice[];
};

type ServiceMonitoring = {
  slaScore: number;
  complianceRate: number;
  missedCollections: number;
  serviceStatus: string;
  lastCollectionDate: string;
};

export default function FacilityDetail({ params }: { params: { id: string } }) {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [facility, setFacility] = useState<Facility | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipts, setReceipts] = useState<Payment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [documents, setDocuments] = useState<FacilityDocument[]>([]);
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const referenceDate = useMemo(() => new Date(), []);
  const [serviceMonitoring, setServiceMonitoring] = useState<ServiceMonitoring | null>(null);

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [
          facilityResult,
          collectionsResult,
          invoicesResult,
          timelineResult,
          serviceMonitoringResult,
          paymentsResult,
          receiptsResult,
          complaintsResult,
          documentsResult,
        ] = await Promise.allSettled([
          apiFetch<Facility>(`/facilities/${params.id}`, undefined, session.accessToken),
          apiFetch<Collection[]>(`/collections?facilityId=${params.id}`, undefined, session.accessToken),
          apiFetch<Invoice[]>(`/invoices?facilityId=${params.id}`, undefined, session.accessToken),
          apiFetch<Timeline>(`/facilities/${params.id}/timeline`, undefined, session.accessToken),
          apiFetch<ServiceMonitoring>(`/facilities/${params.id}/service-monitoring`, undefined, session.accessToken),
          apiFetch<Payment[]>(`/payments?facilityId=${params.id}`, undefined, session.accessToken),
          apiFetch<Payment[]>(`/payments/receipts?facilityId=${params.id}`, undefined, session.accessToken),
          apiFetch<Complaint[]>(`/complaints?facilityId=${params.id}`, undefined, session.accessToken),
          apiFetch<FacilityDocument[]>(`/documents?facilityId=${params.id}`, undefined, session.accessToken),
        ]);
        if (!mounted) {
          return;
        }
        if (facilityResult.status === "fulfilled") {
          setFacility(facilityResult.value);
        } else {
          throw facilityResult.reason;
        }

        setCollections(
          collectionsResult.status === "fulfilled" ? collectionsResult.value : [],
        );
        setInvoices(
          invoicesResult.status === "fulfilled" ? invoicesResult.value : [],
        );
        setTimeline(
          timelineResult.status === "fulfilled" ? timelineResult.value : null,
        );
        setServiceMonitoring(
          serviceMonitoringResult.status === "fulfilled"
            ? serviceMonitoringResult.value
            : null,
        );
        setPayments(
          paymentsResult.status === "fulfilled" ? paymentsResult.value : [],
        );
        setReceipts(
          receiptsResult.status === "fulfilled" ? receiptsResult.value : [],
        );
        setComplaints(
          complaintsResult.status === "fulfilled" ? complaintsResult.value : [],
        );
        setDocuments(
          documentsResult.status === "fulfilled" ? documentsResult.value : [],
        );

        const partialFailures = [
          collectionsResult,
          invoicesResult,
          timelineResult,
          serviceMonitoringResult,
          paymentsResult,
          receiptsResult,
          complaintsResult,
          documentsResult,
        ].filter((result) => result.status === "rejected");

        if (partialFailures.length) {
          setError("Some facility activity records could not be loaded, but core profile data is available.");
        }
      } catch (caught) {
        if (mounted) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load the selected facility profile.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void run();
    return () => {
      mounted = false;
    };
  }, [params.id, session]);

  const dailyKg = collections
    .filter((item) => new Date(item.collectionTime).toDateString() === referenceDate.toDateString())
    .reduce((sum, item) => sum + Number(item.weightKg), 0);
  const weeklyKg = collections
    .filter((item) => referenceDate.getTime() - new Date(item.collectionTime).getTime() <= 7 * 24 * 60 * 60 * 1000)
    .reduce((sum, item) => sum + Number(item.weightKg), 0);
  const monthlyKg = collections
    .filter((item) => {
      const date = new Date(item.collectionTime);
      return date.getMonth() === referenceDate.getMonth() && date.getFullYear() === referenceDate.getFullYear();
    })
    .reduce((sum, item) => sum + Number(item.weightKg), 0);

  const complaintCount = complaints.length;
  const documentCount = documents.length;

  function downloadInvoice(invoice: Invoice) {
    downloadSimplePdf(
      `Invoice ${invoice.invoiceNo}`,
      [
        `Facility: ${facility?.name ?? "Facility"}`,
        `Invoice No: ${invoice.invoiceNo}`,
        `Amount: ${formatCurrency(invoice.amountDue)}`,
        `Due Date: ${formatDate(invoice.dueDate)}`,
        `Status: ${invoice.status}`,
      ],
      `${invoice.invoiceNo}.pdf`,
    );
  }

  function printInvoice(invoice: Invoice) {
    printHtmlDocument(
      `Invoice ${invoice.invoiceNo}`,
      `
      <h1>Invoice ${invoice.invoiceNo}</h1>
      <p class="muted">${facility?.name ?? ""} • ${facility?.code ?? ""}</p>
      <div class="grid">
        <div class="card"><strong>Amount</strong><br/>${formatCurrency(invoice.amountDue)}</div>
        <div class="card"><strong>Due Date</strong><br/>${formatDate(invoice.dueDate)}</div>
      </div>
      <table>
        <tr><th>Status</th><td>${invoice.status}</td></tr>
        <tr><th>Generated</th><td>${formatDate(invoice.createdAt)}</td></tr>
      </table>
      `,
    );
  }

  function emailInvoice(invoice: Invoice) {
    sendMail(
      `Invoice ${invoice.invoiceNo}`,
      `Dear ${facility?.contactPerson ?? "Client"}, please find invoice ${invoice.invoiceNo} valued at ${formatCurrency(invoice.amountDue)} due on ${formatDate(invoice.dueDate)}.`,
    );
  }

  function downloadFacilityReport() {
    downloadSimplePdf(
      `${facility?.name ?? "Facility"} Full Report`,
      [
        `Facility: ${facility?.name ?? "N/A"}`,
        `Code: ${facility?.code ?? "N/A"}`,
        `Outstanding Balance: ${formatCurrency(facility?.outstandingBalance)}`,
        `Daily KG: ${dailyKg}`,
        `Weekly KG: ${weeklyKg}`,
        `Monthly KG: ${monthlyKg}`,
        `Collection Records: ${collections.length}`,
        `Invoice Records: ${invoices.length}`,
      ],
      `${facility?.code ?? "facility"}-report.pdf`,
    );
  }

  function printFacilityReport() {
    printHtmlDocument(
      `${facility?.name ?? "Facility"} Report`,
      `
      <h1>${facility?.name ?? "Facility Report"}</h1>
      <p class="muted">${facility?.code ?? ""}</p>
      <div class="grid">
        <div class="card"><strong>Current Balance</strong><br/>${formatCurrency(facility?.outstandingBalance)}</div>
        <div class="card"><strong>Monthly KG</strong><br/>${monthlyKg}</div>
      </div>
      `,
    );
  }

  return (
    <PageScaffold
      title={facility ? `${facility.name} Profile` : "Facility Profile"}
      description="Operational facility record covering profile, billing, collections, invoices, and compliance status."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Facilities", href: "/admin/facilities" },
        { label: facility?.code ?? "..." },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={downloadFacilityReport}>
            <ReceiptText className="h-4 w-4" />
            Download Report PDF
          </ActionButton>
          <ActionButton tone="secondary" onClick={printFacilityReport}>
            <Printer className="h-4 w-4" />
            Print Report
          </ActionButton>
        </div>
      }
    >
      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      ) : null}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current Balance" value={formatCurrency(facility?.outstandingBalance)} tone="red" icon={<ReceiptText className="h-4 w-4" />} />
        <StatCard label="Daily KG" value={String(dailyKg)} tone="green" icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Weekly KG" value={String(weeklyKg)} tone="orange" icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Monthly KG" value={String(monthlyKg)} tone="neutral" icon={<BarChart3 className="h-4 w-4" />} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Facility Information" description="Identity, location, and primary contact details.">
          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard label="Logo">
              {facility?.logoUrl ? (
                <img src={buildPortalAssetUrl(facility.logoUrl)} alt={facility.name} className="h-20 w-20 rounded-2xl border border-[var(--border)] object-cover" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-orange-50 text-[#0B5D3B]">
                  <Building2 className="h-8 w-8" />
                </div>
              )}
            </InfoCard>
            <InfoCard label="Status">
              <Badge
                label={facility?.status ?? "N/A"}
                tone={facility?.status === "ACTIVE" ? "green" : facility?.status === "PENDING" ? "orange" : "red"}
              />
            </InfoCard>
            <InfoCard label="Name">{facility?.name ?? "N/A"}</InfoCard>
            <InfoCard label="Code">{facility?.code ?? "N/A"}</InfoCard>
            <InfoCard label="Address">{facility?.address ?? "N/A"}</InfoCard>
            <InfoCard label="Location">{[facility?.city, facility?.state].filter(Boolean).join(", ") || "N/A"}</InfoCard>
            <InfoCard label="Contact Person">{facility?.contactPerson ?? "N/A"}</InfoCard>
            <InfoCard label="Phone">{facility?.phone ?? "N/A"}</InfoCard>
            <InfoCard label="Email">{facility?.email ?? "N/A"}</InfoCard>
            <InfoCard label="Collection Schedule">{formatEnumLabel(facility?.collectionFrequency)}</InfoCard>
          </div>
        </Panel>

        <Panel title="Billing Information" description="Pricing, balances, and service compliance.">
          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard label="Billing Type">{formatEnumLabel(facility?.billingType)}</InfoCard>
            <InfoCard label="Monthly Fixed Fee">{formatOptionalCurrency(facility?.fixedMonthlyRate)}</InfoCard>
            <InfoCard label="KG Rate">{facility?.ratePerKg == null ? "N/A" : `${formatCurrency(facility.ratePerKg)} / KG`}</InfoCard>
            <InfoCard label="Invoice Cycle">{facility?.invoiceCycle ?? "MONTHLY"}</InfoCard>
            <InfoCard label="Current Balance">{formatCurrency(facility?.outstandingBalance)}</InfoCard>
            <InfoCard label="Outstanding Balance">{formatCurrency(facility?.outstandingBalance)}</InfoCard>
            <InfoCard label="SLA Score">{serviceMonitoring ? `${serviceMonitoring.slaScore}%` : "N/A"}</InfoCard>
            <InfoCard label="Service Status">
              <Badge
                label={serviceMonitoring?.serviceStatus ?? "N/A"}
                tone={serviceMonitoring?.serviceStatus === "GREEN" ? "green" : serviceMonitoring?.serviceStatus === "AMBER" ? "orange" : "red"}
              />
            </InfoCard>
          </div>
        </Panel>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Panel title="Collection History" description="Live collection performance by day, week, and month.">
          <div className="mb-4 grid gap-4 md:grid-cols-3">
            <StatCard label="Daily" value={`${dailyKg} KG`} tone="green" />
            <StatCard label="Weekly" value={`${weeklyKg} KG`} tone="orange" />
            <StatCard label="Monthly" value={`${monthlyKg} KG`} tone="neutral" />
          </div>
          <TableShell
            head={["Manifest", "Collection Time", "Waste Type", "Weight", "Status"]}
            rows={collections.map((item) => [
              item.manifestNo,
              formatDateTime(item.collectionTime),
              item.wasteType,
              `${item.weightKg} KG`,
              item.status,
            ])}
            loading={loading}
            empty="No collection history yet."
          />
        </Panel>

        <Panel title="Facility Timeline" description="Recent visits, collections, and invoice activity.">
          <div className="space-y-3">
            {timeline?.collections.slice(0, 3).map((item) => (
              <TimelineRow
                key={item.id}
                title={`Collection ${item.manifestNo}`}
                description={`${item.wasteType} • ${item.weightKg} KG`}
                meta={formatDateTime(item.collectionTime)}
                tone="green"
              />
            ))}
            {timeline?.visits.slice(0, 3).map((item) => (
              <TimelineRow
                key={item.id}
                title={`Visit ${item.purpose.replaceAll("_", " ")}`}
                description={item.status}
                meta={formatDateTime(item.createdAt)}
                tone="orange"
              />
            ))}
            {timeline?.invoices.slice(0, 3).map((item) => (
              <TimelineRow
                key={item.id}
                title={`Invoice ${item.invoiceNo}`}
                description={formatCurrency(item.amountDue)}
                meta={formatDateTime(item.createdAt)}
                tone="blue"
              />
            ))}
            {!timeline?.collections.length && !timeline?.visits.length && !timeline?.invoices.length ? (
              <div className="text-sm text-[var(--muted)]">No timeline activity recorded yet.</div>
            ) : null}
          </div>
        </Panel>
      </section>

      <Panel title="Invoice History" description="View, print, download, and email facility invoices.">
        <TableShell
          head={["Invoice", "Due Date", "Amount", "Status", "Actions"]}
          rows={invoices.map((invoice) => [
            invoice.invoiceNo,
            formatDate(invoice.dueDate),
            formatCurrency(invoice.amountDue),
            invoice.status,
            <div key={invoice.id} className="flex flex-wrap gap-2">
              <ActionButton tone="ghost" onClick={() => downloadInvoice(invoice)}>
                Download Invoice PDF
              </ActionButton>
              <ActionButton tone="secondary" onClick={() => printInvoice(invoice)}>
                Print Invoice
              </ActionButton>
              <ActionButton tone="ghost" onClick={() => emailInvoice(invoice)}>
                <Mail className="h-4 w-4" />
                Email Invoice
              </ActionButton>
            </div>,
          ])}
          loading={loading}
          empty="No invoices yet."
        />
      </Panel>

      <section className="grid gap-6 xl:grid-cols-2">
        <Panel title="Receipts & Payment History" description="Verified payments, receipt numbers, and settlement trail for this facility.">
          <div className="mb-4 grid gap-4 md:grid-cols-3">
            <StatCard label="Payments" value={String(payments.length)} tone="green" />
            <StatCard label="Receipts" value={String(receipts.length)} tone="orange" />
            <StatCard label="Complaints" value={String(complaintCount)} tone="neutral" />
          </div>
          <TableShell
            head={["Reference", "Date", "Method", "Amount", "Status", "Receipt"]}
            rows={payments.map((payment) => [
              payment.reference,
              formatDateTime(payment.paymentDate),
              payment.method,
              formatCurrency(payment.amount),
              payment.status,
              payment.receiptNumber ?? "Pending",
            ])}
            loading={loading}
            empty="No payment history yet."
          />
        </Panel>

        <Panel title="Documents & Complaint History" description="Supporting documents, uploaded evidence, and complaint records linked to this facility.">
          <div className="mb-4 grid gap-4 md:grid-cols-3">
            <StatCard label="Documents" value={String(documentCount)} tone="green" />
            <StatCard label="Receipts" value={String(receipts.length)} tone="orange" />
            <StatCard label="Open Complaints" value={String(complaints.filter((item) => item.status !== "RESOLVED" && item.status !== "CLOSED").length)} tone="red" />
          </div>
          <TableShell
            head={["Type", "Title", "Created", "Status", "Detail"]}
            rows={documents.slice(0, 10).map((document) => [
              formatEnumLabel(document.type),
              document.title,
              formatDateTime(document.createdAt),
              document.status,
              document.detail,
            ])}
            loading={loading}
            empty="No linked documents yet."
          />
          <div className="mt-5">
            <TableShell
              head={["Complaint", "Type", "Priority", "Status", "Created"]}
              rows={complaints.map((complaint) => [
                complaint.reference,
                formatEnumLabel(complaint.type),
                complaint.priority ?? "Standard",
                complaint.status,
                formatDateTime(complaint.createdAt),
              ])}
              loading={loading}
              empty="No complaint history yet."
            />
          </div>
        </Panel>
      </section>
    </PageScaffold>
  );
}

function formatEnumLabel(value?: string | null) {
  if (!value) {
    return "N/A";
  }

  return value.replaceAll("_", " ");
}

function formatOptionalCurrency(value?: number | string | null) {
  if (value == null || value === "") {
    return "N/A";
  }

  return formatCurrency(value);
}

function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm text-[var(--foreground)]">{children}</div>
    </div>
  );
}

function TimelineRow({
  title,
  description,
  meta,
  tone,
}: {
  title: string;
  description: string;
  meta: string;
  tone: "green" | "orange" | "blue";
}) {
  const toneClass = {
    green: "bg-emerald-500",
    orange: "bg-orange-500",
    blue: "bg-sky-500",
  }[tone];

  return (
    <div className="flex gap-3 rounded-2xl border border-[var(--border)] p-4">
      <div className={`mt-1 h-3 w-3 rounded-full ${toneClass}`} />
      <div>
        <div className="font-medium text-[var(--foreground)]">{title}</div>
        <div className="text-sm text-[var(--muted)]">{description}</div>
        <div className="mt-1 text-xs text-[var(--muted)]">{meta}</div>
      </div>
    </div>
  );
}
