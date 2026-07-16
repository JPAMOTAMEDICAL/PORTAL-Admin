"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileText, Printer, ShieldCheck, Truck } from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import { ActionButton, Badge, Panel, StatCard } from "@/components/admin/Workflow";
import { apiFetch, formatDateTime, loadSession, type Session } from "@/lib/portal";
import { downloadSimplePdf, printHtmlDocument } from "@/lib/admin-workflows";

type ManifestDetail = {
  id: string;
  manifestNo: string;
  collectionTime: string;
  weightKg: number;
  wasteType: string;
  notes?: string | null;
  signatureUrl?: string | null;
  photoUrls?: string[] | null;
  status: string;
  facility?: { name: string; code: string } | null;
  driver?: { fullName: string } | null;
  route?: {
    id: string;
    plannedDate: string;
    status: string;
    createdBy?: { fullName: string } | null;
    vehicle?: { plateNumber: string } | null;
  } | null;
};

export default function ManifestDetailPage({ params }: { params: { manifestNo: string } }) {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [manifest, setManifest] = useState<ManifestDetail | null>(null);

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) {
        return;
      }
      setLoading(true);
      try {
        const manifest = await apiFetch<ManifestDetail>(`/manifests/${params.manifestNo}`, undefined, session.accessToken);
        if (mounted) {
          setManifest(manifest);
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
  }, [params.manifestNo, session]);

  function downloadManifest() {
    downloadSimplePdf(
      `Manifest ${manifest?.manifestNo ?? ""}`,
      [
        `Facility: ${manifest?.facility?.name ?? "N/A"}`,
        `Route: ${manifest?.route?.id ?? "No Route"}`,
        `Collection Date: ${formatDateTime(manifest?.collectionTime)}`,
        `KG: ${manifest?.weightKg ?? 0}`,
        `Waste Type: ${manifest?.wasteType ?? "N/A"}`,
        `Driver: ${manifest?.driver?.fullName ?? "N/A"}`,
        `Officer: ${manifest?.route?.createdBy?.fullName ?? "System"}`,
        `Status: ${manifestStatus(manifest?.status ?? "DRAFT")}`,
      ],
      `${manifest?.manifestNo ?? "manifest"}.pdf`,
    );
  }

  function printManifest() {
    printHtmlDocument(
      `Manifest ${manifest?.manifestNo ?? ""}`,
      `
      <h1>Manifest ${manifest?.manifestNo ?? ""}</h1>
      <p class="muted">${manifest?.facility?.name ?? ""}</p>
      <table>
        <tr><th>Collection Date</th><td>${formatDateTime(manifest?.collectionTime)}</td></tr>
        <tr><th>KG</th><td>${manifest?.weightKg ?? 0}</td></tr>
        <tr><th>Waste Type</th><td>${manifest?.wasteType ?? ""}</td></tr>
        <tr><th>Status</th><td>${manifestStatus(manifest?.status ?? "DRAFT")}</td></tr>
      </table>
      `,
    );
  }

  return (
    <PageScaffold
      title={manifest ? `Manifest ${manifest.manifestNo}` : "Manifest Detail"}
      description="Official waste collection document with disposal trail, verification state, and compliance evidence."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Manifests", href: "/admin/manifests" },
        { label: manifest?.manifestNo ?? "..." },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="secondary" onClick={printManifest}>
            <Printer className="h-4 w-4" />
            Print Manifest
          </ActionButton>
          <ActionButton onClick={downloadManifest}>
            Download PDF
          </ActionButton>
        </div>
      }
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Manifest Number" value={manifest?.manifestNo ?? "N/A"} tone="green" icon={<FileText className="h-4 w-4" />} />
        <StatCard label="KG" value={String(manifest?.weightKg ?? 0)} tone="orange" icon={<Truck className="h-4 w-4" />} />
        <StatCard label="Driver" value={manifest?.driver?.fullName ?? "N/A"} tone="neutral" icon={<Truck className="h-4 w-4" />} />
        <StatCard label="Status" value={manifestStatus(manifest?.status ?? "DRAFT")} tone="red" icon={<CheckCircle2 className="h-4 w-4" />} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Panel title="Manifest Record" description="Core collection, route, and officer information.">
          <div className="grid gap-4 md:grid-cols-2">
            <InfoCard label="Facility">{manifest?.facility?.name ?? "N/A"}</InfoCard>
            <InfoCard label="Facility Code">{manifest?.facility?.code ?? "N/A"}</InfoCard>
            <InfoCard label="Route">{manifest?.route?.id ?? "No Route"}</InfoCard>
            <InfoCard label="Collection Date">{formatDateTime(manifest?.collectionTime)}</InfoCard>
            <InfoCard label="Waste Type">{manifest?.wasteType ?? "N/A"}</InfoCard>
            <InfoCard label="Driver">{manifest?.driver?.fullName ?? "N/A"}</InfoCard>
            <InfoCard label="Officer">{manifest?.route?.createdBy?.fullName ?? "System"}</InfoCard>
            <InfoCard label="Status">
              <Badge label={manifestStatus(manifest?.status ?? "DRAFT")} tone={manifest?.status === "DRAFT" ? "orange" : "green"} />
            </InfoCard>
          </div>
        </Panel>

        <Panel title="Disposal Trail" description="Collection to treatment lifecycle for compliance review.">
          <div className="space-y-3">
            <TrailStep title="Collection" description={`Collected from ${manifest?.facility?.name ?? "facility"} and recorded under ${manifest?.manifestNo ?? "manifest"}.`} tone="green" />
            <TrailStep title="Transport" description={`Assigned to ${manifest?.driver?.fullName ?? "driver"}${manifest?.route?.vehicle?.plateNumber ? ` with vehicle ${manifest.route.vehicle.plateNumber}` : ""}.`} tone="orange" />
            <TrailStep title="Treatment" description="Manifest remains in custody pending treatment handoff confirmation and operational verification." tone="blue" />
            <TrailStep title="Final Status" description={manifest?.status === "DRAFT" ? "Draft manifest awaiting verification." : "Verified manifest with completed transport trail."} tone={manifest?.status === "DRAFT" ? "orange" : "green"} />
          </div>
        </Panel>
      </section>

      <Panel title="Compliance Section" description="Signatures, attachments, photos, and disposal records retained against this manifest.">
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--foreground)]">
              <ShieldCheck className="h-4 w-4" />
              Signature
            </div>
            {manifest?.signatureUrl ? (
              <img src={manifest.signatureUrl} alt="Signature" className="mt-4 max-h-40 rounded-2xl border border-[var(--border)] bg-white p-2" />
            ) : (
              <div className="mt-4 text-sm text-[var(--muted)]">No signature uploaded.</div>
            )}
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-sm font-semibold text-[var(--foreground)]">Disposal Records</div>
            <div className="mt-4 space-y-3 text-sm text-[var(--muted)]">
              <div>Route Status: {manifest?.route?.status ?? "N/A"}</div>
              <div>Vehicle: {manifest?.route?.vehicle?.plateNumber ?? "N/A"}</div>
              <div>Notes: {manifest?.notes ?? "No disposal notes captured."}</div>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="text-sm font-semibold text-[var(--foreground)]">Photos & Attachments</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(manifest?.photoUrls ?? []).map((photo, index) => (
              <img key={index} src={photo} alt={`Manifest photo ${index + 1}`} className="h-44 w-full rounded-2xl border border-[var(--border)] object-cover" />
            ))}
            {!manifest?.photoUrls?.length ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-10 text-center text-sm text-[var(--muted)]">
                No photos or attachments uploaded.
              </div>
            ) : null}
          </div>
        </div>
      </Panel>
    </PageScaffold>
  );
}

function InfoCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-2 text-sm text-[var(--foreground)]">{children}</div>
    </div>
  );
}

function TrailStep({
  title,
  description,
  tone,
}: {
  title: string;
  description: string;
  tone: "green" | "orange" | "blue";
}) {
  const toneClass = {
    green: "bg-emerald-500",
    orange: "bg-orange-500",
    blue: "bg-sky-500",
  }[tone];

  return (
    <div className="flex gap-3 rounded-2xl border border-[var(--border)] p-4">
      <div className={`mt-1 h-3 w-3 rounded-full ${toneClass}`} />
      <div>
        <div className="font-semibold text-[var(--foreground)]">{title}</div>
        <div className="text-sm text-[var(--muted)]">{description}</div>
      </div>
    </div>
  );
}

function manifestStatus(status: string) {
  return status === "DRAFT" ? "DRAFT" : "VERIFIED";
}
