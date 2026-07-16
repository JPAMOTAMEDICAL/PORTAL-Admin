"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Building2, Clock3, FilePlus2, History, PencilLine, Phone, Plus, Search, Sparkles } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Drawer,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  buildPortalAssetUrl,
  formatCurrency,
  formatDate,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { buildReference, smartFacilitySearch } from "@/lib/admin-workflows";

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
  ratePerKg?: number | null;
  fixedMonthlyRate?: number | null;
  invoiceCycle?: string | null;
  collectionFrequency: string;
  outstandingBalance: number;
  status: string;
};

type Collection = {
  id: string;
  facilityId: string;
  manifestNo: string;
  wasteType: string;
  weightKg: number;
  collectionTime: string;
  status: string;
};

type Invoice = {
  id: string;
  facilityId: string;
  invoiceNo: string;
  amountDue: number;
  dueDate: string;
  status: string;
};

type EditForm = {
  name: string;
  address: string;
  city: string;
  state: string;
  contactPerson: string;
  phone: string;
  email: string;
  ratePerKg: string;
  fixedMonthlyRate: string;
  invoiceCycle: string;
  collectionFrequency: string;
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

export default function FacilitiesPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editFacility, setEditFacility] = useState<Facility | null>(null);
  const [invoiceFacility, setInvoiceFacility] = useState<Facility | null>(null);
  const [collectionFacility, setCollectionFacility] = useState<Facility | null>(null);
  const [historyFacility, setHistoryFacility] = useState<Facility | null>(null);
  const [historyCollections, setHistoryCollections] = useState<Collection[]>([]);
  const [historyInvoices, setHistoryInvoices] = useState<Invoice[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [editForm, setEditForm] = useState<EditForm>({
    name: "",
    address: "",
    city: "",
    state: "",
    contactPerson: "",
    phone: "",
    email: "",
    ratePerKg: "400",
    fixedMonthlyRate: "50000",
    invoiceCycle: "MONTHLY",
    collectionFrequency: "WEEKLY",
  });
  const [invoiceForm, setInvoiceForm] = useState({
    amountDue: "50000",
    dueDate: nextDate(7),
    periodStart: monthStart(),
    periodEnd: monthEnd(),
  });
  const [invoicePreview, setInvoicePreview] = useState<InvoicePreview | null>(null);
  const [collectionForm, setCollectionForm] = useState({
    date: today(),
    weightKg: "0",
    wasteType: "INFECTIOUS",
    manifestNo: buildReference("MAN"),
    notes: "",
  });

  async function loadFacilities() {
    if (!session) {
      return;
    }

    const list = await apiFetch<Facility[]>("/facilities", undefined, session.accessToken);
    setFacilities(list);
  }

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const list = await apiFetch<Facility[]>("/facilities", undefined, session.accessToken);
        if (mounted) {
          setFacilities(list);
        }
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load facilities.");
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

  const filtered = smartFacilitySearch(facilities, query);
  const totalFixedCharges = facilities.reduce((sum, facility) => sum + Number(facility.fixedMonthlyRate ?? 0), 0);
  const activeFacilities = facilities.filter((facility) => facility.status === "ACTIVE").length;

  function openEdit(facility: Facility) {
    setEditFacility(facility);
    setEditForm({
      name: facility.name,
      address: facility.address,
      city: facility.city ?? "",
      state: facility.state ?? "",
      contactPerson: facility.contactPerson,
      phone: facility.phone,
      email: facility.email,
      ratePerKg: String(Number(facility.ratePerKg ?? 400)),
      fixedMonthlyRate: String(Number(facility.fixedMonthlyRate ?? 50000)),
      invoiceCycle: facility.invoiceCycle ?? "MONTHLY",
      collectionFrequency: facility.collectionFrequency,
    });
  }

  function openInvoice(facility: Facility) {
    setInvoiceFacility(facility);
    setInvoiceForm({
      amountDue: "0",
      dueDate: nextDate(14),
      periodStart: monthStart(),
      periodEnd: monthEnd(),
    });
  }

  useEffect(() => {
    if (
      !invoiceFacility ||
      !session?.accessToken ||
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
          facilityId: invoiceFacility.id,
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
            : "Unable to calculate the invoice preview.",
        );
      });

    return () => {
      active = false;
    };
  }, [
    invoiceFacility,
    invoiceForm.dueDate,
    invoiceForm.periodEnd,
    invoiceForm.periodStart,
    session?.accessToken,
  ]);

  function openCollection(facility: Facility) {
    setCollectionFacility(facility);
    setCollectionForm({
      date: today(),
      weightKg: "0",
      wasteType: "INFECTIOUS",
      manifestNo: buildReference("MAN"),
      notes: "",
    });
  }

  async function openHistory(facility: Facility) {
    if (!session) {
      return;
    }

    setHistoryFacility(facility);
    setHistoryLoading(true);
    try {
      const [collections, invoices] = await Promise.all([
        apiFetch<Collection[]>(`/collections?facilityId=${facility.id}`, undefined, session.accessToken),
        apiFetch<Invoice[]>(`/invoices?facilityId=${facility.id}`, undefined, session.accessToken),
      ]);
      setHistoryCollections(collections);
      setHistoryInvoices(invoices);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to load facility history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await action();
      setFeedback(successMessage);
      await loadFacilities();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEditFacility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !editFacility) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        `/facilities/${editFacility.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            ...editForm,
            ratePerKg: Number(editForm.ratePerKg),
            fixedMonthlyRate: Number(editForm.fixedMonthlyRate),
          }),
        },
        session.accessToken,
      );
      setEditFacility(null);
    }, "Facility profile updated.");
  }

  async function handleCreateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !invoiceFacility) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/invoices",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: invoiceFacility.id,
            dueDate: invoiceForm.dueDate,
            periodStart: invoiceForm.periodStart,
            periodEnd: invoiceForm.periodEnd,
            generatedById: session.user.id,
          }),
        },
        session.accessToken,
      );
      setInvoiceFacility(null);
    }, `Invoice generated for ${invoiceFacility.name}.`);
  }

  async function handleCreateCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !collectionFacility) {
      return;
    }

    await runAction(async () => {
      await apiFetch(
        "/collections",
        {
          method: "POST",
          body: JSON.stringify({
            facilityId: collectionFacility.id,
            driverId: session.user.id,
            collectionTime: `${collectionForm.date}T08:00:00`,
            weightKg: Number(collectionForm.weightKg),
            wasteType: collectionForm.wasteType,
            manifestNo: collectionForm.manifestNo,
            notes: collectionForm.notes,
            deviceInfo: "admin-facility-registry",
            gpsLocation: "",
          }),
        },
        session.accessToken,
      );
      setCollectionFacility(null);
    }, `Collection recorded for ${collectionFacility.name}.`);
  }

  return (
    <PageScaffold
      title="Master Facility Registry"
      description="Manage healthcare facilities as live operational accounts with billing, collections, invoices, and service status in one enterprise registry."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Facilities" }]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/onboarding"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            <Plus className="h-4 w-4" />
            Onboard Facility
          </Link>
        </div>
      }
    >
      {feedback ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{feedback}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Facilities" value={String(facilities.length)} tone="green" icon={<Building2 className="h-4 w-4" />} />
        <StatCard label="Active Facilities" value={String(activeFacilities)} tone="orange" icon={<Sparkles className="h-4 w-4" />} />
        <StatCard label="Monthly Fixed Charges" value={formatCurrency(totalFixedCharges)} tone="neutral" icon={<FilePlus2 className="h-4 w-4" />} />
        <StatCard label="Outstanding Balances" value={formatCurrency(facilities.reduce((sum, facility) => sum + Number(facility.outstandingBalance), 0))} tone="red" icon={<Clock3 className="h-4 w-4" />} />
      </section>

      <Panel
        title="Registry Search"
        description="Find facilities by name, facility code, or contact person."
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search master registry"
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-4 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        </div>
      </Panel>

      <section className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-72 animate-pulse rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
            ))
          : filtered.map((facility) => (
              <article key={facility.id} className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {facility.logoUrl ? (
                      <img
                        src={buildPortalAssetUrl(facility.logoUrl)}
                        alt={facility.name}
                        className="h-14 w-14 rounded-2xl border border-[var(--border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-orange-50 text-[#0B5D3B]">
                        <Building2 className="h-6 w-6" />
                      </div>
                    )}
                    <div>
                      <h2 className="text-lg font-semibold text-[var(--foreground)]">{facility.name}</h2>
                      <div className="mt-1 text-sm text-[var(--muted)]">{facility.code}</div>
                    </div>
                  </div>
                  <Badge
                    label={facility.status}
                    tone={facility.status === "ACTIVE" ? "green" : facility.status === "PENDING" ? "orange" : "red"}
                  />
                </div>

                <div className="mt-5 grid gap-3 text-sm text-[var(--muted)] md:grid-cols-2">
                  <InfoItem label="Contact Person" value={facility.contactPerson} />
                  <InfoItem label="Phone" value={facility.phone} icon={<Phone className="h-4 w-4" />} />
                  <InfoItem label="Email" value={facility.email} />
                  <InfoItem label="Collection Status" value={facility.collectionFrequency.replaceAll("_", " ")} />
                  <InfoItem label="Current Monthly Charge" value={formatCurrency(facility.fixedMonthlyRate)} />
                  <InfoItem label="Current KG Rate" value={`${formatCurrency(facility.ratePerKg)} / KG`} />
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    href={`/admin/facilities/${facility.id}`}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[#0B5D3B] bg-[#0B5D3B] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#094d31]"
                  >
                    View Profile
                  </Link>
                  <ActionButton tone="ghost" onClick={() => openEdit(facility)}>
                    <PencilLine className="h-4 w-4" />
                    Edit
                  </ActionButton>
                  <ActionButton tone="secondary" onClick={() => openInvoice(facility)}>
                    <FilePlus2 className="h-4 w-4" />
                    Generate Invoice
                  </ActionButton>
                  <ActionButton tone="ghost" onClick={() => openCollection(facility)}>
                    <Plus className="h-4 w-4" />
                    Add Collection
                  </ActionButton>
                  <ActionButton tone="ghost" onClick={() => void openHistory(facility)}>
                    <History className="h-4 w-4" />
                    View History
                  </ActionButton>
                </div>
              </article>
            ))}
      </section>

      {!loading && !filtered.length ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-10 text-center text-sm text-[var(--muted)]">
          No facilities match the current search.
        </div>
      ) : null}

      <Modal
        open={Boolean(editFacility)}
        title={editFacility ? `Edit ${editFacility.name}` : "Edit Facility"}
        description="Update billing, contact, and service profile information."
        onClose={() => setEditFacility(null)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleEditFacility}>
          <TextField label="Facility Name" value={editForm.name} onChange={(value) => setEditForm((current) => ({ ...current, name: value }))} />
          <TextField label="Address" value={editForm.address} onChange={(value) => setEditForm((current) => ({ ...current, address: value }))} />
          <TextField label="City" value={editForm.city} onChange={(value) => setEditForm((current) => ({ ...current, city: value }))} />
          <TextField label="State" value={editForm.state} onChange={(value) => setEditForm((current) => ({ ...current, state: value }))} />
          <TextField label="Contact Person" value={editForm.contactPerson} onChange={(value) => setEditForm((current) => ({ ...current, contactPerson: value }))} />
          <TextField label="Phone" value={editForm.phone} onChange={(value) => setEditForm((current) => ({ ...current, phone: value }))} />
          <TextField label="Email" value={editForm.email} onChange={(value) => setEditForm((current) => ({ ...current, email: value }))} />
          <TextField label="KG Rate" type="number" value={editForm.ratePerKg} onChange={(value) => setEditForm((current) => ({ ...current, ratePerKg: value }))} />
          <TextField label="Monthly Charge" type="number" value={editForm.fixedMonthlyRate} onChange={(value) => setEditForm((current) => ({ ...current, fixedMonthlyRate: value }))} />
          <SelectField
            label="Invoice Cycle"
            value={editForm.invoiceCycle}
            onChange={(value) => setEditForm((current) => ({ ...current, invoiceCycle: value }))}
            options={[
              { label: "Weekly", value: "WEEKLY" },
              { label: "Monthly", value: "MONTHLY" },
              { label: "Quarterly", value: "QUARTERLY" },
            ]}
          />
          <SelectField
            label="Collection Frequency"
            value={editForm.collectionFrequency}
            onChange={(value) => setEditForm((current) => ({ ...current, collectionFrequency: value }))}
            options={[
              { label: "Daily", value: "DAILY" },
              { label: "Weekly", value: "WEEKLY" },
              { label: "Twice Weekly", value: "TWICE_WEEKLY" },
              { label: "Bi-weekly", value: "BI_WEEKLY" },
              { label: "Monthly", value: "MONTHLY" },
            ]}
          />
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setEditFacility(null)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy}>
              Save Changes
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(invoiceFacility)}
        title={invoiceFacility ? `Generate Invoice for ${invoiceFacility.name}` : "Generate Invoice"}
        description="Create a new invoice directly from the facility registry."
        onClose={() => {
          setInvoiceFacility(null);
          setInvoicePreview(null);
        }}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateInvoice}>
          <TextField label="Due Date" type="date" value={invoiceForm.dueDate} onChange={(value) => setInvoiceForm((current) => ({ ...current, dueDate: value }))} />
          <TextField label="Period Start" type="date" value={invoiceForm.periodStart} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodStart: value }))} />
          <TextField label="Period End" type="date" value={invoiceForm.periodEnd} onChange={(value) => setInvoiceForm((current) => ({ ...current, periodEnd: value }))} />
          <div className="md:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-sm font-semibold text-[var(--foreground)]">Calculated Invoice Preview</div>
            {invoicePreview ? (
              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <PreviewItem label="Invoice Number" value={invoicePreview.invoiceNo} />
                <PreviewItem label="Billing Type" value={invoicePreview.billingType.replaceAll("_", " ")} />
                <PreviewItem label="Total Weight" value={`${Number(invoicePreview.totalWeight).toFixed(2)} KG`} />
                <PreviewItem label="Amount Due" value={formatCurrency(invoicePreview.amountDue)} />
              </div>
            ) : (
              <div className="mt-3 text-sm text-[var(--muted)]">
                Select the billing period to calculate the invoice automatically.
              </div>
            )}
          </div>
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setInvoiceFacility(null)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy || !invoicePreview}>
              Generate Invoice
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(collectionFacility)}
        title={collectionFacility ? `Add Collection for ${collectionFacility.name}` : "Add Collection"}
        description="Record a new waste collection directly against the facility."
        onClose={() => setCollectionFacility(null)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateCollection}>
          <TextField label="Collection Date" type="date" value={collectionForm.date} onChange={(value) => setCollectionForm((current) => ({ ...current, date: value }))} />
          <TextField label="KG Collected" type="number" value={collectionForm.weightKg} onChange={(value) => setCollectionForm((current) => ({ ...current, weightKg: value }))} />
          <SelectField
            label="Waste Type"
            value={collectionForm.wasteType}
            onChange={(value) => setCollectionForm((current) => ({ ...current, wasteType: value }))}
            options={[
              { label: "Infectious", value: "INFECTIOUS" },
              { label: "Sharps", value: "SHARPS" },
              { label: "Pathological", value: "PATHOLOGICAL" },
              { label: "General", value: "GENERAL" },
            ]}
          />
          <TextField label="Manifest Number" value={collectionForm.manifestNo} onChange={(value) => setCollectionForm((current) => ({ ...current, manifestNo: value }))} />
          <div className="md:col-span-2">
            <TextAreaField label="Notes" value={collectionForm.notes} onChange={(value) => setCollectionForm((current) => ({ ...current, notes: value }))} />
          </div>
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setCollectionFacility(null)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy}>
              Save Collection
            </ActionButton>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(historyFacility)}
        title={historyFacility ? `${historyFacility.name} History` : "Facility History"}
        description="Operational history across collections and invoices."
        onClose={() => setHistoryFacility(null)}
      >
        {historyLoading ? (
          <div className="grid gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            <Panel title="Recent Collections">
              <div className="space-y-3">
                {historyCollections.slice(0, 8).map((item) => (
                  <div key={item.id} className="rounded-2xl border border-[var(--border)] p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="font-medium text-[var(--foreground)]">{item.manifestNo}</div>
                      <Badge label={item.status} tone={item.status === "COMPLETED" ? "green" : "orange"} />
                    </div>
                    <div className="mt-2 text-[var(--muted)]">
                      {item.wasteType} • {item.weightKg} KG • {formatDateTime(item.collectionTime)}
                    </div>
                  </div>
                ))}
                {!historyCollections.length ? <div className="text-sm text-[var(--muted)]">No collection history found.</div> : null}
              </div>
            </Panel>

            <Panel title="Invoice History">
              <div className="space-y-3">
                {historyInvoices.slice(0, 8).map((item) => (
                  <div key={item.id} className="rounded-2xl border border-[var(--border)] p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="font-medium text-[var(--foreground)]">{item.invoiceNo}</div>
                      <Badge label={item.status} tone={item.status === "PAID" ? "green" : item.status === "OVERDUE" ? "red" : "orange"} />
                    </div>
                    <div className="mt-2 text-[var(--muted)]">
                      {formatCurrency(item.amountDue)} • Due {formatDate(item.dueDate)}
                    </div>
                  </div>
                ))}
                {!historyInvoices.length ? <div className="text-sm text-[var(--muted)]">No invoice history found.</div> : null}
              </div>
            </Panel>
          </div>
        )}
      </Drawer>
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

function InfoItem({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
      <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-sm text-[var(--foreground)]">{value}</div>
    </div>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function nextDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthStart() {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
}

function monthEnd() {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).toISOString().slice(0, 10);
}
