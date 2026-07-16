"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Fuel, MapPinned, Route, Timer, Truck } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  formatDate,
  formatNumber,
  loadSession,
  type Session,
} from "@/lib/portal";

type Driver = {
  id: string;
  fullName: string;
  employeeId?: string | null;
  status: string;
};

type RouteStop = {
  facilityId: string;
  facilityName: string;
  sequence: number;
  reason?: string | null;
  gpsCoordinates?: string | null;
};

type RoutePlan = {
  id: string;
  plannedDate: string;
  optimizedDist?: number | null;
  estimatedTravelTimeMinutes?: number | null;
  estimatedFuelLitres?: number | null;
  googleMapsUrl?: string | null;
  status: string;
  stops: RouteStop[];
  driver?: { fullName: string; phone?: string | null } | null;
  createdBy?: { fullName: string } | null;
  collections?: Array<{ facilityId: string }>;
};

export default function RoutesPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [routes, setRoutes] = useState<RoutePlan[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    driverId: "",
    plannedDate: today(),
  });

  async function loadData() {
    if (!session) {
      return;
    }

    const [routes, drivers] = await Promise.all([
      apiFetch<RoutePlan[]>("/routes", undefined, session.accessToken),
      apiFetch<Driver[]>("/drivers", undefined, session.accessToken),
    ]);
    setRoutes(routes);
    setDrivers(drivers.filter((driver) => driver.status === "ACTIVE"));
  }

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const [routes, drivers] = await Promise.all([
          apiFetch<RoutePlan[]>("/routes", undefined, session.accessToken),
          apiFetch<Driver[]>("/drivers", undefined, session.accessToken),
        ]);
        if (!mounted) {
          return;
        }
        setRoutes(routes);
        setDrivers(drivers.filter((driver) => driver.status === "ACTIVE"));
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load routes.");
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

  async function handleCreateRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const created = await apiFetch<RoutePlan>(
        "/routes/plan",
        {
          method: "POST",
          body: JSON.stringify({
            driverId: form.driverId,
            createdById: session.user.id,
            plannedDate: form.plannedDate,
          }),
        },
        session.accessToken,
      );
      await loadData();
      setModalOpen(false);
      setMessage(`Route planned successfully with ${created.stops.length} optimized stops.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Route planning failed.");
    } finally {
      setBusy(false);
    }
  }

  const totalStops = routes.reduce((sum, route) => sum + route.stops.length, 0);
  const completedStops = routes.reduce(
    (sum, route) =>
      sum + new Set((route.collections ?? []).map((collection) => collection.facilityId)).size,
    0,
  );

  return (
    <PageScaffold
      title="Route Planning Dashboard"
      description="Generate AI-assisted collection routes, review stop sequences, and dispatch Google Maps-ready driver plans."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Routes" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/drivers"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            Driver Board
          </Link>
          <ActionButton onClick={() => setModalOpen(true)}>
            Create Route
          </ActionButton>
        </div>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Routes" value={String(routes.length)} tone="green" icon={<Route className="h-4 w-4" />} />
        <StatCard label="Stops Planned" value={String(totalStops)} tone="orange" icon={<MapPinned className="h-4 w-4" />} />
        <StatCard label="Completed Stops" value={String(completedStops)} tone="neutral" icon={<Truck className="h-4 w-4" />} />
        <StatCard label="Coverage Rate" value={`${totalStops ? Math.round((completedStops / totalStops) * 100) : 0}%`} tone="red" icon={<Fuel className="h-4 w-4" />} />
      </section>

      <Panel title="Daily Route Board" description="Optimized route plans with sequence visualization, travel metrics, and Google Maps handoff.">
        <div className="grid gap-4">
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-52 animate-pulse rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
            ))
          ) : (
            routes.map((route) => (
              <article key={route.id} className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-semibold text-[var(--foreground)]">Route for {formatDate(route.plannedDate)}</h2>
                      <Badge
                        label={route.status}
                        tone={route.status === "COMPLETED" ? "green" : route.status === "IN_PROGRESS" ? "orange" : "neutral"}
                      />
                    </div>
                    <div className="mt-1 text-sm text-[var(--muted)]">
                      Driver: {route.driver?.fullName ?? "Unassigned"} • Officer: {route.createdBy?.fullName ?? "System"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {route.googleMapsUrl ? (
                      <a
                        href={route.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-medium text-orange-700 transition hover:bg-orange-100"
                      >
                        Open Google Maps
                      </a>
                    ) : null}
                    <Link
                      href={`/admin/routes/${route.id}`}
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#0B5D3B] bg-[#0B5D3B] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#094d31]"
                    >
                      Open Route
                    </Link>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-4">
                  <MetricTile icon={<MapPinned className="h-4 w-4" />} label="Distance" value={`${formatNumber(route.optimizedDist)} km`} />
                  <MetricTile icon={<Timer className="h-4 w-4" />} label="Travel Time" value={`${route.estimatedTravelTimeMinutes ?? 0} min`} />
                  <MetricTile icon={<Fuel className="h-4 w-4" />} label="Fuel" value={`${formatNumber(route.estimatedFuelLitres)} L`} />
                  <MetricTile icon={<Truck className="h-4 w-4" />} label="Stops" value={String(route.stops.length)} />
                </div>

                {route.googleMapsUrl ? (
                  <div className="mt-5 overflow-hidden rounded-3xl border border-[var(--border)]">
                    <iframe
                      src={route.googleMapsUrl}
                      title={`Interactive route map ${route.id}`}
                      className="h-72 w-full bg-white"
                      loading="lazy"
                    />
                  </div>
                ) : null}

                <div className="mt-5 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                  {route.stops.map((stop) => {
                    const completed = route.collections?.some((collection) => collection.facilityId === stop.facilityId);
                    return (
                      <div key={`${route.id}-${stop.sequence}`} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-sm font-semibold text-[var(--foreground)]">Stop {stop.sequence}</div>
                          <Badge label={completed ? "Completed" : "Pending"} tone={completed ? "green" : "orange"} />
                        </div>
                        <div className="mt-2 text-sm text-[var(--foreground)]">{stop.facilityName}</div>
                        <div className="mt-1 text-xs uppercase tracking-wide text-[var(--muted)]">
                          {formatRouteReason(stop.reason)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            ))
          )}

          {!loading && !routes.length ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-10 text-center text-sm text-[var(--muted)]">
              No route plans are available for the selected view.
            </div>
          ) : null}
        </div>
      </Panel>

      <Modal
        open={modalOpen}
        title="Create Route"
        description="The system detects facilities due today, missed collections, pending collections, and follow-up visits before optimizing the route."
        onClose={() => setModalOpen(false)}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateRoute}>
          <SelectField
            label="Assigned Driver"
            value={form.driverId}
            onChange={(value) => setForm((current) => ({ ...current, driverId: value }))}
            options={[
              { label: "Select driver", value: "" },
              ...drivers.map((driver) => ({
                label: `${driver.fullName}${driver.employeeId ? ` (${driver.employeeId})` : ""}`,
                value: driver.id,
              })),
            ]}
          />
          <TextField label="Planned Date" type="date" value={form.plannedDate} onChange={(value) => setForm((current) => ({ ...current, plannedDate: value }))} />
          <div className="md:col-span-2 rounded-3xl border border-orange-100 bg-orange-50 px-4 py-4 text-sm text-orange-700">
            AI route planning uses facility due dates, missed collections, and follow-up visits. The output includes stop sequence, distance, travel time, estimated fuel, and Google Maps handoff.
          </div>
          <div className="md:col-span-2 flex justify-end gap-3">
            <ActionButton tone="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" disabled={busy || !form.driverId}>
              Generate Optimized Route
            </ActionButton>
          </div>
        </form>
      </Modal>
    </PageScaffold>
  );
}

function formatRouteReason(reason?: string | null) {
  if (typeof reason !== "string" || !reason.trim()) {
    return "Route stop";
  }

  return reason.replaceAll("_", " ");
}

function MetricTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-[var(--muted)]">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-2 text-base font-semibold text-[var(--foreground)]">{value}</div>
    </div>
  );
}

function today() {
  return new Date().toISOString().slice(0, 10);
}
