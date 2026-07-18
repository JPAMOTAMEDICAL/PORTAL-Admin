"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { BarChart3, Building2, Mail, Printer, ReceiptText } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { ActionButton, Badge, Modal, Panel, StatCard } from "@/components/admin/Workflow";
import {
  apiFetch,
  buildPortalAssetUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { downloadSimplePdf, printHtmlDocument, sendMail } from "@/lib/admin-workflows";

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

type FinancialAction =
  | "ADD_OUTSTANDING_BALANCE"
  | "GENERATE_INVOICE"
  | "ADJUST_BALANCE"
  | "WRITE_OFF";

type FinancialActionResult = {
  balanceBefore: number;
  balanceAfter: number;
  performedBy: string;
  performedAt: string;
  invoice?: {
    id: string;
    invoiceNo: string;
  } | null;
};

const EMPTY_VALUE = "Not provided";

export default function FacilityDetail() {
  const params = useParams<{ id: string }>();
  const facilityId = useMemo(() => {
    const raw = params?.id;
    if (!raw) {
      return "";
    }

    return Array.isArray(raw) ? raw[0] ?? "" : raw;
  }, [params]);
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
  const [financialAction, setFinancialAction] = useState<FinancialAction | null>(null);
  const [financialBusy, setFinancialBusy] = useState(false);
  const [financialForm, setFinancialForm] = useState({
    amount: "",
    dueDate: nextDate(14),
    reason: "",
    description: "",
    adminPassword: "",
  });

  const loadFacilityData = useCallback(async () => {
    if (!session) {
      return;
    }

    if (!facilityId) {
      setFacility(null);
      setError("Facility ID is missing from the route.");
      setLoading(false);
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
        apiFetch<Facility>(`/facilities/${facilityId}`, undefined, session.accessToken),
        apiFetch<Collection[]>(`/collections?facilityId=${facilityId}`, undefined, session.accessToken),
        apiFetch<Invoice[]>(`/invoices?facilityId=${facilityId}`, undefined, session.accessToken),
        apiFetch<Timeline>(`/facilities/${facilityId}/timeline`, undefined, session.accessToken),
        apiFetch<ServiceMonitoring>(`/facilities/${facilityId}/service-monitoring`, undefined, session.accessToken),
        apiFetch<Payment[]>(`/payments?facilityId=${facilityId}`, undefined, session.accessToken),
        apiFetch<Payment[]>(`/payments/receipts?facilityId=${facilityId}`, undefined, session.accessToken),
        apiFetch<Complaint[]>(`/complaints?facilityId=${facilityId}`, undefined, session.accessToken),
        apiFetch<FacilityDocument[]>(`/documents?facilityId=${facilityId}`, undefined, session.accessToken),
      ]);

      if (facilityResult.status === "fulfilled") {
        setFacility(facilityResult.value);
      } else {
        throw facilityResult.reason;
      }

      setCollections(collectionsResult.status === "fulfilled" ? collectionsResult.value : []);
      setInvoices(invoicesResult.status === "fulfilled" ? invoicesResult.value : []);
      setTimeline(timelineResult.status === "fulfilled" ? timelineResult.value : null);
      setServiceMonitoring(
        serviceMonitoringResult.status === "fulfilled" ? serviceMonitoringResult.value : null,
      );
      setPayments(paymentsResult.status === "fulfilled" ? paymentsResult.value : []);
      setReceipts(receiptsResult.status === "fulfilled" ? receiptsResult.value : []);
      setComplaints(complaintsResult.status === "fulfilled" ? complaintsResult.value : []);
      setDocuments(documentsResult.status === "fulfilled" ? documentsResult.value : []);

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

      if (partialFailures.length > 0) {
        setError("Some facility activity records could not be loaded, but the core profile is available.");
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load the selected facility profile.",
      );
    } finally {
      setLoading(false);
    }
  }, [facilityId, session]);

  useEffect(() => {
    void loadFacilityData();
  }, [loadFacilityData]);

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

  const paymentHistoryId = "payments-history";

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
        `Facility: ${displayText(facility?.name)}`,
        `Code: ${displayText(facility?.code)}`,
        `Outstanding Balance: ${facility ? formatCurrency(facility.outstandingBalance) : EMPTY_VALUE}`,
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

  function openFinancialAction(action: FinancialAction) {
    setFinancialAction(action);
    setFinancialForm({
      amount: "",
      dueDate: nextDate(14),
      reason: "",
      description: "",
      adminPassword: "",
    });
  }

  async function handleFinancialAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !facilityId || !financialAction) {
      return;
    }

    setFinancialBusy(true);
    setMessage(null);
    setError(null);

    try {
      const result = await apiFetch<FinancialActionResult>(
        `/facilities/${facilityId}/financial-actions`,
        {
          method: "POST",
          body: JSON.stringify({
            action: financialAction,
            amount: Number(financialForm.amount),
            dueDate:
              financialAction === "WRITE_OFF"
                ? undefined
                : financialForm.dueDate || undefined,
            reason: financialForm.reason,
            description: financialForm.description || undefined,
            adminPassword: financialForm.adminPassword,
          }),
        },
        session.accessToken,
      );

      setMessage(
        result.invoice?.invoiceNo
          ? `${labelForFinancialAction(financialAction)} completed by ${result.performedBy}. Invoice ${result.invoice.invoiceNo} was created.`
          : `${labelForFinancialAction(financialAction)} completed by ${result.performedBy}.`,
      );
      setFinancialAction(null);
      await loadFacilityData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Financial action failed.");
    } finally {
      setFinancialBusy(false);
    }
  }

  function jumpToPaymentHistory() {
    document.getElementById(paymentHistoryId)?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {error}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current Balance" value={facility ? formatCurrency(facility.outstandingBalance) : EMPTY_VALUE} tone="red" icon={<ReceiptText className="h-4 w-4" />} />
        <StatCard label="Daily KG" value={String(dailyKg)} tone="green" icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Weekly KG" value={String(weeklyKg)} tone="orange" icon={<BarChart3 className="h-4 w-4" />} />
        <StatCard label="Monthly KG" value={String(monthlyKg)} tone="neutral" icon={<BarChart3 className="h-4 w-4" />} />
      </section>

      <Panel title="Financial Actions" description="Create invoices, add balances, and record controlled financial adjustments with password confirmation and audit tracking.">
        <div className="flex flex-wrap gap-3">
          <ActionButton onClick={() => openFinancialAction("ADD_OUTSTANDING_BALANCE")} disabled={!facility}>
            Add Outstanding Balance
          </ActionButton>
          <ActionButton tone="secondary" onClick={() => openFinancialAction("GENERATE_INVOICE")} disabled={!facility}>
            Generate Invoice
          </ActionButton>
          <ActionButton tone="ghost" onClick={() => openFinancialAction("ADJUST_BALANCE")} disabled={!facility}>
            Adjust Balance
          </ActionButton>
          <ActionButton tone="ghost" onClick={() => openFinancialAction("WRITE_OFF")} disabled={!facility}>
            Write Off
          </ActionButton>
          <ActionButton tone="ghost" onClick={jumpToPaymentHistory}>
            Payment History
          </ActionButton>
        </div>
      </Panel>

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
                label={displayText(facility?.status)}
                tone={facility?.status === "ACTIVE" ? "green" : facility?.status === "PENDING" ? "orange" : "red"}
              />
            </InfoCard>
            <InfoCard label="Name">{displayText(facility?.name)}</InfoCard>
            <InfoCard label="Code">{displayText(facility?.code)}</InfoCard>
            <InfoCard label="Address">{displayText(facility?.address)}</InfoCard>
            <InfoCard label="Location">{displayLocation(facility?.city, facility?.state)}</InfoCard>
            <InfoCard label="Contact Person">{displayText(facility?.contactPerson)}</InfoCard>
            <InfoCard label="Phone">{displayText(facility?.phone)}</InfoCard>
            <InfoCard label="Email">{displayText(facility?.email)}</InfoCard>
            <InfoCard label="Collection Schedule">{formatEnumLabel(facility?.collectionFrequency)}</InfoCard>
          </div>
        </Panel>

        <Panel title="Billing Information" description="Pricing, balances, and service compliance.">
          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard label="Billing Type">{formatEnumLabel(facility?.billingType)}</InfoCard>
            <InfoCard label="Monthly Fixed Fee">{formatOptionalCurrency(facility?.fixedMonthlyRate)}</InfoCard>
            <InfoCard label="KG Rate">{facility?.ratePerKg == null ? EMPTY_VALUE : `${formatCurrency(facility.ratePerKg)} / KG`}</InfoCard>
            <InfoCard label="Invoice Cycle">{formatEnumLabel(facility?.invoiceCycle)}</InfoCard>
            <InfoCard label="Current Balance">{facility ? formatCurrency(facility.outstandingBalance) : EMPTY_VALUE}</InfoCard>
            <InfoCard label="Outstanding Balance">{facility ? formatCurrency(facility.outstandingBalance) : EMPTY_VALUE}</InfoCard>
            <InfoCard label="SLA Score">{serviceMonitoring ? `${serviceMonitoring.slaScore}%` : EMPTY_VALUE}</InfoCard>
            <InfoCard label="Service Status">
              <Badge
                label={displayText(serviceMonitoring?.serviceStatus)}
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

      <section id={paymentHistoryId} className="grid gap-6 xl:grid-cols-2">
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

      <Modal
        open={Boolean(financialAction)}
        title={financialAction ? labelForFinancialAction(financialAction) : "Financial action"}
        description="Every financial change requires a reason, admin password confirmation, and a recorded audit trail."
        onClose={() => !financialBusy && setFinancialAction(null)}
        footer={
          <>
            <ActionButton tone="ghost" onClick={() => setFinancialAction(null)} disabled={financialBusy}>
              Cancel
            </ActionButton>
            <ActionButton
              disabled={financialBusy}
              onClick={() =>
                (
                  document.getElementById("facility-financial-action-form") as HTMLFormElement | null
                )?.requestSubmit()
              }
            >
              {financialBusy ? "Processing..." : "Confirm Action"}
            </ActionButton>
          </>
        }
      >
        <form id="facility-financial-action-form" className="grid gap-4 md:grid-cols-2" onSubmit={handleFinancialAction}>
          <label className="grid gap-2 text-sm text-[var(--foreground)]">
            <span className="font-medium">
              {financialAction === "ADJUST_BALANCE"
                ? "Amount (positive adds, negative reduces)"
                : "Amount"}
            </span>
            <input
              type="number"
              step="0.01"
              value={financialForm.amount}
              onChange={(event) => setFinancialForm((current) => ({ ...current, amount: event.target.value }))}
              className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              required
            />
          </label>
          <label className="grid gap-2 text-sm text-[var(--foreground)]">
            <span className="font-medium">Due Date</span>
            <input
              type="date"
              value={financialForm.dueDate}
              disabled={financialAction === "WRITE_OFF"}
              onChange={(event) => setFinancialForm((current) => ({ ...current, dueDate: event.target.value }))}
              className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
              required={financialAction !== "WRITE_OFF"}
            />
          </label>
          <label className="grid gap-2 text-sm text-[var(--foreground)] md:col-span-2">
            <span className="font-medium">Reason</span>
            <input
              type="text"
              value={financialForm.reason}
              onChange={(event) => setFinancialForm((current) => ({ ...current, reason: event.target.value }))}
              className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              required
            />
          </label>
          <label className="grid gap-2 text-sm text-[var(--foreground)] md:col-span-2">
            <span className="font-medium">Description</span>
            <textarea
              value={financialForm.description}
              onChange={(event) => setFinancialForm((current) => ({ ...current, description: event.target.value }))}
              className="min-h-[120px] rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              placeholder="Add any supporting details that should be captured in the audit trail."
            />
          </label>
          <label className="grid gap-2 text-sm text-[var(--foreground)] md:col-span-2">
            <span className="font-medium">Admin Password Confirmation</span>
            <input
              type="password"
              value={financialForm.adminPassword}
              onChange={(event) => setFinancialForm((current) => ({ ...current, adminPassword: event.target.value }))}
              className="rounded-2xl border border-[var(--border)] bg-white px-4 py-3 outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              required
            />
          </label>
        </form>
      </Modal>
    </PageScaffold>
  );
}

function formatEnumLabel(value?: string | null) {
  if (!value) {
    return EMPTY_VALUE;
  }

  return value.replaceAll("_", " ");
}

function formatOptionalCurrency(value?: number | string | null) {
  if (value == null || value === "") {
    return EMPTY_VALUE;
  }

  return formatCurrency(value);
}

function displayText(value?: string | null) {
  if (!value || !value.trim()) {
    return EMPTY_VALUE;
  }

  return value;
}

function displayLocation(city?: string | null, state?: string | null) {
  const location = [city, state].filter((value) => value && value.trim()).join(", ");
  return location || EMPTY_VALUE;
}

function labelForFinancialAction(action: FinancialAction) {
  switch (action) {
    case "ADD_OUTSTANDING_BALANCE":
      return "Add Outstanding Balance";
    case "GENERATE_INVOICE":
      return "Generate Invoice";
    case "ADJUST_BALANCE":
      return "Adjust Balance";
    case "WRITE_OFF":
      return "Write Off";
    default:
      return "Financial Action";
  }
}

function nextDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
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
