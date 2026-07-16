"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileText, Plus, Route, Search, Sparkles } from "lucide-react";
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
  formatDate,
  formatDateTime,
  formatNumber,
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

type Collection = {
  id: string;
  manifestNo: string;
  collectionTime: string;
  weightKg: number;
  wasteType: string;
  status: string;
  facility?: { id: string; name: string; code: string } | null;
  driver?: { fullName: string } | null;
  route?: { id: string; status: string } | null;
};

type RoutePlan = {
  id: string;
  plannedDate: string;
  status: string;
};

export default function CollectionsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [routes, setRoutes] = useState<RoutePlan[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [facilitySearch, setFacilitySearch] = useState("");
  const [form, setForm] = useState({
    facilityId: "",
    date: today(),
    weightKg: "0",
    wasteType: "INFECTIOUS",
    manifestNo: buildReference("MAN"),
    routeId: "",
    notes: "",
  });
  const [reportForm, setReportForm] = useState({
    range: "DAILY",
    export: "PDF",
    startDate: today(),
    endDate: today(),
  });

  async function loadData() {
    if (!session) {
      return;
    }

    const [collections, facilities, routes] = await Promise.all([
      apiFetch<Collection[]>("/collections", undefined, session.accessToken),
      apiFetch<Facility[]>("/facilities", undefined, session.accessToken),
      apiFetch<RoutePlan[]>("/routes", undefined, session.accessToken),
    ]);
    setCollections(collections);
    setFacilities(facilities);
    setRoutes(routes);
  }

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const [collections, facilities, routes] = await Promise.all([
          apiFetch<Collection[]>("/collections", undefined, session.accessToken),
          apiFetch<Facility[]>("/facilities", undefined, session.accessToken),
          apiFetch<RoutePlan[]>("/routes", undefined, session.accessToken),
        ]);
        if (!mounted) {
          return;
        }
        setCollections(collections);
        setFacilities(facilities);
        setRoutes(routes);
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load collections.");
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

  const filteredCollections = collections.filter((item) =>
    [item.manifestNo, item.facility?.name, item.facility?.code, item.driver?.fullName, item.wasteType]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const facilitySuggestions = smartFacilitySearch(facilities, facilitySearch).slice(0, 6);

  async function createCollection(status: "COMPLETED" | "DRAFT") {
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(
        "/collections",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: form.facilityId,
            driverId: session.user.id,
            collectionTime: `${form.date}T08:00:00`,
            weightKg: Number(form.weightKg),
            wasteType: form.wasteType,
            manifestNo: form.manifestNo,
            routeId: form.routeId || undefined,
            notes: form.notes,
            deviceInfo: "admin-collections",
            status,
          }),
        },
        session.accessToken,
      );
      await loadData();
      setCollectionModalOpen(false);
      setForm({
        facilityId: "",
        date: today(),
        weightKg: "0",
        wasteType: "INFECTIOUS",
        manifestNo: buildReference("MAN"),
        routeId: "",
        notes: "",
      });
      setFacilitySearch("");
      setMessage(
        status === "DRAFT"
          ? "Collection saved and manifest queued for verification."
          : "Collection recorded successfully.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Collection creation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await createCollection("COMPLETED");
  }

  function downloadReport() {
    const rows = collectionsByRange(filteredCollections, reportForm.range, reportForm.startDate, reportForm.endDate);
    const exportRows = [
      ["Manifest", "Facility", "Driver", "KG", "Waste Type", "Date", "Status"],
      ...rows.map((item) => [
        item.manifestNo,
        item.facility?.name ?? "N/A",
        item.driver?.fullName ?? "N/A",
        String(item.weightKg),
        item.wasteType,
        formatDateTime(item.collectionTime),
        item.status,
      ]),
    ];

    if (reportForm.export === "EXCEL") {
      downloadCsv("collections-report.csv", exportRows);
    } else {
      downloadSimplePdf(
        "Collections Report",
        exportRows.map((row) => row.join(" | ")),
        "collections-report.pdf",
      );
    }
    setReportModalOpen(false);
    setMessage(`${reportForm.range.toLowerCase()} collections report downloaded.`);
  }

  return (
    <PageScaffold
      title="Collections Operations"
      description="Record live waste pickups with typo-tolerant facility search, manifest workflow support, and report export actions."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Collections" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="secondary" onClick={() => setReportModalOpen(true)}>
            <Download className="h-4 w-4" />
            Download Reports
          </ActionButton>
          <ActionButton onClick={() => setCollectionModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Collection
          </ActionButton>
        </div>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Completed" value={String(collections.filter((item) => item.status === "COMPLETED").length)} tone="green" icon={<Sparkles className="h-4 w-4" />} />
        <StatCard label="Draft Manifests" value={String(collections.filter((item) => item.status === "DRAFT").length)} tone="orange" icon={<FileText className="h-4 w-4" />} />
        <StatCard label="KG Today" value={formatNumber(collectionsByRange(collections, "DAILY", today(), today()).reduce((sum, item) => sum + Number(item.weightKg), 0))} tone="neutral" icon={<Search className="h-4 w-4" />} />
        <StatCard label="Route-Linked" value={String(collections.filter((item) => item.route?.id).length)} tone="red" icon={<Route className="h-4 w-4" />} />
      </section>

      <Panel title="Collection Log" description="Search by manifest number, facility name, facility code, or driver.">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search collections"
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-4 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        </div>
        <div className="mt-4">
          <TableShell
            head={["Manifest", "Facility", "Driver", "KG", "Waste Type", "Date", "Status", "Manifest"]}
            rows={filteredCollections.map((item) => [
              item.manifestNo,
              `${item.facility?.name ?? "N/A"} (${item.facility?.code ?? "N/A"})`,
              item.driver?.fullName ?? "N/A",
              `${item.weightKg} KG`,
              item.wasteType,
              formatDateTime(item.collectionTime),
              item.status,
              <Link key={item.id} href={`/admin/manifests/${item.manifestNo}`} className="text-[#0B5D3B] hover:underline">
                Open Manifest
              </Link>,
            ])}
            loading={loading}
            empty="No collection records are available for the selected filters."
          />
        </div>
      </Panel>

      <Modal
        open={collectionModalOpen}
        title="New Collection"
        description="Smart collection entry with typo-tolerant facility search and optional manifest generation."
        onClose={() => setCollectionModalOpen(false)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSaveCollection}>
          <div className="md:col-span-2">
            <div className="text-sm font-medium text-[var(--foreground)]">Search Facility</div>
            <div className="mt-2 rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
              <input
                value={facilitySearch}
                onChange={(event) => setFacilitySearch(event.target.value)}
                placeholder="Facility name, code, or contact person"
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
                    className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                      form.facilityId === facility.id
                        ? "border-[#0B5D3B] bg-emerald-50 text-[#0B5D3B]"
                        : "border-[var(--border)] bg-white text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <div className="font-medium">{facility.name}</div>
                    <div className="text-[var(--muted)]">{facility.code} • {facility.contactPerson}</div>
                  </button>
                ))}
                {!facilitySuggestions.length ? <div className="text-sm text-[var(--muted)]">No facilities match yet. Try a name like &quot;Marigld&quot; to test typo correction.</div> : null}
              </div>
            </div>
          </div>
          <TextField label="Date" type="date" value={form.date} onChange={(value) => setForm((current) => ({ ...current, date: value }))} />
          <TextField label="KG Collected" type="number" value={form.weightKg} onChange={(value) => setForm((current) => ({ ...current, weightKg: value }))} />
          <SelectField
            label="Waste Type"
            value={form.wasteType}
            onChange={(value) => setForm((current) => ({ ...current, wasteType: value }))}
            options={[
              { label: "Infectious", value: "INFECTIOUS" },
              { label: "Sharps", value: "SHARPS" },
              { label: "Pathological", value: "PATHOLOGICAL" },
              { label: "General", value: "GENERAL" },
            ]}
          />
          <TextField label="Manifest Number" value={form.manifestNo} onChange={(value) => setForm((current) => ({ ...current, manifestNo: value }))} />
          <SelectField
            label="Linked Route"
            value={form.routeId}
            onChange={(value) => setForm((current) => ({ ...current, routeId: value }))}
            options={[
              { label: "No route", value: "" },
              ...routes.map((route) => ({
                label: `${formatDate(route.plannedDate)} • ${route.status}`,
                value: route.id,
              })),
            ]}
          />
          <div className="md:col-span-2">
            <TextAreaField label="Notes" value={form.notes} onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />
          </div>
          <div className="md:col-span-2 flex flex-wrap justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setCollectionModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton tone="secondary" disabled={busy} onClick={() => void createCollection("DRAFT")}>
              Save & Generate Manifest
            </ActionButton>
            <ActionButton type="submit" disabled={busy}>
              Save Collection
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={reportModalOpen}
        title="Download Reports"
        description="Export collections as PDF or Excel for daily, weekly, monthly, or custom ranges."
        onClose={() => setReportModalOpen(false)}
        footer={
          <>
            <ActionButton tone="ghost" onClick={() => setReportModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton onClick={downloadReport}>
              Download Report
            </ActionButton>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Report Range"
            value={reportForm.range}
            onChange={(value) => setReportForm((current) => ({ ...current, range: value }))}
            options={[
              { label: "Daily Report", value: "DAILY" },
              { label: "Weekly Report", value: "WEEKLY" },
              { label: "Monthly Report", value: "MONTHLY" },
              { label: "Custom Date Range", value: "CUSTOM" },
            ]}
          />
          <SelectField
            label="Export Format"
            value={reportForm.export}
            onChange={(value) => setReportForm((current) => ({ ...current, export: value }))}
            options={[
              { label: "PDF", value: "PDF" },
              { label: "Excel", value: "EXCEL" },
            ]}
          />
          {reportForm.range === "CUSTOM" ? (
            <>
              <TextField label="Start Date" type="date" value={reportForm.startDate} onChange={(value) => setReportForm((current) => ({ ...current, startDate: value }))} />
              <TextField label="End Date" type="date" value={reportForm.endDate} onChange={(value) => setReportForm((current) => ({ ...current, endDate: value }))} />
            </>
          ) : null}
        </div>
      </Modal>
    </PageScaffold>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function collectionsByRange(
  collections: Collection[],
  range: string,
  startDate: string,
  endDate: string,
) {
  const now = new Date();
  const start =
    range === "DAILY"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : range === "WEEKLY"
        ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        : range === "MONTHLY"
          ? new Date(now.getFullYear(), now.getMonth(), 1)
          : new Date(startDate);
  const end = range === "CUSTOM" ? new Date(`${endDate}T23:59:59`) : now;

  return collections.filter((item) => {
    const collectionDate = new Date(item.collectionTime);
    return collectionDate >= start && collectionDate <= end;
  });
}
