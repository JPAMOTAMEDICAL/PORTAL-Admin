"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Landmark,
  RefreshCw,
  ShieldAlert,
  Wallet,
  XCircle,
} from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import { apiFetch, formatCurrency, formatDateTime, loadSession, type Session } from "@/lib/portal";

type Payment = {
  id: string;
  amount: number;
  paymentDate: string;
  method: string;
  reference: string;
  status: string;
  notes?: string | null;
  proofOfPayment?: string | null;
  receiptNumber?: string | null;
  invoice?: {
    id: string;
    invoiceNo: string;
    facility?: { name: string; email?: string | null } | null;
  } | null;
};

type BankAccount = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  isDefault: boolean;
};

const initialBankForm = {
  id: "",
  bankName: "",
  accountName: "",
  accountNumber: "",
  isDefault: false,
};

export default function PaymentsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Payment | null>(null);
  const [reviewDecision, setReviewDecision] = useState<"APPROVE" | "REJECT" | "REQUEST_CONFIRMATION">("APPROVE");
  const [reviewReason, setReviewReason] = useState("");
  const [bankForm, setBankForm] = useState(initialBankForm);

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [paymentList, accountList] = await Promise.all([
        apiFetch<Payment[]>("/payments", undefined, session.accessToken),
        apiFetch<BankAccount[]>("/payments/bank-accounts", undefined, session.accessToken),
      ]);
      setPayments(paymentList);
      setBankAccounts(accountList);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load payments.",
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

  const filtered = useMemo(() => {
    return payments.filter((payment) => {
      const matchesSearch = [
        payment.reference,
        payment.method,
        payment.invoice?.invoiceNo,
        payment.invoice?.facility?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesStatus = statusFilter === "All" || payment.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [payments, query, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: payments.reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0),
      pending: payments.filter((payment) => payment.status === "PENDING").length,
      verified: payments.filter((payment) => payment.status === "VERIFIED").length,
      flagged: payments.filter((payment) =>
        ["REJECTED", "CONFIRMATION_REQUIRED"].includes(payment.status),
      ).length,
    };
  }, [payments]);

  async function handleSaveBankAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setSaving(true);
    try {
      const accounts = await apiFetch<BankAccount[]>(
        "/payments/bank-accounts",
        {
          method: "POST",
          body: JSON.stringify(bankForm),
        },
        session.accessToken,
      );
      setBankAccounts(accounts);
      setBankForm(initialBankForm);
      setMessage("Bank account saved successfully.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save bank account.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateBankDefault(id: string) {
    if (!session) {
      return;
    }
    const accounts = await apiFetch<BankAccount[]>(
      `/payments/bank-accounts/${id}/default`,
      { method: "PATCH" },
      session.accessToken,
    );
    setBankAccounts(accounts);
    setMessage("Default bank account updated.");
  }

  async function deleteBankAccount(id: string) {
    if (!session) {
      return;
    }
    const accounts = await apiFetch<BankAccount[]>(
      `/payments/bank-accounts/${id}`,
      { method: "DELETE" },
      session.accessToken,
    );
    setBankAccounts(accounts);
    setMessage("Bank account removed.");
  }

  async function handleReviewPayment() {
    if (!session || !reviewTarget) {
      return;
    }

    setSaving(true);
    try {
      await apiFetch(
        `/payments/${reviewTarget.id}/review`,
        {
          method: "POST",
          body: JSON.stringify({
            verifiedById: session.user.id,
            decision: reviewDecision,
            reason: reviewReason,
          }),
        },
        session.accessToken,
      );
      setMessage(`Payment ${reviewTarget.reference} updated.`);
      setReviewTarget(null);
      setReviewReason("");
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to review payment.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageScaffold
      title="Payments"
      description="Verify Paystack and manual bank-transfer payments, manage bank accounts, and keep receipt generation aligned with finance approvals."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Payments" }]}
      actions={
        <ActionButton tone="ghost" onClick={() => void refresh()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </ActionButton>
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
        <StatCard label="Payment Value" value={formatCurrency(stats.total)} tone="green" icon={<Wallet className="h-4 w-4" />} />
        <StatCard label="Pending Verification" value={String(stats.pending)} tone="orange" icon={<ShieldAlert className="h-4 w-4" />} />
        <StatCard label="Verified" value={String(stats.verified)} tone="green" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Flagged" value={String(stats.flagged)} tone="red" icon={<XCircle className="h-4 w-4" />} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel
          title="Payment Verification Queue"
          description="Approve, reject, or request confirmation for incoming client payments."
          actions={
            <div className="flex flex-wrap gap-3">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search reference, invoice, or facility"
                className="min-w-[240px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              >
                {["All", "PENDING", "VERIFIED", "REJECTED", "CONFIRMATION_REQUIRED"].map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <TableShell
            head={["Reference", "Facility", "Invoice", "Method", "Amount", "Status", "Actions"]}
            rows={filtered.map((payment) => [
              payment.reference,
              payment.invoice?.facility?.name ?? "Facility",
              payment.invoice?.invoiceNo ?? "Invoice",
              payment.method,
              formatCurrency(payment.amount),
              payment.status,
              <div key={payment.id} className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReviewTarget(payment);
                    setReviewDecision("APPROVE");
                    setReviewReason(payment.notes ?? "");
                  }}
                  className="text-sm font-medium text-[#0B5D3B] hover:underline"
                >
                  Review
                </button>
                {payment.receiptNumber ? (
                  <span className="text-sm text-[var(--muted)]">{payment.receiptNumber}</span>
                ) : null}
              </div>,
            ])}
            loading={loading}
            empty="No payments match the current filters."
          />
        </Panel>

        <Panel
          title="Bank Transfer Accounts"
          description="Manage the bank accounts shown to facilities when they choose manual transfer."
        >
          <form className="grid gap-4" onSubmit={handleSaveBankAccount}>
            <TextField label="Bank Name" value={bankForm.bankName} onChange={(value) => setBankForm((current) => ({ ...current, bankName: value }))} />
            <TextField label="Account Name" value={bankForm.accountName} onChange={(value) => setBankForm((current) => ({ ...current, accountName: value }))} />
            <TextField label="Account Number" value={bankForm.accountNumber} onChange={(value) => setBankForm((current) => ({ ...current, accountNumber: value }))} />
            <label className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={bankForm.isDefault}
                onChange={(event) => setBankForm((current) => ({ ...current, isDefault: event.target.checked }))}
              />
              Set as default bank
            </label>
            <div className="flex justify-end">
              <ActionButton type="submit" disabled={saving || !bankForm.bankName || !bankForm.accountName || !bankForm.accountNumber}>
                <Landmark className="h-4 w-4" />
                {saving ? "Saving..." : "Save Bank"}
              </ActionButton>
            </div>
          </form>

          <div className="mt-5 space-y-3">
            {bankAccounts.map((account) => (
              <div key={account.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[var(--foreground)]">{account.bankName}</h3>
                      {account.isDefault ? <Badge label="DEFAULT" tone="green" /> : null}
                    </div>
                    <p className="mt-1 text-sm text-[var(--muted)]">{account.accountName}</p>
                    <p className="mt-1 text-sm text-[var(--foreground)]">{account.accountNumber}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!account.isDefault ? (
                      <ActionButton tone="ghost" onClick={() => void updateBankDefault(account.id)}>
                        Set Default
                      </ActionButton>
                    ) : null}
                    <ActionButton
                      tone="secondary"
                      onClick={() =>
                        setBankForm({
                          id: account.id,
                          bankName: account.bankName,
                          accountName: account.accountName,
                          accountNumber: account.accountNumber,
                          isDefault: account.isDefault,
                        })
                      }
                    >
                      Edit
                    </ActionButton>
                    <ActionButton tone="danger" onClick={() => void deleteBankAccount(account.id)}>
                      Delete
                    </ActionButton>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </section>

      <Modal
        open={Boolean(reviewTarget)}
        title={reviewTarget ? `Review ${reviewTarget.reference}` : "Review Payment"}
        description="Approve the payment, reject it with a reason, or request more confirmation from the facility."
        onClose={() => setReviewTarget(null)}
      >
        {reviewTarget ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <MiniCard label="Facility" value={reviewTarget.invoice?.facility?.name ?? "Facility"} />
              <MiniCard label="Invoice" value={reviewTarget.invoice?.invoiceNo ?? "Invoice"} />
              <MiniCard label="Amount" value={formatCurrency(reviewTarget.amount)} />
              <MiniCard label="Payment Date" value={formatDateTime(reviewTarget.paymentDate)} />
            </div>
            <SelectField
              label="Decision"
              value={reviewDecision}
              onChange={(value) =>
                setReviewDecision(value as "APPROVE" | "REJECT" | "REQUEST_CONFIRMATION")
              }
              options={[
                { label: "Approve", value: "APPROVE" },
                { label: "Reject", value: "REJECT" },
                { label: "Request Confirmation", value: "REQUEST_CONFIRMATION" },
              ]}
            />
            <TextAreaField
              label="Reason / Notes"
              value={reviewReason}
              onChange={setReviewReason}
              rows={5}
            />
            {reviewTarget.proofOfPayment ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--muted)]">
                Proof of payment reference: {reviewTarget.proofOfPayment}
              </div>
            ) : null}
            <div className="flex justify-end gap-3">
              <ActionButton tone="ghost" onClick={() => setReviewTarget(null)}>Cancel</ActionButton>
              <ActionButton onClick={() => void handleReviewPayment()} disabled={saving}>
                {saving ? "Updating..." : "Submit Decision"}
              </ActionButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageScaffold>
  );
}

function MiniCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
