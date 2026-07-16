"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, RefreshCw, RotateCcw, XCircle } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Drawer,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
} from "@/components/admin/Workflow";
import { apiFetch, formatDateTime, loadSession, type Session } from "@/lib/portal";

type Approval = {
  id: string;
  type: string;
  entityName: string;
  entityId: string;
  status: string;
  reason: string;
  reviewNotes?: string | null;
  createdAt: string;
  requestedBy?: { fullName: string } | null;
  reviewedBy?: { fullName: string } | null;
  facility?: { name: string } | null;
  invoice?: { invoiceNo: string } | null;
  oldValues?: unknown;
  newValues?: unknown;
};

export default function ApprovalsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [filter, setFilter] = useState("All");
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED" | "RETURNED">("APPROVED");
  const [reviewNotes, setReviewNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiFetch<Approval[]>("/approvals", undefined, session.accessToken);
      setApprovals(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load approvals.");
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
    return approvals.filter((approval) => filter === "All" || approval.status === filter);
  }, [approvals, filter]);

  const stats = useMemo(() => {
    return {
      pending: approvals.filter((approval) => approval.status === "PENDING_APPROVAL").length,
      approved: approvals.filter((approval) => approval.status === "APPROVED").length,
      rejected: approvals.filter((approval) => approval.status === "REJECTED").length,
      returned: approvals.filter((approval) => approval.status === "RETURNED").length,
    };
  }, [approvals]);

  async function submitDecision() {
    if (!session || !selectedApproval) {
      return;
    }
    setSaving(true);
    try {
      await apiFetch(
        `/approvals/${selectedApproval.id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reviewedById: session.user.id,
            decision,
            reviewNotes,
          }),
        },
        session.accessToken,
      );
      setMessage(`Approval ${selectedApproval.type} updated.`);
      setSelectedApproval(null);
      setReviewNotes("");
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to review approval.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageScaffold
      title="Approvals"
      description="Approve invoice corrections, rate changes, payment verification items, and other controlled workflow updates."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Approvals" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <div className="min-w-[220px]">
            <SelectField
              label="Status"
              value={filter}
              onChange={setFilter}
              options={[
                { label: "All", value: "All" },
                { label: "PENDING_APPROVAL", value: "PENDING_APPROVAL" },
                { label: "APPROVED", value: "APPROVED" },
                { label: "REJECTED", value: "REJECTED" },
                { label: "RETURNED", value: "RETURNED" },
              ]}
            />
          </div>
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
        </div>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending" value={String(stats.pending)} tone="orange" icon={<RotateCcw className="h-4 w-4" />} />
        <StatCard label="Approved" value={String(stats.approved)} tone="green" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Rejected" value={String(stats.rejected)} tone="red" icon={<XCircle className="h-4 w-4" />} />
        <StatCard label="Returned" value={String(stats.returned)} tone="neutral" icon={<RotateCcw className="h-4 w-4" />} />
      </section>

      <Panel
        title="Approval Queue"
        description="Every review records who approved it, when it was handled, and the reason captured in the audit trail."
      >
        <TableShell
          head={["Request", "Module", "Requested By", "Facility", "Reason", "Date", "Status", "Action"]}
          rows={filtered.map((approval) => [
            approval.type,
            approval.entityName,
            approval.requestedBy?.fullName ?? "User",
            approval.facility?.name ?? approval.invoice?.invoiceNo ?? "N/A",
            approval.reason,
            formatDateTime(approval.createdAt),
            approval.status,
            <button
              key={approval.id}
              type="button"
              onClick={() => {
                setSelectedApproval(approval);
                setDecision(
                  approval.status === "REJECTED"
                    ? "REJECTED"
                    : approval.status === "RETURNED"
                      ? "RETURNED"
                      : "APPROVED",
                );
                setReviewNotes(approval.reviewNotes ?? "");
              }}
              className="text-sm font-medium text-[#0B5D3B] hover:underline"
            >
              View Details
            </button>,
          ])}
          loading={loading}
          empty="No approval requests are available."
        />
      </Panel>

      <Drawer
        open={Boolean(selectedApproval)}
        title={selectedApproval ? `${selectedApproval.type} approval` : "Approval detail"}
        description="Review the original values, proposed values, and approval audit trail."
        onClose={() => setSelectedApproval(null)}
      >
        {selectedApproval ? (
          <div className="space-y-4">
            <Panel title="Request Details">
              <div className="grid gap-4 md:grid-cols-2">
                <Detail label="Requested By" value={selectedApproval.requestedBy?.fullName ?? "User"} />
                <Detail label="Facility / Invoice" value={selectedApproval.facility?.name ?? selectedApproval.invoice?.invoiceNo ?? "N/A"} />
                <Detail label="Created" value={formatDateTime(selectedApproval.createdAt)} />
                <Detail label="Status" value={selectedApproval.status} />
              </div>
            </Panel>

            <Panel title="Change Summary">
              <div className="grid gap-4 md:grid-cols-2">
                <pre className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--foreground)]">
                  {JSON.stringify(selectedApproval.oldValues ?? {}, null, 2)}
                </pre>
                <pre className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--foreground)]">
                  {JSON.stringify(selectedApproval.newValues ?? {}, null, 2)}
                </pre>
              </div>
            </Panel>

            <Panel title="Review Action">
              <div className="space-y-4">
                <SelectField
                  label="Decision"
                  value={decision}
                  onChange={(value) => setDecision(value as "APPROVED" | "REJECTED" | "RETURNED")}
                  options={[
                    { label: "Approve", value: "APPROVED" },
                    { label: "Reject", value: "REJECTED" },
                    { label: "Return", value: "RETURNED" },
                  ]}
                />
                <TextAreaField label="Reason" value={reviewNotes} onChange={setReviewNotes} rows={5} />
                <div className="flex justify-end gap-3">
                  <ActionButton tone="ghost" onClick={() => setSelectedApproval(null)}>Close</ActionButton>
                  <ActionButton onClick={() => void submitDecision()} disabled={saving}>
                    {saving ? "Saving..." : "Submit Decision"}
                  </ActionButton>
                </div>
              </div>
            </Panel>
          </div>
        ) : null}
      </Drawer>
    </PageScaffold>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
