"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Mail, Printer, RefreshCw, Send } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
} from "@/components/admin/Workflow";
import {
  downloadSimplePdf,
  printHtmlDocument,
  sendMail,
} from "@/lib/admin-workflows";
import { apiFetch, formatCurrency, formatDateTime, loadSession, type Session } from "@/lib/portal";

type ReceiptRecord = {
  id: string;
  amount: number;
  paymentDate: string;
  status: string;
  receiptNumber?: string | null;
  reference: string;
  receiptDelivery?: {
    audiences?: string[];
    channels?: string[];
    status?: string;
  } | null;
  invoice?: {
    invoiceNo: string;
    facility?: { name: string; email?: string | null } | null;
  } | null;
};

export default function ReceiptsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sendTarget, setSendTarget] = useState<ReceiptRecord | null>(null);
  const [audience, setAudience] = useState<string[]>(["FACILITY"]);
  const [sendMessage, setSendMessage] = useState("");

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiFetch<ReceiptRecord[]>("/payments/receipts", undefined, session.accessToken);
      setReceipts(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load receipts.");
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

  const filtered = useMemo(() => {
    return receipts.filter((receipt) =>
      [
        receipt.receiptNumber,
        receipt.reference,
        receipt.invoice?.invoiceNo,
        receipt.invoice?.facility?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  }, [query, receipts]);

  const stats = useMemo(() => {
    return {
      generated: receipts.length,
      value: receipts.reduce((sum, receipt) => sum + Number(receipt.amount ?? 0), 0),
      sent: receipts.filter((receipt) => receipt.receiptDelivery?.status === "SENT").length,
    };
  }, [receipts]);

  function downloadReceipt(receipt: ReceiptRecord) {
    downloadSimplePdf(
      `Receipt ${receipt.receiptNumber ?? receipt.reference}`,
      [
        `Facility: ${receipt.invoice?.facility?.name ?? "Facility"}`,
        `Invoice: ${receipt.invoice?.invoiceNo ?? "Invoice"}`,
        `Payment Ref: ${receipt.reference}`,
        `Amount: ${formatCurrency(receipt.amount)}`,
      ],
      `${receipt.receiptNumber ?? receipt.reference}.pdf`,
    );
  }

  function printReceipt(receipt: ReceiptRecord) {
    printHtmlDocument(
      `Receipt ${receipt.receiptNumber ?? receipt.reference}`,
      `<h1>${receipt.receiptNumber ?? receipt.reference}</h1>
      <p class="muted">${receipt.invoice?.facility?.name ?? "Facility"}</p>
      <div class="grid">
        <div class="card"><strong>Invoice</strong><br />${receipt.invoice?.invoiceNo ?? "Invoice"}</div>
        <div class="card"><strong>Amount</strong><br />${formatCurrency(receipt.amount)}</div>
      </div>`,
    );
  }

  async function sendReceipt() {
    if (!session || !sendTarget) {
      return;
    }

    setSaving(true);
    try {
      await apiFetch(
        `/payments/${sendTarget.id}/receipt/send`,
        {
          method: "POST",
          body: JSON.stringify({
            audiences: audience,
            channels: ["IN_APP", "EMAIL"],
            message: sendMessage,
          }),
        },
        session.accessToken,
      );
      setMessage(`Receipt ${sendTarget.receiptNumber ?? sendTarget.reference} sent successfully.`);
      setSendTarget(null);
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to send receipt.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageScaffold
      title="Receipts"
      description="Track generated receipts, delivery status, and the recipients that receive each payment confirmation."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Receipts" },
      ]}
      actions={
        <ActionButton tone="ghost" onClick={() => void refresh()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </ActionButton>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="Generated" value={String(stats.generated)} tone="green" />
        <StatCard label="Receipt Value" value={formatCurrency(stats.value)} tone="orange" />
        <StatCard label="Sent" value={String(stats.sent)} tone="neutral" />
      </section>

      <Panel
        title="Receipt Center"
        description="Download, print, email, and route receipts to facilities and internal teams."
        actions={
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search receipt, payment reference, or facility"
            className="min-w-[260px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        }
      >
        <TableShell
          head={["Receipt", "Facility", "Invoice", "Amount", "Issued", "Delivery", "Actions"]}
          rows={filtered.map((receipt) => [
            receipt.receiptNumber ?? receipt.reference,
            receipt.invoice?.facility?.name ?? "Facility",
            receipt.invoice?.invoiceNo ?? "Invoice",
            formatCurrency(receipt.amount),
            formatDateTime(receipt.paymentDate),
            receipt.receiptDelivery?.status ?? "PENDING",
            <div key={receipt.id} className="flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadReceipt(receipt)} className="text-sm font-medium text-[#0B5D3B] hover:underline">
                View
              </button>
              <button type="button" onClick={() => downloadReceipt(receipt)} className="text-sm font-medium text-slate-700 hover:underline">
                Download PDF
              </button>
              <button type="button" onClick={() => printReceipt(receipt)} className="text-sm font-medium text-slate-700 hover:underline">
                Print
              </button>
              <button
                type="button"
                onClick={() =>
                  sendMail(
                    `Receipt ${receipt.receiptNumber ?? receipt.reference}`,
                    `Receipt for ${receipt.invoice?.invoiceNo ?? "invoice"} in the amount of ${formatCurrency(receipt.amount)}.`,
                  )
                }
                className="text-sm font-medium text-orange-600 hover:underline"
              >
                Email Receipt
              </button>
              <button
                type="button"
                onClick={() => {
                  setSendTarget(receipt);
                  setAudience(["FACILITY"]);
                  setSendMessage(
                    `Receipt ${receipt.receiptNumber ?? receipt.reference} has been issued for ${receipt.invoice?.invoiceNo ?? "the invoice"}.`,
                  );
                }}
                className="text-sm font-medium text-[#0B5D3B] hover:underline"
              >
                Send
              </button>
            </div>,
          ])}
          loading={loading}
          empty="No receipt records are available."
        />
      </Panel>

      <Modal
        open={Boolean(sendTarget)}
        title={sendTarget ? `Send ${sendTarget.receiptNumber ?? sendTarget.reference}` : "Send Receipt"}
        description="Choose who should receive the receipt and dispatch it across the configured channels."
        onClose={() => setSendTarget(null)}
      >
        <div className="space-y-4">
          <SelectField
            label="Primary Audience"
            value={audience[0] ?? "FACILITY"}
            onChange={(value) => setAudience([value])}
            options={[
              { label: "Facility", value: "FACILITY" },
              { label: "Driver", value: "DRIVER" },
              { label: "Client Service Officer", value: "CLIENT_SERVICE_OFFICER" },
              { label: "Operations Manager", value: "OPERATIONS_MANAGER" },
              { label: "Accountant", value: "ACCOUNTANT" },
              { label: "Super Admin", value: "SUPER_ADMIN" },
            ]}
          />
          <TextAreaField label="Message" value={sendMessage} onChange={setSendMessage} rows={6} />
          <div className="flex flex-wrap justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setSendTarget(null)}>Cancel</ActionButton>
            <ActionButton tone="ghost" onClick={() => sendTarget && printReceipt(sendTarget)}>
              <Printer className="h-4 w-4" />
              Print
            </ActionButton>
            <ActionButton tone="ghost" onClick={() => sendTarget && downloadReceipt(sendTarget)}>
              <Download className="h-4 w-4" />
              Download PDF
            </ActionButton>
            <ActionButton tone="ghost" onClick={() => sendMail(`Receipt ${sendTarget?.receiptNumber ?? ""}`, sendMessage)}>
              <Mail className="h-4 w-4" />
              Open Mail App
            </ActionButton>
            <ActionButton onClick={() => void sendReceipt()} disabled={saving}>
              <Send className="h-4 w-4" />
              {saving ? "Sending..." : "Send to Audience"}
            </ActionButton>
          </div>
        </div>
      </Modal>
    </PageScaffold>
  );
}
