"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FilePlus2,
  Mail,
  PencilLine,
  RefreshCw,
  Send,
} from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Drawer,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import {
  downloadSimplePdf,
  printHtmlDocument,
  sendMail,
} from "@/lib/admin-workflows";
import { downloadDocument } from "@/lib/documents";
import {
  apiFetch,
  formatCurrency,
  formatDate,
  formatNumber,
  loadSession,
  type Session,
} from "@/lib/portal";

type FacilitySummary = {
  id: string;
  name: string;
  email?: string | null;
};

type Payment = {
  id: string;
  amount: number;
  status: string;
};

type Invoice = {
  id: string;
  invoiceNo: string;
  facilityId: string;
  facility?: FacilitySummary | null;
  amountDue: number;
  totalWeight?: number;
  dueDate: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  status: string;
  createdAt?: string;
  payments?: Payment[];
};

type FacilityGroup = {
  facilityId: string;
  facilityName: string;
  facilityEmail: string;
  totalOutstanding: number;
  totalPaid: number;
  numberOfInvoices: number;
  lastInvoiceDate: string | null;
  invoices: Invoice[];
};

type InvoicePreview = {
  facilityId: string;
  facilityName: string;
  billingType: string;
  periodStart: string;
  periodEnd: string;
  dueDate?: string | null;
  totalWeight: number;
  ratePerKg: number;
  fixedMonthlyRate: number;
  subTotal: number;
  tax: number;
  amountDue: number;
  invoiceNo: string;
};

const initialInvoiceForm = {
  facilityId: "",
  amountDue: "0",
  totalWeight: "0",
  tax: "0",
  dueDate: "",
  periodStart: "",
  periodEnd: "",
};

const initialSendForm = {
  facility: "",
  invoiceNo: "",
  recipientEmail: "",
  subject: "",
  message: "",
};

