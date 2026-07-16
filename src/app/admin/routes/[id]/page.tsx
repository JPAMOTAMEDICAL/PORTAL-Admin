"use client";

import { useEffect, useMemo, useState } from "react";
import { Fuel, MapPinned, Printer, Route, Timer, Truck } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import { ActionButton, Badge, Panel, StatCard } from "@/components/admin/Workflow";
import { apiFetch, formatDate, formatNumber, loadSession, type Session } from "@/lib/portal";
import { downloadSimplePdf, printHtmlDocument } from "@/lib/admin-workflows";

type RouteStop = {
  facilityId: string;
  facilityName: string;
  sequence: number;
  reason?: string | null;
  gpsCoordinates?: string | null;
};

type RouteCollection = {
  id: string;
  facilityId: string;
  manifestNo: string;
  weightKg: number;
  collectionTime: string;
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
  driver?: { fullName: string; phone?: string | null; employeeId?: string | null } | null;
  createdBy?: { fullName: string } | null;
  vehicle?: { plateNumber: string } | null;
  collections: RouteCollection[];
};

export default function RouteDetailPage({ params }: { params: { id: string } }) {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [route, setRoute] = useState<RoutePlan | null>(null);

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const route = await apiFetch<RoutePlan>(`/routes/${params.id}`, undefined, session.accessToken);
        if (mounted) {
          setRoute(route);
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
  }, [params.id, session]);

  function exportDriverCopy() {
    downloadSimplePdf(
      "Driver Route Copy",
      [
        `Route Date: ${formatDate(route?.plannedDate)}`,
        `Driver: ${route?.driver?.fullName ?? "Unassigned"}`,
        `Vehicle: ${route?.vehicle?.plateNumber ?? "TBD"}`,
        `Stops: ${route?.stops.length ?? 0}`,
        ...(route?.stops.map((stop) => `Stop ${stop.sequence}: ${stop.facilityName} (${formatRouteReason(stop.reason)})`) ?? []),
      ],
      `route-${route?.id ?? "driver-copy"}.pdf`,
    );
  }

  function printRoute() {
    printHtmlDocument(
      "Route Plan",
      `
      <h1>Route Plan</h1>
      <p class="muted">${formatDate(route?.plannedDate)} • ${route?.driver?.fullName ?? "Unassigned"}</p>
      <div class="grid">
        <div class="card"><strong>Distance</strong><br/>${formatNumber(route?.optimizedDist)} km</div>
        <div class="card"><strong>Travel Time</strong><br/>${route?.estimatedTravelTimeMinutes ?? 0} min</div>
      </div>
      <table>
        <tr><th>Stop</th><th>Facility</th><th>Reason</th></tr>
        ${(route?.stops ?? [])
          .map((stop) => `<tr><td>${stop.sequence}</td><td>${stop.facilityName}</td><td>${formatRouteReason(stop.reason)}</td></tr>`)
          .join("")}
      </table>
      `,
    );
  }

  return (
    <PageScaffold
      title={route ? `Route for ${formatDate(route.plannedDate)}` : "Route Detail"}
      description="Operational route detail with stop sequence, driver copy, export, and Google Maps handoff."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Routes", href: "/admin/routes" },
        { label: route ? formatDate(route.plannedDate) : "..." },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={exportDriverCopy}>
            Export Route PDF
          </ActionButton>
          <ActionButton tone="secondary" onClick={printRoute}>
            <Printer className="h-4 w-4" />
            Print
          </ActionButton>
          <ActionButton onClick={exportDriverCopy}>
            Driver Copy
          </ActionButton>
        </div>
      }
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Distance" value={`${formatNumber(route?.optimizedDist)} km`} tone="green" icon={<MapPinned className="h-4 w-4" />} />
        <StatCard label="Travel Time" value={`${route?.estimatedTravelTimeMinutes ?? 0} min`} tone="orange" icon={<Timer className="h-4 w-4" />} />
        <StatCard label="Estimated Fuel" value={`${formatNumber(route?.estimatedFuelLitres)} L`} tone="neutral" icon={<Fuel className="h-4 w-4" />} />
        <StatCard label="Number of Stops" value={String(route?.stops.length ?? 0)} tone="red" icon={<Truck className="h-4 w-4" />} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Panel title="Dispatch Overview" description="Route ownership, vehicle allocation, and live completion status.">
          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard label="Driver">{route?.driver?.fullName ?? "Unassigned"}</InfoCard>
            <InfoCard label="Employee ID">{route?.driver?.employeeId ?? "N/A"}</InfoCard>
            <InfoCard label="Vehicle">{route?.vehicle?.plateNumber ?? "TBD"}</InfoCard>
            <InfoCard label="Officer">{route?.createdBy?.fullName ?? "System"}</InfoCard>
            <InfoCard label="Status">
              <Badge
                label={route?.status ?? "N/A"}
                tone={route?.status === "COMPLETED" ? "green" : route?.status === "IN_PROGRESS" ? "orange" : "neutral"}
              />
            </InfoCard>
            <InfoCard label="Completed Stops">{String(route?.collections.length ?? 0)}</InfoCard>
          </div>
          {route?.googleMapsUrl ? (
            <>
              <a
                href={route.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-medium text-orange-700 transition hover:bg-orange-100"
              >
                <Route className="h-4 w-4" />
                Open Interactive Map
              </a>
              <div className="mt-4 overflow-hidden rounded-3xl border border-[var(--border)]">
                <iframe
                  src={route.googleMapsUrl}
                  title={`Interactive route map ${route.id}`}
                  className="h-80 w-full bg-white"
                  loading="lazy"
                />
              </div>
            </>
          ) : null}
        </Panel>

        <Panel title="Stop Sequence" description="AI-generated stop order with progress updates from collection entries.">
          <div className="space-y-3">
            {loading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="h-20 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
              ))
            ) : (
              route?.stops.map((stop) => {
                const completed = route.collections.some((collection) => collection.facilityId === stop.facilityId);
                return (
                  <div key={`${stop.facilityId}-${stop.sequence}`} className="rounded-2xl border border-[var(--border)] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[var(--foreground)]">Stop {stop.sequence}: {stop.facilityName}</div>
                        <div className="mt-1 text-sm text-[var(--muted)]">{formatRouteReason(stop.reason)}</div>
                      </div>
                      <Badge label={completed ? "Completed" : "Pending"} tone={completed ? "green" : "orange"} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Panel>
      </section>
    </PageScaffold>
  );
}

function formatRouteReason(reason?: string | null) {
  if (typeof reason !== "string" || !reason.trim()) {
    return "Route stop";
  }

  return reason.replaceAll("_", " ");
}

function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm text-[var(--foreground)]">{children}</div>
    </div>
  );
}
