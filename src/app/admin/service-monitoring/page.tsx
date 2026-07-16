"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, ShieldCheck, Timer } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { Panel, StatCard } from "@/components/admin/Workflow";
import { apiFetch, formatDateTime, loadSession, type Session } from "@/lib/portal";

type Facility = {
  id: string;
  name: string;
  code: string;
  collectionFrequency: string;
};

type ServiceMonitoring = {
  facilityId: string;
  slaScore: number;
  complianceRate: number;
  missedCollections: number;
  collectionFrequency: string;
  lastCollectionDate: string;
  serviceStatus: string;
};

type OperationalSnapshot = {
  collections: Array<{
    id: string;
    manifestNo: string;
    collectionTime: string;
    facility?: { name: string } | null;
  }>;
  visits: Array<{
    id: string;
    purpose: string;
    createdAt: string;
    facility?: { name: string } | null;
  }>;
};

export default function ServiceMonitoringPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Array<{ facility: Facility; monitoring: ServiceMonitoring }>>([]);
  const [snapshot, setSnapshot] = useState<OperationalSnapshot>({ collections: [], visits: [] });

  useEffect(() => {
    let mounted = true;

    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const facilities = await apiFetch<Facility[]>("/facilities", undefined, session.accessToken);
        const [monitoring, dailyReport] = await Promise.all([
          Promise.all(
            facilities.map(async (facility) => ({
              facility,
              monitoring: await apiFetch<ServiceMonitoring>(
                `/facilities/${facility.id}/service-monitoring`,
                undefined,
                session.accessToken,
              ),
            })),
          ),
          apiFetch<OperationalSnapshot>("/reports/operational?range=daily", undefined, session.accessToken),
        ]);

        if (mounted) {
          setRows(monitoring);
          setSnapshot({
            collections: dailyReport.collections ?? [],
            visits: dailyReport.visits ?? [],
          });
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

  return (
    <PageScaffold
      title="Service Monitoring"
      description="Track missed pickups, upcoming visits, SLA compliance, and recent service activity from a live operations dashboard."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Service Monitoring" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/reports/daily"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            Daily Report
          </Link>
          <Link
            href="/admin/visits"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            Visits
          </Link>
        </div>
      }
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="SLA Score" value={`${Math.round(rows.reduce((sum, row) => sum + row.monitoring.slaScore, 0) / Math.max(rows.length, 1))}%`} tone="green" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="Due Soon" value={String(rows.filter((row) => row.monitoring.serviceStatus === "AMBER").length)} tone="orange" icon={<Activity className="h-4 w-4" />} />
        <StatCard label="Overdue" value={String(rows.filter((row) => row.monitoring.serviceStatus === "RED").length)} tone="red" icon={<AlertTriangle className="h-4 w-4" />} />
        <StatCard label="On Schedule" value={String(rows.filter((row) => row.monitoring.serviceStatus === "GREEN").length)} tone="neutral" icon={<ShieldCheck className="h-4 w-4" />} />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Panel title="Missed Services Alerts" description="Facilities requiring immediate operational follow-up.">
          <div className="space-y-3">
            {rows
              .filter((row) => row.monitoring.serviceStatus === "RED")
              .slice(0, 6)
              .map((row) => (
                <div key={row.facility.id} className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  <div className="font-semibold">{row.facility.name}</div>
                  <div className="mt-1">Missed pickups: {row.monitoring.missedCollections}</div>
                </div>
              ))}
            {!rows.filter((row) => row.monitoring.serviceStatus === "RED").length ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-5 text-sm text-[var(--muted)]">
                No critical service alerts right now.
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel title="Upcoming Visits" description="Recent visits that support compliance and relationship follow-up.">
          <div className="space-y-3">
            {snapshot.visits.slice(0, 6).map((visit) => (
              <div key={visit.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
                <div className="font-semibold">{visit.facility?.name ?? "Facility visit"}</div>
                <div className="mt-1 text-[var(--muted)]">{visit.purpose}</div>
                <div className="mt-1 text-[var(--muted)]">{formatDateTime(visit.createdAt)}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Recent Activities" description="Latest collection events from the field.">
          <div className="space-y-3">
            {snapshot.collections.slice(0, 6).map((collection) => (
              <div key={collection.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)]">
                <div className="font-semibold">{collection.facility?.name ?? "Facility"}</div>
                <div className="mt-1 text-[var(--muted)]">{collection.manifestNo}</div>
                <div className="mt-1 inline-flex items-center gap-2 text-[var(--muted)]">
                  <Timer className="h-4 w-4" />
                  {formatDateTime(collection.collectionTime)}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </section>

      <Panel title="SLA Monitoring Table" description="Operational compliance view for frequency, last collection, missed counts, and service status.">
        <TableShell
          head={["Facility", "Frequency", "Last Collection", "Compliance", "Missed", "Status"]}
          rows={rows.map((row) => [
            `${row.facility.name} (${row.facility.code})`,
            row.monitoring.collectionFrequency,
            formatDateTime(row.monitoring.lastCollectionDate),
            `${row.monitoring.complianceRate}%`,
            String(row.monitoring.missedCollections),
            row.monitoring.serviceStatus,
          ])}
          loading={loading}
          empty="No SLA records are available for the selected date range."
        />
      </Panel>
    </PageScaffold>
  );
}