export default function InvoicesPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<FacilityGroup | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState(initialInvoiceForm);
  const [invoicePreview, setInvoicePreview] = useState<InvoicePreview | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [sendTarget, setSendTarget] = useState<Invoice | null>(null);
  const [sendForm, setSendForm] = useState(initialSendForm);

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [invoiceList, facilityList] = await Promise.all([
        apiFetch<Invoice[]>("/invoices", undefined, session.accessToken),
        apiFetch<FacilitySummary[]>("/facilities", undefined, session.accessToken),
      ]);
      setInvoices(invoiceList);
      setFacilities(facilityList);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load invoices.",
      );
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

  useEffect(() => {
    if (
      !generateOpen ||
      !session?.accessToken ||
      !invoiceForm.facilityId ||
      !invoiceForm.periodStart ||
      !invoiceForm.periodEnd
    ) {
      setInvoicePreview(null);
      return;
    }

    let active = true;
    void apiFetch<InvoicePreview>(
      "/invoices/preview",
      {
        method: "POST",
        body: JSON.stringify({
          facilityId: invoiceForm.facilityId,
          dueDate: invoiceForm.dueDate,
          periodStart: invoiceForm.periodStart,
          periodEnd: invoiceForm.periodEnd,
        }),
      },
      session.accessToken,
    )
      .then((preview) => {
        if (!active) {
          return;
        }

        setInvoicePreview(preview);
        setInvoiceForm((current) => ({
          ...current,
          amountDue: String(preview.amountDue),
          totalWeight: String(preview.totalWeight),
          tax: String(preview.tax),
        }));
      })
      .catch((requestError) => {
        if (!active) {
          return;
        }

        setInvoicePreview(null);
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to calculate invoice preview.",
        );
      });

    return () => {
      active = false;
    };
  }, [
    generateOpen,
    invoiceForm.dueDate,
    invoiceForm.facilityId,
    invoiceForm.periodEnd,
    invoiceForm.periodStart,
    session?.accessToken,
  ]);

  const groups = useMemo<FacilityGroup[]>(() => {
    const grouped = new Map<string, FacilityGroup>();

    for (const invoice of invoices) {
      const current = grouped.get(invoice.facilityId) ?? {
        facilityId: invoice.facilityId,
        facilityName: invoice.facility?.name ?? "Unknown Facility",
        facilityEmail: invoice.facility?.email ?? "",
        totalOutstanding: 0,
        totalPaid: 0,
        numberOfInvoices: 0,
        lastInvoiceDate: null,
        invoices: [],
      };

      current.totalOutstanding += Number(invoice.amountDue ?? 0);
      current.totalPaid += (invoice.payments ?? [])
        .filter((payment) => payment.status === "VERIFIED")
        .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0);
      current.numberOfInvoices += 1;
      current.invoices.push(invoice);
      const createdAt = invoice.createdAt ?? invoice.periodEnd ?? invoice.dueDate;
      if (!current.lastInvoiceDate || new Date(createdAt) > new Date(current.lastInvoiceDate)) {
        current.lastInvoiceDate = createdAt;
      }

      grouped.set(invoice.facilityId, current);
    }

    return [...grouped.values()]
      .filter((group) =>
        [group.facilityName, group.facilityEmail]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .sort((left, right) => right.totalOutstanding - left.totalOutstanding);
  }, [invoices, query]);

  const totals = useMemo(() => {
    return {
      outstanding: groups.reduce((sum, group) => sum + group.totalOutstanding, 0),
      paid: groups.reduce((sum, group) => sum + group.totalPaid, 0),
      facilities: groups.length,
      invoices: invoices.length,
    };
  }, [groups, invoices.length]);

  function openSendModal(invoice: Invoice) {
    setSendTarget(invoice);
    setSendForm({
      facility: invoice.facility?.name ?? "Facility",
      invoiceNo: invoice.invoiceNo,
      recipientEmail: invoice.facility?.email ?? "",
      subject: `Invoice ${invoice.invoiceNo}`,
      message: `Dear ${invoice.facility?.name ?? "facility"},\n\nPlease find invoice ${invoice.invoiceNo} for ${formatCurrency(invoice.amountDue)} due on ${formatDate(invoice.dueDate)}.\n\nRegards,\nJP Amota Medical Waste Operations`,
    });
  }

  async function handleGenerateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(
        "/invoices",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: invoiceForm.facilityId,
            dueDate: invoiceForm.dueDate,
            periodStart: invoiceForm.periodStart,
            periodEnd: invoiceForm.periodEnd,
            generatedById: session.user.id,
            status: "DRAFT",
          }),
        },
        session.accessToken,
      );
      setMessage("Invoice generated successfully.");
      setGenerateOpen(false);
      setInvoiceForm(initialInvoiceForm);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to generate invoice.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleEditInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !editingInvoice) {
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await apiFetch(
        `/invoices/${editingInvoice.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            amountDue: Number(invoiceForm.amountDue),
            totalWeight: Number(invoiceForm.totalWeight),
            tax: Number(invoiceForm.tax),
            dueDate: invoiceForm.dueDate,
            periodStart: invoiceForm.periodStart,
            periodEnd: invoiceForm.periodEnd,
          }),
        },
        session.accessToken,
      );
      setMessage(`Invoice ${editingInvoice.invoiceNo} updated.`);
      setEditingInvoice(null);
      setInvoiceForm(initialInvoiceForm);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update invoice.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSendInvoice(action: "generate" | "send" | "draft") {
    if (!session || !sendTarget) {
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(
        `/invoices/${sendTarget.id}/send`,
        {
          method: "POST",
          body: JSON.stringify({
            subject: sendForm.subject,
            message: sendForm.message,
            recipientEmail: sendForm.recipientEmail,
            generate: action !== "draft",
            saveDraft: action === "draft",
          }),
        },
        session.accessToken,
      );
      setMessage(
        action === "draft"
          ? `Draft saved for ${sendTarget.invoiceNo}.`
          : `${sendTarget.invoiceNo} has been processed for delivery.`,
      );
      setSendTarget(null);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to send invoice.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function exportInvoice(invoice: Invoice) {
    if (!session?.accessToken) {
      return;
    }

    try {
      await downloadDocument(
        session.accessToken,
        `/documents/invoices/${invoice.id}/download`,
        `${invoice.invoiceNo}.pdf`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to download the invoice PDF.",
      );
    }
  }

  function printInvoice(invoice: Invoice) {
    printHtmlDocument(
      `Invoice ${invoice.invoiceNo}`,
      `<h1>${invoice.invoiceNo}</h1>
      <p class="muted">${invoice.facility?.name ?? "Facility"}</p>
      <div class="grid">
        <div class="card"><strong>Amount</strong><br />${formatCurrency(invoice.amountDue)}</div>
        <div class="card"><strong>Due Date</strong><br />${formatDate(invoice.dueDate)}</div>
      </div>`,
    );
  }

  return (
    <PageScaffold
      title="Invoices"
      description="Group invoices by facility, manage dispatch workflows, and keep client billing synchronized across finance, operations, and the client portal."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Invoices" }]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          <ActionButton onClick={() => setGenerateOpen(true)}>
            <FilePlus2 className="h-4 w-4" />
            Generate Invoice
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
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Facilities" value={String(totals.facilities)} tone="green" />
        <StatCard label="Invoices" value={String(totals.invoices)} tone="neutral" />
        <StatCard label="Outstanding" value={formatCurrency(totals.outstanding)} tone="red" />
        <StatCard label="Collected" value={formatCurrency(totals.paid)} tone="orange" />
      </section>

      <Panel
        title="Facility Invoice Registry"
        description="Open a facility to review every invoice, dispatch the latest invoice, or correct invoice values before approval."
        actions={
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search facility or email"
            className="w-full min-w-[240px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        }
      >
        <div className="grid gap-4 xl:grid-cols-2">
          {groups.map((group) => (
            <button
              key={group.facilityId}
              type="button"
              onClick={() => setSelectedGroup(group)}
              className="rounded-[var(--radius-card)] border border-[var(--border)] bg-gradient-to-br from-white via-white to-emerald-50/40 p-5 text-left shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:border-emerald-200"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-[var(--foreground)]">{group.facilityName}</h3>
                  <p className="mt-1 text-sm text-[var(--muted)]">{group.facilityEmail || "No finance email on file"}</p>
                </div>
                <span className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                  {group.numberOfInvoices} invoices
                </span>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <MiniMetric label="Outstanding" value={formatCurrency(group.totalOutstanding)} />
                <MiniMetric label="Paid" value={formatCurrency(group.totalPaid)} />
                <MiniMetric label="Last Invoice" value={group.lastInvoiceDate ? formatDate(group.lastInvoiceDate) : "N/A"} />
                <MiniMetric label="Open Items" value={String(group.invoices.filter((invoice) => invoice.status !== "PAID").length)} />
              </div>
            </button>
          ))}
        </div>

        {!loading && groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-8 text-sm text-[var(--muted)]">
            No facility invoice groups match the current search.
          </div>
        ) : null}
      </Panel>

      <Drawer
        open={Boolean(selectedGroup)}
        title={selectedGroup ? `${selectedGroup.facilityName} invoices` : "Facility invoices"}
        description="All invoices belonging to the selected facility."
        onClose={() => setSelectedGroup(null)}
      >
        {selectedGroup ? (
          <TableShell
            head={["Invoice", "Date", "Amount", "Waste Weight", "Status", "Due", "Actions"]}
            rows={selectedGroup.invoices.map((invoice) => [
              invoice.invoiceNo,
              formatDate(invoice.createdAt ?? invoice.periodEnd ?? invoice.dueDate),
              formatCurrency(invoice.amountDue),
              `${Number(invoice.totalWeight ?? 0)} KG`,
              invoice.status,
              formatDate(invoice.dueDate),
              <div key={invoice.id} className="flex flex-wrap gap-2">
                <Link href={`/admin/invoices/${invoice.id}`} className="text-sm font-medium text-[#0B5D3B] hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setEditingInvoice(invoice);
                    setInvoiceForm({
                      facilityId: invoice.facilityId,
                      amountDue: String(Number(invoice.amountDue ?? 0)),
                      totalWeight: String(Number(invoice.totalWeight ?? 0)),
                      tax: "0",
                      dueDate: invoice.dueDate.slice(0, 10),
                      periodStart: invoice.periodStart?.slice(0, 10) ?? "",
                      periodEnd: invoice.periodEnd?.slice(0, 10) ?? "",
                    });
                  }}
                  className="text-sm font-medium text-orange-600 hover:underline"
                >
                  Edit
                </button>
                <button type="button" onClick={() => exportInvoice(invoice)} className="text-sm font-medium text-slate-700 hover:underline">
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => openSendModal(invoice)}
                  className="text-sm font-medium text-[#0B5D3B] hover:underline"
                >
                  Send
                </button>
              </div>,
            ])}
            loading={loading}
            empty="No invoices found for this facility."
          />
        ) : null}
      </Drawer>

      <Modal
        open={generateOpen}
        title="Generate Invoice"
        description="Create a new invoice and keep it in draft until you are ready to send it."
        onClose={() => {
          setGenerateOpen(false);
          setInvoiceForm(initialInvoiceForm);
          setInvoicePreview(null);
        }}
      >
        <form id="generate-invoice-form" className="grid gap-4 md:grid-cols-2" onSubmit={handleGenerateInvoice}>
          <SelectField
            label="Facility"
            value={invoiceForm.facilityId}
            onChange={(value) => setInvoiceForm((current) => ({ ...current, facilityId: value }))}
            options={[
              { label: "Select facility", value: "" },
              ...facilities.map((facility) => ({ label: facility.name, value: facility.id })),
            ]}
          />
          <TextField label="Period Start" type="date" value={invoiceForm.periodStart} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodStart: value }))} />
          <TextField label="Period End" type="date" value={invoiceForm.periodEnd} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodEnd: value }))} />
          <TextField label="Due Date" type="date" value={invoiceForm.dueDate} onChange={(value) => setInvoiceForm((current) => ({ ...current, dueDate: value }))} />
          <div className="md:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-sm font-semibold text-[var(--foreground)]">Calculated Invoice Preview</div>
            {invoicePreview ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <PreviewItem label="Invoice Number" value={invoicePreview.invoiceNo} />
                <PreviewItem label="Billing Type" value={invoicePreview.billingType.replaceAll("_", " ")} />
                <PreviewItem label="Total Weight" value={`${formatNumber(invoicePreview.totalWeight)} KG`} />
                <PreviewItem label="Amount Due" value={formatCurrency(invoicePreview.amountDue)} />
              </div>
            ) : (
              <div className="mt-3 text-sm text-[var(--muted)]">
                Select a facility and billing period to calculate the invoice automatically.
              </div>
            )}
          </div>
          <div className="md:col-span-2 flex justify-end">
            <ActionButton type="submit" disabled={saving || !invoicePreview || !invoiceForm.facilityId || !invoiceForm.dueDate || !invoiceForm.periodStart || !invoiceForm.periodEnd}>
              {saving ? "Generating..." : "Generate Invoice"}
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingInvoice)}
        title={editingInvoice ? `Edit ${editingInvoice.invoiceNo}` : "Edit Invoice"}
        description="Update invoice amounts and billing dates without breaking the facility balance trail."
        onClose={() => setEditingInvoice(null)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleEditInvoice}>
          <TextField label="Amount" type="number" value={invoiceForm.amountDue} onChange={(value) => setInvoiceForm((current) => ({ ...current, amountDue: value }))} />
          <TextField label="Waste Weight (KG)" type="number" value={invoiceForm.totalWeight} onChange={(value) => setInvoiceForm((current) => ({ ...current, totalWeight: value }))} />
          <TextField label="Tax" type="number" value={invoiceForm.tax} onChange={(value) => setInvoiceForm((current) => ({ ...current, tax: value }))} />
          <TextField label="Due Date" type="date" value={invoiceForm.dueDate} onChange={(value) => setInvoiceForm((current) => ({ ...current, dueDate: value }))} />
          <TextField label="Period Start" type="date" value={invoiceForm.periodStart} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodStart: value }))} />
          <TextField label="Period End" type="date" value={invoiceForm.periodEnd} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodEnd: value }))} />
          <div className="md:col-span-2 flex justify-between">
            <ActionButton tone="ghost" onClick={() => editingInvoice && printInvoice(editingInvoice)}>
              Print Preview
            </ActionButton>
            <ActionButton type="submit" disabled={saving}>
              {saving ? "Saving..." : "Update Invoice"}
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(sendTarget)}
        title={sendTarget ? `Send ${sendTarget.invoiceNo}` : "Send Invoice"}
        description="Preview the email dispatch, save a draft, or generate and send immediately."
        onClose={() => setSendTarget(null)}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Facility" value={sendForm.facility} onChange={() => undefined} disabled />
          <TextField label="Invoice Number" value={sendForm.invoiceNo} onChange={() => undefined} disabled />
          <TextField label="Recipient Email" value={sendForm.recipientEmail} onChange={(value) => setSendForm((current) => ({ ...current, recipientEmail: value }))} />
          <TextField label="Subject" value={sendForm.subject} onChange={(value) => setSendForm((current) => ({ ...current, subject: value }))} />
          <div className="md:col-span-2">
            <TextAreaField label="Message Preview" rows={8} value={sendForm.message} onChange={(value) => setSendForm((current) => ({ ...current, message: value }))} />
          </div>
          <div className="md:col-span-2 flex flex-wrap justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <ActionButton tone="ghost" onClick={() => handleSendInvoice("generate")} disabled={saving}>
                <Download className="h-4 w-4" />
                Generate Invoice
              </ActionButton>
              <ActionButton onClick={() => handleSendInvoice("send")} disabled={saving}>
                <Send className="h-4 w-4" />
                Generate & Send
              </ActionButton>
              <ActionButton tone="secondary" onClick={() => handleSendInvoice("draft")} disabled={saving}>
                <PencilLine className="h-4 w-4" />
                Save Draft
              </ActionButton>
            </div>
            <div className="flex flex-wrap gap-3">
              <ActionButton
                tone="ghost"
                onClick={() => sendMail(sendForm.subject, sendForm.message)}
              >
                <Mail className="h-4 w-4" />
                Open Mail App
              </ActionButton>
              <ActionButton tone="ghost" onClick={() => setSendTarget(null)}>
                Cancel
              </ActionButton>
            </div>
          </div>
        </div>
      </Modal>
    </PageScaffold>
  );
}

function PreviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-medium text-[var(--foreground)]">{value}</div>
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-base font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
