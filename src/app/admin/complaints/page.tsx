"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageSquareText, RefreshCw } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Drawer,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
} from "@/components/admin/Workflow";
import { apiFetch, formatDateTime, loadSession, type Session } from "@/lib/portal";

type Complaint = {
  id: string;
  reference: string;
  type: string;
  priority?: string;
  description: string;
  status: string;
  createdAt: string;
  resolutionNotes?: string | null;
  attachments?: string[] | null;
  facility?: { name: string } | null;
  assignedTo?: { fullName: string } | null;
};

export default function ComplaintsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [status, setStatus] = useState("IN_PROGRESS");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiFetch<Complaint[]>("/complaints", undefined, session.accessToken);
      setComplaints(list);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load complaints.");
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

  const filtered = complaints.filter((c) => {
    const matchesSearch = [c.reference, c.type, c.status, c.facility?.name]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesFilter = filter === "All" || c.status === filter;
    return matchesSearch && matchesFilter;
  });

  const stats = useMemo(() => {
    return {
      open: complaints.filter((complaint) => complaint.status === "OPEN").length,
      progress: complaints.filter((complaint) => complaint.status === "IN_PROGRESS").length,
      escalated: complaints.filter((complaint) => complaint.status === "ESCALATED").length,
      resolved: complaints.filter((complaint) =>
        ["RESOLVED", "CLOSED"].includes(complaint.status),
      ).length,
    };
  }, [complaints]);

  async function updateComplaint(nextStatus: string, assignToCurrentUser = false) {
    if (!session || !selectedComplaint) {
      return;
    }
    try {
      await apiFetch(
        `/complaints/${selectedComplaint.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: nextStatus,
            assignedToId: assignToCurrentUser ? session.user.id : undefined,
            resolutionNotes: notes,
          }),
        },
        session.accessToken,
      );
      setMessage(`Complaint ${selectedComplaint.reference} updated.`);
      setSelectedComplaint(null);
      setNotes("");
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update complaint.");
    }
  }

  return (
    <PageScaffold
      title="Complaints"
      description="Synchronize client complaints with the admin operations desk, assign ownership, and track the full resolution trail."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Complaints" }]}
      actions={
        <ActionButton tone="ghost" onClick={() => void refresh()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </ActionButton>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open" value={String(stats.open)} tone="orange" />
        <StatCard label="In Progress" value={String(stats.progress)} tone="neutral" />
        <StatCard label="Escalated" value={String(stats.escalated)} tone="red" />
        <StatCard label="Resolved / Closed" value={String(stats.resolved)} tone="green" />
      </section>

      <Panel
        title="Complaint Desk"
        description="Assign complaints, reply with notes, resolve issues, close completed cases, or escalate service risks."
        actions={
          <div className="flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search reference, category, or facility"
              className="min-w-[240px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
            />
            <div className="min-w-[200px]">
              <SelectField
                label="Status"
                value={filter}
                onChange={setFilter}
                options={[
                  { label: "All", value: "All" },
                  { label: "OPEN", value: "OPEN" },
                  { label: "IN_PROGRESS", value: "IN_PROGRESS" },
                  { label: "RESOLVED", value: "RESOLVED" },
                  { label: "ESCALATED", value: "ESCALATED" },
                  { label: "CLOSED", value: "CLOSED" },
                ]}
              />
            </div>
          </div>
        }
      >
        <TableShell
          head={["Reference", "Facility", "Category", "Priority", "Assigned Staff", "Status", "Created", "Actions"]}
          rows={filtered.map((c) => [
            c.reference,
            c.facility?.name ?? "Facility",
            c.type,
            c.priority ?? "MEDIUM",
            c.assignedTo?.fullName ?? "Unassigned",
            c.status,
            formatDateTime(c.createdAt),
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedComplaint(c);
                setStatus(c.status === "OPEN" ? "IN_PROGRESS" : c.status);
                setNotes(c.resolutionNotes ?? "");
              }}
              className="text-sm font-medium text-[#0B5D3B] hover:underline"
            >
              Open
            </button>,
          ])}
          loading={loading}
          empty="No complaints found."
        />
      </Panel>

      <Drawer
        open={Boolean(selectedComplaint)}
        title={selectedComplaint ? selectedComplaint.reference : "Complaint"}
        description="Complaint detail, response notes, and action timeline."
        onClose={() => setSelectedComplaint(null)}
      >
        {selectedComplaint ? (
          <div className="space-y-4">
            <Panel title="Complaint Overview">
              <div className="grid gap-4 md:grid-cols-2">
                <Summary label="Facility" value={selectedComplaint.facility?.name ?? "Facility"} />
                <Summary label="Category" value={selectedComplaint.type} />
                <Summary label="Priority" value={selectedComplaint.priority ?? "MEDIUM"} />
                <Summary label="Assigned Staff" value={selectedComplaint.assignedTo?.fullName ?? "Unassigned"} />
              </div>
              <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-4 text-sm text-[var(--foreground)]">
                {selectedComplaint.description}
              </div>
            </Panel>

            <Panel title="Action Timeline">
              <div className="space-y-3">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
                  Created: {formatDateTime(selectedComplaint.createdAt)}
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
                  Current Status: {selectedComplaint.status}
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
                  Resolution Notes: {selectedComplaint.resolutionNotes ?? "Awaiting update"}
                </div>
              </div>
            </Panel>

            <Panel title="Workflow Actions">
              <div className="space-y-4">
                <SelectField
                  label="Status"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { label: "IN_PROGRESS", value: "IN_PROGRESS" },
                    { label: "RESOLVED", value: "RESOLVED" },
                    { label: "CLOSED", value: "CLOSED" },
                    { label: "ESCALATED", value: "ESCALATED" },
                  ]}
                />
                <TextAreaField label="Reply / Resolution Notes" value={notes} onChange={setNotes} rows={6} />
                <div className="flex flex-wrap gap-3">
                  <ActionButton tone="ghost" onClick={() => void updateComplaint("IN_PROGRESS", true)}>
                    Assign
                  </ActionButton>
                  <ActionButton tone="ghost" onClick={() => void updateComplaint(status)}>
                    <MessageSquareText className="h-4 w-4" />
                    Reply
                  </ActionButton>
                  <ActionButton onClick={() => void updateComplaint("RESOLVED")}>Resolve</ActionButton>
                  <ActionButton tone="secondary" onClick={() => void updateComplaint("CLOSED")}>Close</ActionButton>
                  <ActionButton tone="danger" onClick={() => void updateComplaint("ESCALATED")}>Escalate</ActionButton>
                </div>
              </div>
            </Panel>
          </div>
        ) : null}
      </Drawer>
    </PageScaffold>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}
