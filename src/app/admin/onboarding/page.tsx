"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, ImagePlus, ShieldCheck, Upload, XCircle } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Panel,
  SelectField,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  canReviewApprovals,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { fileToDataUrl } from "@/lib/admin-workflows";

type SignupRequest = {
  id: string;
  facilityName: string;
  facilityType: string;
  contactPerson: string;
  email: string;
  phone: string;
  status: string;
  createdAt: string;
  state: string;
  lga: string;
  rejectionReason?: string | null;
  generatedUsername?: string | null;
};

type Settings = {
  kgRate?: number | string | null;
};

export default function OnboardingPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [activeTab, setActiveTab] = useState<"new" | "approvals">("new");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<SignupRequest[]>([]);
  const [globalKgRate, setGlobalKgRate] = useState("400");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "HOSPITAL",
    address: "",
    state: "Lagos",
    city: "Lagos",
    lga: "",
    contactPerson: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    useGlobalKgRate: "YES",
    customKgRate: "400",
    fixedMonthlyRate: "50000",
    invoiceCycle: "MONTHLY",
    billingType: "KG_BASED",
    collectionFrequency: "WEEKLY",
    outstandingBalance: "",
    previousDebt: "",
    previousUnpaidInvoice: "",
    outstandingReason: "",
    invoiceDueDate: "",
    outstandingNotes: "",
    notes: "",
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  async function loadData() {
    if (!session) {
      return;
    }

    const [requests, settings] = await Promise.all([
      apiFetch<SignupRequest[]>("/signup-requests", undefined, session.accessToken),
      apiFetch<Settings>("/settings", undefined, session.accessToken),
    ]);
    setRequests(requests);
    setGlobalKgRate(String(Number(settings.kgRate ?? 400)));
    setForm((current) => ({
      ...current,
      customKgRate: current.useGlobalKgRate === "YES" ? String(Number(settings.kgRate ?? 400)) : current.customKgRate,
    }));
  }

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const [requests, settings] = await Promise.all([
          apiFetch<SignupRequest[]>("/signup-requests", undefined, session.accessToken),
          apiFetch<Settings>("/settings", undefined, session.accessToken),
        ]);
        if (!mounted) {
          return;
        }
        setRequests(requests);
        setGlobalKgRate(String(Number(settings.kgRate ?? 400)));
        setForm((current) => ({
          ...current,
          customKgRate: current.useGlobalKgRate === "YES" ? String(Number(settings.kgRate ?? 400)) : current.customKgRate,
        }));
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load onboarding data.");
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

  async function handleLogoUpload(file?: File | null) {
    if (!file) {
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setLogoPreview(dataUrl);
  }

  async function handleCreateFacility(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const result = await apiFetch<{
        generatedCode: string;
        onboardingInvoice?: { invoiceNo: string } | null;
      }>(
        "/facilities",
        {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            type: form.type,
            address: form.address,
            city: form.city,
            state: form.state,
            lga: form.lga,
            contactPerson: form.contactPerson,
            phone: form.phone,
            email: form.email,
            password: form.password,
            confirmPassword: form.confirmPassword,
            logoUrl: logoPreview,
            billingType: form.billingType,
            ratePerKg: Number(form.useGlobalKgRate === "YES" ? globalKgRate : form.customKgRate),
            fixedMonthlyRate: Number(form.fixedMonthlyRate),
            invoiceCycle: form.invoiceCycle,
            collectionFrequency: form.collectionFrequency,
            outstandingBalance: form.outstandingBalance ? Number(form.outstandingBalance) : undefined,
            previousDebt: form.previousDebt ? Number(form.previousDebt) : undefined,
            previousUnpaidInvoice: form.previousUnpaidInvoice ? Number(form.previousUnpaidInvoice) : undefined,
            outstandingReason: form.outstandingReason || undefined,
            invoiceDueDate: form.invoiceDueDate || undefined,
            outstandingNotes: form.outstandingNotes || undefined,
            notes: form.notes || undefined,
          }),
        },
        session.accessToken,
      );
      setMessage(
        result.onboardingInvoice?.invoiceNo
          ? `Facility ${form.name} onboarded successfully. Facility code ${result.generatedCode} was generated and invoice ${result.onboardingInvoice.invoiceNo} was created.`
          : `Facility ${form.name} onboarded successfully. Facility code ${result.generatedCode} was generated and login details were emailed automatically.`,
      );
      setForm({
        name: "",
        type: "HOSPITAL",
        address: "",
        state: "Lagos",
        city: "Lagos",
        lga: "",
        contactPerson: "",
        phone: "",
        email: "",
        password: "",
        confirmPassword: "",
        useGlobalKgRate: "YES",
        customKgRate: globalKgRate,
        fixedMonthlyRate: "50000",
        invoiceCycle: "MONTHLY",
        billingType: "KG_BASED",
        collectionFrequency: "WEEKLY",
        outstandingBalance: "",
        previousDebt: "",
        previousUnpaidInvoice: "",
        outstandingReason: "",
        invoiceDueDate: "",
        outstandingNotes: "",
        notes: "",
      });
      setLogoPreview(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Onboarding failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(id: string, decision: "APPROVE" | "REJECT" | "REQUEST_MODIFICATION") {
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const result = await apiFetch<{ credentials?: { username?: string; password?: string; facilityCode?: string } }>(
        `/signup-requests/${id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reviewedById: session.user.id,
            decision,
            notes:
              decision === "REQUEST_MODIFICATION"
                ? "Please update onboarding details and resubmit."
                : decision === "REJECT"
                  ? "Onboarding request rejected after review."
                  : undefined,
          }),
        },
        session.accessToken,
      );
      await loadData();
      if (decision === "APPROVE" && result.credentials) {
        setMessage(
          `Onboarding approved. Username: ${result.credentials.username ?? "generated"} | Password: ${result.credentials.password ?? "generated"} | Facility Code: ${result.credentials.facilityCode ?? "generated"}`,
        );
      } else {
        setMessage(`Request ${decision.toLowerCase().replaceAll("_", " ")} successfully.`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Review action failed.");
    } finally {
      setBusy(false);
    }
  }

  const pendingRequests = requests.filter((request) => request.status === "SUBMITTED" || request.status === "UNDER_REVIEW");

  return (
    <PageScaffold
      title="Onboarding Operations"
      description="Create live facility records and process onboarding approvals with role-controlled actions."
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Onboarding" }]}
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending Approvals" value={String(pendingRequests.length)} tone="orange" icon={<Clock3 className="h-4 w-4" />} />
        <StatCard label="Approved" value={String(requests.filter((item) => item.status === "APPROVED").length)} tone="green" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Rejected" value={String(requests.filter((item) => item.status === "REJECTED").length)} tone="red" icon={<XCircle className="h-4 w-4" />} />
        <StatCard label="Global KG Rate" value={`₦${Number(globalKgRate).toLocaleString("en-NG")} / KG`} tone="neutral" icon={<ShieldCheck className="h-4 w-4" />} />
      </section>

      <div className="flex flex-wrap gap-3">
        <ActionButton tone={activeTab === "new" ? "primary" : "ghost"} onClick={() => setActiveTab("new")}>
          New Onboarding
        </ActionButton>
        <ActionButton tone={activeTab === "approvals" ? "primary" : "ghost"} onClick={() => setActiveTab("approvals")}>
          Onboarding Approvals
        </ActionButton>
      </div>

      {activeTab === "new" ? (
        <Panel title="New Onboarding" description="Create a facility record with billing setup, logo upload, and service defaults.">
          <form className="grid gap-6" onSubmit={handleCreateFacility}>
            <div className="grid gap-6 lg:grid-cols-[0.4fr_1fr]">
              <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-5">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--foreground)]">
                  <ImagePlus className="h-4 w-4" />
                  Facility Logo Upload
                </div>
                <p className="mt-2 text-sm text-[var(--muted)]">Accepts JPG, PNG, and WEBP. Preview is stored with the facility record.</p>
                <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-[var(--border)] bg-white p-6 text-center">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Facility preview" className="h-28 w-28 rounded-3xl border border-[var(--border)] object-cover" />
                  ) : (
                    <div className="flex h-28 w-28 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-50 to-orange-50 text-[#0B5D3B]">
                      <Upload className="h-8 w-8" />
                    </div>
                  )}
                  <span className="text-sm text-[var(--muted)]">Upload logo</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(event) => void handleLogoUpload(event.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="grid gap-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <TextField label="Facility Name" value={form.name} onChange={(value) => setForm((current) => ({ ...current, name: value }))} />
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    Facility code is generated automatically in the format <strong>JPA-ABC-0001</strong> and becomes the official login username.
                  </div>
                  <SelectField
                    label="Facility Type"
                    value={form.type}
                    onChange={(value) => setForm((current) => ({ ...current, type: value }))}
                    options={[
                      { label: "Hospital", value: "HOSPITAL" },
                      { label: "Clinic", value: "CLINIC" },
                      { label: "Laboratory", value: "LABORATORY" },
                      { label: "Diagnostic Centre", value: "DIAGNOSTIC_CENTRE" },
                    ]}
                  />
                  <SelectField
                    label="Collection Frequency"
                    value={form.collectionFrequency}
                    onChange={(value) => setForm((current) => ({ ...current, collectionFrequency: value }))}
                    options={[
                      { label: "Daily", value: "DAILY" },
                      { label: "Weekly", value: "WEEKLY" },
                      { label: "Twice Weekly", value: "TWICE_WEEKLY" },
                      { label: "Bi-weekly", value: "BI_WEEKLY" },
                      { label: "Monthly", value: "MONTHLY" },
                    ]}
                  />
                  <TextField label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
                  <TextField label="State" value={form.state} onChange={(value) => setForm((current) => ({ ...current, state: value }))} />
                  <TextField label="City" value={form.city} onChange={(value) => setForm((current) => ({ ...current, city: value }))} />
                  <TextField label="LGA" value={form.lga} onChange={(value) => setForm((current) => ({ ...current, lga: value }))} />
                  <TextField label="Contact Person" value={form.contactPerson} onChange={(value) => setForm((current) => ({ ...current, contactPerson: value }))} />
                  <TextField label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
                  <TextField label="Email" type="email" value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} />
                  <TextField label="Password" type="password" value={form.password} onChange={(value) => setForm((current) => ({ ...current, password: value }))} />
                  <TextField label="Confirm Password" type="password" value={form.confirmPassword} onChange={(value) => setForm((current) => ({ ...current, confirmPassword: value }))} />
                </div>

                <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
                  <div className="text-base font-semibold text-[var(--foreground)]">Billing Setup</div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <SelectField
                      label="Billing Model"
                      value={form.billingType}
                      onChange={(value) => setForm((current) => ({ ...current, billingType: value }))}
                      options={[
                        { label: "KG Based", value: "KG_BASED" },
                        { label: "Fixed Contract", value: "FIXED" },
                      ]}
                    />
                    <SelectField
                      label="Invoice Cycle"
                      value={form.invoiceCycle}
                      onChange={(value) => setForm((current) => ({ ...current, invoiceCycle: value }))}
                      options={[
                        { label: "Weekly", value: "WEEKLY" },
                        { label: "Monthly", value: "MONTHLY" },
                        { label: "Quarterly", value: "QUARTERLY" },
                      ]}
                    />
                    <SelectField
                      label="KG Rate Source"
                      value={form.useGlobalKgRate}
                      onChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          useGlobalKgRate: value,
                          customKgRate: value === "YES" ? globalKgRate : current.customKgRate,
                        }))
                      }
                      options={[
                        { label: `Use Global KG Rate (₦${Number(globalKgRate).toLocaleString("en-NG")})`, value: "YES" },
                        { label: "Use Custom KG Rate", value: "NO" },
                      ]}
                    />
                    <TextField
                      label="KG Rate"
                      type="number"
                      value={form.useGlobalKgRate === "YES" ? globalKgRate : form.customKgRate}
                      disabled={form.useGlobalKgRate === "YES"}
                      onChange={(value) => setForm((current) => ({ ...current, customKgRate: value }))}
                    />
                    <TextField
                      label="Monthly Service Charge"
                      type="number"
                      value={form.fixedMonthlyRate}
                      onChange={(value) => setForm((current) => ({ ...current, fixedMonthlyRate: value }))}
                    />
                    <div className="rounded-2xl border border-orange-100 bg-orange-50 px-4 py-3 text-sm text-orange-700">
                      Suggested charge options: ₦50,000, ₦100,000, or ₦250,000 depending on contract scope.
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
                  <div className="text-base font-semibold text-[var(--foreground)]">Outstanding Balance Setup</div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Outstanding Balance"
                      type="number"
                      value={form.outstandingBalance}
                      onChange={(value) => setForm((current) => ({ ...current, outstandingBalance: value }))}
                    />
                    <TextField
                      label="Previous Debt"
                      type="number"
                      value={form.previousDebt}
                      onChange={(value) => setForm((current) => ({ ...current, previousDebt: value }))}
                    />
                    <TextField
                      label="Previous Unpaid Invoice"
                      type="number"
                      value={form.previousUnpaidInvoice}
                      onChange={(value) => setForm((current) => ({ ...current, previousUnpaidInvoice: value }))}
                    />
                    <TextField
                      label="Invoice Due Date"
                      type="date"
                      value={form.invoiceDueDate}
                      onChange={(value) => setForm((current) => ({ ...current, invoiceDueDate: value }))}
                    />
                    <TextField
                      label="Reason"
                      value={form.outstandingReason}
                      onChange={(value) => setForm((current) => ({ ...current, outstandingReason: value }))}
                    />
                    <TextAreaField
                      label="Notes"
                      value={form.outstandingNotes}
                      onChange={(value) => setForm((current) => ({ ...current, outstandingNotes: value }))}
                    />
                  </div>
                  <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-700">
                    If any amount is entered here, the backend creates an invoice immediately, assigns it to the facility, updates the outstanding balance, and emails the facility automatically.
                  </div>
                </div>

                <TextAreaField label="Implementation Notes" value={form.notes} onChange={(value) => setForm((current) => ({ ...current, notes: value }))} />
              </div>
            </div>

            <div className="flex justify-end">
              <ActionButton type="submit" disabled={busy}>
                Create Facility Record
              </ActionButton>
            </div>
          </form>
        </Panel>
      ) : (
        <Panel title="Onboarding Approvals" description="Review pending facilities and complete the approval workflow.">
          {!canReviewApprovals(session?.user.role ?? "CLIENT_SERVICE_OFFICER") ? (
            <div className="mb-4 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-700">
              Only Super Admin can approve, reject, or request modifications for onboarding approvals.
            </div>
          ) : null}
          <TableShell
            head={["Facility", "Type", "Contact", "Location", "Status", "Requested", "Actions"]}
            rows={pendingRequests.map((request) => [
              request.facilityName,
              request.facilityType.replaceAll("_", " "),
              `${request.contactPerson} • ${request.phone}`,
              `${request.state}, ${request.lga}`,
              request.status,
              formatDateTime(request.createdAt),
              <div key={request.id} className="flex flex-wrap gap-2">
                <ActionButton
                  tone="primary"
                  disabled={!canReviewApprovals(session?.user.role ?? "CLIENT_SERVICE_OFFICER") || busy}
                  onClick={() => void handleReview(request.id, "APPROVE")}
                >
                  Approve
                </ActionButton>
                <ActionButton
                  tone="danger"
                  disabled={!canReviewApprovals(session?.user.role ?? "CLIENT_SERVICE_OFFICER") || busy}
                  onClick={() => void handleReview(request.id, "REJECT")}
                >
                  Reject
                </ActionButton>
                <ActionButton
                  tone="secondary"
                  disabled={!canReviewApprovals(session?.user.role ?? "CLIENT_SERVICE_OFFICER") || busy}
                  onClick={() => void handleReview(request.id, "REQUEST_MODIFICATION")}
                >
                  Request Modification
                </ActionButton>
              </div>,
            ])}
            loading={loading}
            empty="No pending onboarding approvals."
          />

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            {requests.slice(0, 6).map((request) => (
              <div key={request.id} className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">{request.facilityName}</div>
                    <div className="text-sm text-[var(--muted)]">{request.email}</div>
                  </div>
                  <Badge
                    label={request.status}
                    tone={request.status === "APPROVED" ? "green" : request.status === "REJECTED" ? "red" : "orange"}
                  />
                </div>
                <div className="mt-4 text-sm text-[var(--muted)]">
                  {request.contactPerson} • {request.phone} • {request.state}, {request.lga}
                </div>
                {request.rejectionReason ? (
                  <div className="mt-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-700">
                    {request.rejectionReason}
                  </div>
                ) : null}
                {request.generatedUsername ? (
                  <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                    Login username generated: {request.generatedUsername}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </PageScaffold>
  );
}
