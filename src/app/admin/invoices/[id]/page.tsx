"use client";

import { useEffect, useMemo, useState } from "react";
import { PageScaffold } from "@/components/admin/Scaffold";
import { apiFetch, formatCurrency, formatDate, loadSession, type Session } from "@/lib/portal";

type Invoice = {
  id: string;
  invoiceNo: string;
  amountDue: number;
  dueDate: string;
  status: string;
  facility?: { name: string } | null;
};

export default function InvoiceDetail({ params }: { params: { id: string } }) {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    let mounted = true;
    async function run() {
      if (!session) return;
      setLoading(true);
      try {
        const inv = await apiFetch<Invoice>(`/invoices/${params.id}`, undefined, session.accessToken);
        if (mounted) setInvoice(inv);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void run();
    return () => {
      mounted = false;
    };
  }, [session, params.id]);

  return (
    <PageScaffold
      title={invoice ? `Invoice ${invoice.invoiceNo}` : "Invoice"}
      breadcrumb={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Invoices", href: "/admin/invoices" }, { label: invoice?.invoiceNo ?? "..." }]}
    >
      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="text-sm text-[var(--muted)]">Facility</div>
          <div className="text-sm font-medium text-[var(--foreground)]">{invoice?.facility?.name ?? "Facility"}</div>
          <div className="text-sm text-[var(--muted)]">Amount</div>
          <div className="text-sm font-medium text-[var(--foreground)]">{formatCurrency(invoice?.amountDue)}</div>
          <div className="text-sm text-[var(--muted)]">Due date</div>
          <div className="text-sm font-medium text-[var(--foreground)]">{formatDate(invoice?.dueDate)}</div>
          <div className="text-sm text-[var(--muted)]">Status</div>
          <div className="text-sm font-medium text-[var(--foreground)]">{invoice?.status ?? "N/A"}</div>
        </div>
      </div>
    </PageScaffold>
  );
}
