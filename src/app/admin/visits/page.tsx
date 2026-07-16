"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, Download, Plus, Route, Search } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { buildReference, downloadCsv, downloadSimplePdf, smartFacilitySearch } from "@/lib/admin-workflows";

type Facility = {
  id: string;
  name: string;
  code: string;
  contactPerson: string;
};

type Visit = {
  id: string;
  purpose: string;
  notes?: string | null;
  outcome?: string | null;
  followUpRequired?: boolean;
  followUpDate?: string | null;
  createdAt: string;
  status: string;
  facility?: { name: string; code: string } | null;
  staff?: { fullName: string } | null;
};

export default function VisitsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [query, setQuery] = useState("");
  const [facilitySearch, setFacilitySearch] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [form, setForm] = useState({
    facilityId: "",
    purpose: "WASTE_COLLECTION",
    notes: "",
    outcome: "",
    followUpRequired: "NO",
    followUpDate: today(),
  });
  const [reportForm, setReportForm] = useState({
    range: "DAILY",
    export: "PDF",
  });

  async function loadData() {
    if (!session) {
      return;
    }
    const [visits, facilities] = await Promise.all([
      apiFetch<Visit[]>("/visits", undefined, session.accessToken),
      apiFetch<Facility[]>("/facilities", undefined, session.accessToken),
    ]);
    setVisits(visits);
    setFacilities(facilities);
  }

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const [visits, facilities] = await Promise.all([
          apiFetch<Visit[]>("/visits", undefined, session.accessToken),
          apiFetch<Facility[]>("/facilities", undefined, session.accessToken),
        ]);
        if (!mounted) {
          return;
        }
        setVisits(visits);
        setFacilities(facilities);
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load visits.");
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
  }, [session]);

  const filteredVisits = visits.filter((item) =>
    [item.facility?.name, item.facility?.code, item.staff?.fullName, item.purpose, item.status]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const facilitySuggestions = smartFacilitySearch(facilities, facilitySearch).slice(0, 6);

  async function handleCreateVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(
        "/visits",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: form.facilityId,
            staffId: session.user.id,
            purpose: form.purpose,
            notes: form.notes,
            outcome: form.outcome,
            followUpRequired: form.followUpRequired === "YES",
            followUpDate: form.followUpRequired === "YES" ? form.followUpDate : undefined,
            clientReference: buildReference("VIS"),
          }),
        },
        session.accessToken,
      );
      await loadData();
      setVisitModalOpen(false);
      setMessage("Visit created successfully.");
      setForm({
        facilityId: "",
        purpose: "WASTE_COLLECTION",
        notes: "",
        outcome: "",
        followUpRequired: "NO",
        followUpDate: today(),
      });
      setFacilitySearch("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Visit creation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteVisit(id: string) {
    if (!session) {
      return;
    }
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(
        `/visits/${id}/complete`,
        {
          method: "POST",
          body: JSON.stringify({ notes: "Completed from visits module." }),
        },
        session.accessToken,
      );
      await loadData();
      setMessage("Visit marked as completed.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update visit.");
    } finally {
      setBusy(false);
    }
  }

  function downloadReport() {
    const rows = visitsByRange(filteredVisits, reportForm.range);
    const exportRows = [
      ["Facility", "Visit Type", "Officer", "Time", "Outcome", "Status"],
      ...rows.map((item) => [
        item.facility?.name ?? "N/A",
        item.purpose.replaceAll("_", " "),
        item.staff?.fullName ?? "N/A",
        formatDateTime(item.createdAt),
        item.outcome ?? item.notes ?? "N/A",
        item.status,
      ]),
    ];

    if (reportForm.export === "EXCEL") {
      downloadCsv("visit-report.csv", exportRows);
    } else {
      downloadSimplePdf("Visit Report", exportRows.map((row) => row.join(" | ")), "visit-report.pdf");
    }
    setReportModalOpen(false);
    setMessage(`${reportForm.range.toLowerCase()} visit report downloaded.`);
  }

  return (
    <PageScaffold
      title="Visit Operations"
      description="Record live facility visits for collections, invoice delivery, follow-ups, complaint resolution, and compliance inspections."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Visits" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/service-monitoring"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            <Route className="h-4 w-4" />
            Service Monitoring
          </Link>
          <ActionButton tone="secondary" onClick={() => setReportModalOpen(true)}>
            <Download className="h-4 w-4" />
            Visit Report
          </ActionButton>
          <ActionButton onClick={() => setVisitModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Visit
          </ActionButton>
        </div>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today" value={String(visitsByRange(visits, "DAILY").length)} tone="green" icon={<ClipboardCheck className="h-4 w-4" />} />
        <StatCard label="Follow-up Required" value={String(visits.filter((item) => item.followUpRequired).length)} tone="orange" icon={<Search className="h-4 w-4" />} />
        <StatCard label="Completed" value={String(visits.filter((item) => item.status === "COMPLETED").length)} tone="neutral" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Pending" value={String(visits.filter((item) => item.status !== "COMPLETED").length)} tone="red" icon={<Route className="h-4 w-4" />} />
      </section>

      <Panel title="Visit Register" description="Search facility visits and close incomplete visit records.">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search visits"
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-4 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        </div>
        <div className="mt-4">
          <TableShell
            head={["Facility", "Visit Type", "Officer", "Time", "Outcome", "Status", "Action"]}
            rows={filteredVisits.map((item) => [
              `${item.facility?.name ?? "N/A"} (${item.facility?.code ?? "N/A"})`,
              item.purpose.replaceAll("_", " "),
              item.staff?.fullName ?? "N/A",
              formatDateTime(item.createdAt),
              item.outcome ?? item.notes ?? "Pending update",
              item.status,
              <ActionButton
                key={item.id}
                tone="ghost"
                disabled={item.status === "COMPLETED" || busy}
                onClick={() => void handleCompleteVisit(item.id)}
              >
                Mark Complete
              </ActionButton>,
            ])}
            loading={loading}
            empty="No visit records are available right now."
          />
        </div>
      </Panel>

      <Modal
        open={visitModalOpen}
        title="New Visit"
        description="Capture facility visits even when no collection is recorded."
        onClose={() => setVisitModalOpen(false)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateVisit}>
          <div className="md:col-span-2">
            <div className="text-sm font-medium text-[var(--foreground)]">Facility</div>
            <div className="mt-2 rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <input
                value={facilitySearch}
                onChange={(event) => setFacilitySearch(event.target.value)}
                placeholder="Search facility"
                className="w-full rounded-2xl border border-[var(--border)] bg-white px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
              />
              <div className="mt-3 grid gap-2">
                {facilitySuggestions.map((facility) => (
                  <button
                    key={facility.id}
                    type="button"
                    onClick={() => {
                      setForm((current) => ({ ...current, facilityId: facility.id }));
                      setFacilitySearch(`${facility.name} (${facility.code})`);
                    }}
                    className={`rounded-2xl border px-4 py-3 text-left text-sm ${
                      form.facilityId === facility.id
                        ? "border-[#0B5D3B] bg-emerald-50 text-[#0B5D3B]"
                        : "border-[var(--border)] bg-white text-[var(--foreground)]"
                    }`}
                  >
                    <div className="font-medium">{facility.name}</div>
                    <div className="text-[var(--muted)]">{facility.code} • {facility.contactPerson}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <SelectField
            label="Visit Type"
            value={form.purpose}
            onChange={(value) => setForm((current) => ({ ...current, purpose: value }))}
            options={[
              { label: "Collection", value: "WASTE_COLLECTION" },
              { label: "Invoice Delivery", value: "INVOICE_DELIVERY" },
              { label: "Follow-up", value: "PAYMENT_FOLLOW_UP" },
              { label: "Complaint Resolution", value: "COMPLAINT_RESOLUTION" },
              { label: "Compliance Inspection", value: "COMPLIANCE_INSPECTION" },
            ]}
          />
          <TextField label="Officer" value={session?.user.fullName ?? "Current User"} onChange={() => undefined} disabled />
          <TextField label="Outcome" value={form.outcome} onChange={(value) => setForm((current) => ({ ...current, outcome: value }))} />
          <SelectField
            label="Follow-up Required"
            value={form.followUpRequired}
            onChange={(value) => setForm((current) => ({ ...current, followUpRequired: value }))}
            options={[
              { label: "No", value: "NO" },
              { label: "Yes", value: "YES" },
            ]}
          />
          {form.followUpRequired === "YES" ? (
            <TextField label="Follow-up Date" type="date" value={form.followUpDate} onChange={(value) => setForm((current) => ({ ...current, followUpDate: value }))} />
          ) : null}
          <div className="md:col-span-2">
            <TextAreaField label="Notes" value={form.notes} onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />
          </div>
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setVisitModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy}>
              Save Visit
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={reportModalOpen}
        title="Visit Report"
        description="Download daily, weekly, or monthly visit activity."
        onClose={() => setReportModalOpen(false)}
        footer={
          <>
            <ActionButton tone="ghost" onClick={() => setReportModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton onClick={downloadReport}>
              Download
            </ActionButton>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Range"
            value={reportForm.range}
            onChange={(value) => setReportForm((current) => ({ ...current, range: value }))}
            options={[
              { label: "Daily Visit Report", value: "DAILY" },
              { label: "Weekly Visit Report", value: "WEEKLY" },
              { label: "Monthly Visit Report", value: "MONTHLY" },
            ]}
          />
          <SelectField
            label="Export"
            value={reportForm.export}
            onChange={(value) => setReportForm((current) => ({ ...current, export: value }))}
            options={[
              { label: "PDF", value: "PDF" },
              { label: "Excel", value: "EXCEL" },
            ]}
          />
        </div>
      </Modal>
    </PageScaffold>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function visitsByRange(visits: Visit[], range: string) {
  const now = new Date();
  const start =
    range === "DAILY"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : range === "WEEKLY"
        ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        : new Date(now.getFullYear(), now.getMonth(), 1);

  return visits.filter((item) => new Date(item.createdAt) >= start);
}
