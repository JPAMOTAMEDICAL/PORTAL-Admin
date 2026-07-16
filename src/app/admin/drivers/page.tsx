"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CarFront, Mail, Plus, ShieldCheck, UserCircle2 } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Modal,
  Panel,
  StatCard,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  buildPortalAssetUrl,
  formatDate,
  loadSession,
  type Session,
} from "@/lib/portal";
import { fileToDataUrl } from "@/lib/admin-workflows";

type DriverRoute = {
  id: string;
  plannedDate: string;
  status: string;
};

type Driver = {
  id: string;
  fullName: string;
  employeeId?: string | null;
  phone?: string | null;
  email: string;
  address?: string | null;
  photoUrl?: string | null;
  licenseNumber?: string | null;
  status: string;
  routes: DriverRoute[];
};

type OfficerGroup = {
  officerId: string;
  officerName: string;
  routeCount: number;
  routes: Array<{ id: string; plannedDate: string; status: string; driver?: { fullName: string } | null }>;
};

export default function DriversPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [groups, setGroups] = useState<OfficerGroup[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    employeeId: "",
    phone: "",
    email: "",
    address: "",
    licenseNumber: "",
    password: "Welcome@123",
  });

  async function loadData() {
    if (!session) {
      return;
    }

    const driverRequest = apiFetch<Driver[]>("/drivers", undefined, session.accessToken);
    const groupsRequest =
      session.user.role === "SUPER_ADMIN"
        ? apiFetch<OfficerGroup[]>("/drivers/officer-groups/all", undefined, session.accessToken)
        : Promise.resolve([]);

    const [drivers, groups] = await Promise.all([driverRequest, groupsRequest]);
    setDrivers(drivers);
    setGroups(groups);
  }

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) {
        return;
      }
      setLoading(true);
      try {
        const driverRequest = apiFetch<Driver[]>("/drivers", undefined, session.accessToken);
        const groupsRequest =
          session.user.role === "SUPER_ADMIN"
            ? apiFetch<OfficerGroup[]>("/drivers/officer-groups/all", undefined, session.accessToken)
            : Promise.resolve([]);
        const [drivers, groups] = await Promise.all([driverRequest, groupsRequest]);
        if (!mounted) {
          return;
        }
        setDrivers(drivers);
        setGroups(groups);
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load drivers.");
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

  async function handlePhotoUpload(file?: File | null) {
    if (!file) {
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setPhotoPreview(dataUrl);
  }

  async function handleCreateDriver(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(
        "/drivers",
        {
          method: "POST",
          body: JSON.stringify({
            fullName: form.fullName,
            employeeId: form.employeeId,
            phone: form.phone,
            email: form.email,
            address: form.address,
            licenseNumber: form.licenseNumber,
            password: form.password,
            photoUrl: photoPreview,
          }),
        },
        session.accessToken,
      );
      await loadData();
      setModalOpen(false);
      setMessage(`Driver ${form.fullName} added successfully.`);
      setForm({
        fullName: "",
        employeeId: "",
        phone: "",
        email: "",
        address: "",
        licenseNumber: "",
        password: "Welcome@123",
      });
      setPhotoPreview(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to create driver.");
    } finally {
      setBusy(false);
    }
  }

  const awaitingRoute = drivers.filter((driver) => !driver.routes.length).length;

  return (
    <PageScaffold
      title="Driver Management"
      description="Manage driver profiles, assigned routes, and officer route groups from one operational board."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Drivers" },
      ]}
      actions={
        <ActionButton onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Driver
        </ActionButton>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Drivers" value={String(drivers.filter((driver) => driver.status === "ACTIVE").length)} tone="green" icon={<UserCircle2 className="h-4 w-4" />} />
        <StatCard label="Awaiting Route" value={String(awaitingRoute)} tone="orange" icon={<CarFront className="h-4 w-4" />} />
        <StatCard label="Assigned Routes" value={String(drivers.reduce((sum, driver) => sum + driver.routes.length, 0))} tone="neutral" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="Super Admin Groups" value={String(groups.length)} tone="red" icon={<Mail className="h-4 w-4" />} />
      </section>

      <Panel title="Driver Board" description="Each driver card shows route assignment, status, and direct route access.">
        <div className="grid gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-60 animate-pulse rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
              ))
            : drivers.map((driver) => {
                const assignedRoute = driver.routes[0];
                return (
                  <article key={driver.id} className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
                    <div className="flex items-start gap-4">
                      {driver.photoUrl ? (
                        <img src={buildPortalAssetUrl(driver.photoUrl)} alt={driver.fullName} className="h-16 w-16 rounded-3xl border border-[var(--border)] object-cover" />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-50 to-orange-50 text-[#0B5D3B]">
                          <UserCircle2 className="h-8 w-8" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-lg font-semibold text-[var(--foreground)]">{driver.fullName}</div>
                          <Badge label={driver.status} tone={driver.status === "ACTIVE" ? "green" : "orange"} />
                        </div>
                        <div className="mt-1 text-sm text-[var(--muted)]">{driver.employeeId ?? "No employee ID"}</div>
                        <div className="mt-3 space-y-1 text-sm text-[var(--muted)]">
                          <div>{driver.phone ?? "No phone"}</div>
                          <div>{assignedRoute ? `Assigned Route: ${formatDate(assignedRoute.plannedDate)}` : "Assigned Route: None"}</div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {assignedRoute ? (
                        <Link
                          href={`/admin/routes/${assignedRoute.id}`}
                          className="inline-flex items-center gap-2 rounded-2xl border border-[#0B5D3B] bg-[#0B5D3B] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#094d31]"
                        >
                          Open Route
                        </Link>
                      ) : (
                        <ActionButton tone="ghost">Awaiting Route</ActionButton>
                      )}
                    </div>
                  </article>
                );
              })}
        </div>
      </Panel>

      {session?.user.role === "SUPER_ADMIN" ? (
        <Panel title="Routes By Client Officer" description="Super Admin view of route ownership grouped by client service officer.">
          <div className="grid gap-4 xl:grid-cols-2">
            {groups.map((group) => (
              <article key={group.officerId} className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-muted)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-semibold text-[var(--foreground)]">{group.officerName}</div>
                    <div className="text-sm text-[var(--muted)]">{group.routeCount} Routes</div>
                  </div>
                  <Badge label={`${group.routeCount} routes`} tone="blue" />
                </div>
                <div className="mt-4 space-y-3">
                  {group.routes.map((route) => (
                    <div key={route.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white px-4 py-3 text-sm">
                      <div>
                        <div className="font-medium text-[var(--foreground)]">{formatDate(route.plannedDate)}</div>
                        <div className="text-[var(--muted)]">{route.driver?.fullName ?? "No driver assigned"}</div>
                      </div>
                      <Link href={`/admin/routes/${route.id}`} className="text-[#0B5D3B] hover:underline">
                        Open Route
                      </Link>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </Panel>
      ) : null}

      <Modal
        open={modalOpen}
        title="Add Driver"
        description="Create a new driver profile for route assignment and manifest execution."
        onClose={() => setModalOpen(false)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateDriver}>
          <div className="md:col-span-2 rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-5">
            <div className="text-sm font-medium text-[var(--foreground)]">Photo</div>
            <label className="mt-3 flex cursor-pointer items-center gap-4 rounded-3xl border border-[var(--border)] bg-white p-4">
              {photoPreview ? (
                <img src={photoPreview} alt="Driver preview" className="h-16 w-16 rounded-2xl border border-[var(--border)] object-cover" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-orange-50 text-[#0B5D3B]">
                  <UserCircle2 className="h-8 w-8" />
                </div>
              )}
              <div className="text-sm text-[var(--muted)]">Upload driver photo</div>
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => void handlePhotoUpload(event.target.files?.[0])} />
            </label>
          </div>
          <TextField label="Name" value={form.fullName} onChange={(value) => setForm((current) => ({ ...current, fullName: value }))} />
          <TextField label="Employee ID" value={form.employeeId} onChange={(value) => setForm((current) => ({ ...current, employeeId: value.toUpperCase() }))} />
          <TextField label="Phone" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
          <TextField label="Email" type="email" value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} />
          <TextField label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
          <TextField label="License Number" value={form.licenseNumber} onChange={(value) => setForm((current) => ({ ...current, licenseNumber: value }))} />
          <TextField label="Temporary Password" value={form.password} onChange={(value) => setForm((current) => ({ ...current, password: value }))} />
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy}>
              Create Driver
            </ActionButton>
          </div>
        </form>
      </Modal>
    </PageScaffold>
  );
}
