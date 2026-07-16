"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileText, Printer, Search } from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import { ActionButton, Modal, Panel, SelectField, StatCard } from "@/components/admin/Workflow";
import {
  apiFetch,
  formatDateTime,
  loadSession,
  type Session,
} from "@/lib/portal";
import { downloadSimplePdf, printHtmlDocument } from "@/lib/admin-workflows";

type Manifest = {
  id: string;
  manifestNo: string;
  collectionTime: string;
  weightKg: number;
  wasteType: string;
  status: string;
  facility?: { name: string; code: string } | null;
  route?: { id: string; plannedDate: string } | null;
  driver?: { fullName: string } | null;
};

export default function ManifestsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [manifests, setManifests] = useState<Manifest[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedManifest, setSelectedManifest] = useState("");

  async function loadData() {
    if (!session) {
      return;
    }
    const manifests = await apiFetch<Manifest[]>("/manifests", undefined, session.accessToken);
    setManifests(manifests);
  }

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) {
        return;
      }

      setLoading(true);
      try {
        const manifests = await apiFetch<Manifest[]>("/manifests", undefined, session.accessToken);
        if (mounted) {
          setManifests(manifests);
        }
      } catch (caught) {
        if (mounted) {
          setError(caught instanceof Error ? caught.message : "Failed to load manifests.");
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

  const filtered = manifests.filter((item) =>
    [item.manifestNo, item.facility?.name, item.facility?.code, item.driver?.fullName]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  async function verifyManifest(manifestNo: string) {
    if (!session) {
      return;
    }

    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await apiFetch(
        `/manifests/${manifestNo}/verify`,
        {
          method: "POST",
          body: JSON.stringify({
            verifiedById: session.user.id,
            reason: "Verified from the manifest control center.",
          }),
        },
        session.accessToken,
      );
      await loadData();
      setMessage(`Manifest ${manifestNo} verified successfully.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to verify manifest.");
    } finally {
      setBusy(false);
    }
  }

  function downloadManifest(manifest: Manifest) {
    downloadSimplePdf(
      `Manifest ${manifest.manifestNo}`,
      [
        `Facility: ${manifest.facility?.name ?? "N/A"}`,
        `Collection Date: ${formatDateTime(manifest.collectionTime)}`,
        `KG: ${manifest.weightKg}`,
        `Waste Type: ${manifest.wasteType}`,
        `Driver: ${manifest.driver?.fullName ?? "N/A"}`,
        `Status: ${manifestStatus(manifest.status)}`,
      ],
      `${manifest.manifestNo}.pdf`,
    );
  }

  function printManifest(manifest: Manifest) {
    printHtmlDocument(
      `Manifest ${manifest.manifestNo}`,
      `
      <h1>Manifest ${manifest.manifestNo}</h1>
      <p class="muted">${manifest.facility?.name ?? ""}</p>
      <table>
        <tr><th>KG</th><td>${manifest.weightKg}</td></tr>
        <tr><th>Waste Type</th><td>${manifest.wasteType}</td></tr>
        <tr><th>Status</th><td>${manifestStatus(manifest.status)}</td></tr>
      </table>
      `,
    );
  }

  return (
    <PageScaffold
      title="Manifest Control Center"
      description="Manage the official waste collection document with verification, printing, download, and disposal trail access."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Manifests" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/collections"
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            Collections
          </Link>
          <ActionButton onClick={() => setGenerateOpen(true)}>
            Generate Manifest
          </ActionButton>
        </div>
      }
    >
      {message ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div> : null}
      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Generated" value={String(manifests.length)} tone="green" icon={<FileText className="h-4 w-4" />} />
        <StatCard label="Pending" value={String(manifests.filter((item) => item.status === "DRAFT").length)} tone="orange" icon={<Search className="h-4 w-4" />} />
        <StatCard label="Verified" value={String(manifests.filter((item) => item.status !== "DRAFT").length)} tone="neutral" icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Route Linked" value={String(manifests.filter((item) => item.route?.id).length)} tone="red" icon={<Printer className="h-4 w-4" />} />
      </section>

      <Panel title="Manifest Register" description="Search manifest records, verify the official document, and open the disposal trail.">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search manifests"
            className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-11 pr-4 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
          />
        </div>
        <div className="mt-4">
          <TableShell
            head={["Manifest No", "Facility", "Route", "KG", "Created", "Status", "Actions"]}
            rows={filtered.map((item) => [
              item.manifestNo,
              `${item.facility?.name ?? "N/A"} (${item.facility?.code ?? "N/A"})`,
              item.route?.plannedDate ? formatDateTime(item.route.plannedDate) : "No Route",
              `${item.weightKg} KG`,
              formatDateTime(item.collectionTime),
              manifestStatus(item.status),
              <div key={item.id} className="flex flex-wrap gap-2">
                <Link href={`/admin/manifests/${item.manifestNo}`} className="text-[#0B5D3B] hover:underline">
                  Open
                </Link>
                <ActionButton tone="ghost" onClick={() => printManifest(item)}>
                  Print
                </ActionButton>
                <ActionButton tone="secondary" onClick={() => downloadManifest(item)}>
                  Download PDF
                </ActionButton>
                <ActionButton
                  tone="primary"
                  disabled={item.status !== "DRAFT" || busy}
                  onClick={() => void verifyManifest(item.manifestNo)}
                >
                  Verify
                </ActionButton>
              </div>,
            ])}
            loading={loading}
            empty="No manifest documents are available for this selection."
          />
        </div>
      </Panel>

      <Modal
        open={generateOpen}
        title="Generate Manifest"
        description="Open an existing draft manifest generated from collection capture."
        onClose={() => setGenerateOpen(false)}
        footer={
          <>
            <ActionButton tone="ghost" onClick={() => setGenerateOpen(false)}>
              Cancel
            </ActionButton>
            <Link
              href={selectedManifest ? `/admin/manifests/${selectedManifest}` : "/admin/manifests"}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-sm font-medium transition ${
                selectedManifest
                  ? "border-[#0B5D3B] bg-[#0B5D3B] text-white hover:bg-[#094d31]"
                  : "pointer-events-none border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]"
              }`}
            >
              Open Draft Manifest
            </Link>
          </>
        }
      >
        <SelectField
          label="Draft Manifest"
          value={selectedManifest}
          onChange={setSelectedManifest}
          options={[
            { label: "Select draft manifest", value: "" },
            ...manifests
              .filter((item) => item.status === "DRAFT")
              .map((item) => ({
                label: `${item.manifestNo} • ${item.facility?.name ?? "Facility"}`,
                value: item.manifestNo,
              })),
          ]}
        />
      </Modal>
    </PageScaffold>
  );
}

function manifestStatus(status: string) {
  return status === "DRAFT" ? "DRAFT" : "VERIFIED";
}
