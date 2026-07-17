"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock3,
  FileDigit,
  Mail,
  RefreshCw,
  Save,
  Scale,
  Send,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Panel,
  SelectField,
  StatCard,
  TextField,
} from "@/components/admin/Workflow";
import {
  apiFetch,
  formatCurrency,
  loadSession,
  type Session,
} from "@/lib/portal";

type SettingsRecord = {
  companyName: string;
  address: string;
  kgRate?: number | null;
  invoicePrefix?: string | null;
  timezone?: string | null;
  dateFormat?: string | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUsername?: string | null;
  smtpPassword?: string | null;
  smtpEncryption?: string | null;
  smtpSenderName?: string | null;
  smtpReplyEmail?: string | null;
  smtpDefaultSenderEmail?: string | null;
};

const initialForm: SettingsRecord = {
  companyName: "",
  address: "",
  kgRate: 400,
  invoicePrefix: "INV-",
  timezone: "Africa/Lagos",
  dateFormat: "dd/MM/yyyy",
  smtpHost: "",
  smtpPort: 587,
  smtpUsername: "",
  smtpPassword: "",
  smtpEncryption: "TLS",
  smtpSenderName: "",
  smtpReplyEmail: "",
  smtpDefaultSenderEmail: "",
};

export default function SettingsPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [form, setForm] = useState<SettingsRecord>(initialForm);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    if (!session?.accessToken) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = await apiFetch<SettingsRecord>(
        "/settings",
        undefined,
        session.accessToken,
      );
      setForm({ ...initialForm, ...payload });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load system settings.",
      );
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!session?.accessToken) {
        setLoading(false);
        setError("Your session has expired. Please sign in again.");
        return;
      }

      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [refresh, session?.accessToken]);

  async function handleSave() {
    if (!session?.accessToken) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = await apiFetch<SettingsRecord>(
        "/settings",
        {
          method: "PUT",
          body: JSON.stringify({
            companyName: form.companyName,
            address: form.address,
            kgRate: Number(form.kgRate ?? 0),
            invoicePrefix: form.invoicePrefix,
            timezone: form.timezone,
            dateFormat: form.dateFormat,
            smtpHost: form.smtpHost,
            smtpPort: Number(form.smtpPort ?? 0),
            smtpUsername: form.smtpUsername,
            smtpPassword: form.smtpPassword,
            smtpEncryption: form.smtpEncryption,
            smtpSenderName: form.smtpSenderName,
            smtpReplyEmail: form.smtpReplyEmail,
            smtpDefaultSenderEmail: form.smtpDefaultSenderEmail,
          }),
        },
        session.accessToken,
      );
      setForm({ ...initialForm, ...payload });
      setMessage("Operational settings updated successfully.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save system settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    if (!session?.accessToken) {
      return;
    }

    setTestingConnection(true);
    setError("");
    setMessage("");

    try {
      const result = await apiFetch<{
        success: boolean;
        host: string;
        port: number;
        encryption: string;
      }>(
        "/settings/email/test-connection",
        {
          method: "POST",
          body: JSON.stringify({
            smtpHost: form.smtpHost,
            smtpPort: Number(form.smtpPort ?? 0),
            smtpUsername: form.smtpUsername,
            smtpPassword: form.smtpPassword,
            smtpEncryption: form.smtpEncryption,
            smtpSenderName: form.smtpSenderName,
            smtpReplyEmail: form.smtpReplyEmail,
            smtpDefaultSenderEmail: form.smtpDefaultSenderEmail,
          }),
        },
        session.accessToken,
      );
      setMessage(
        `SMTP connection verified successfully on ${result.host}:${result.port} using ${result.encryption}.`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to verify the SMTP connection.",
      );
    } finally {
      setTestingConnection(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session?.accessToken) {
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New password and confirmation password must match.");
      setMessage("");
      return;
    }

    setPasswordSaving(true);
    setError("");
    setMessage("");

    try {
      const result = await apiFetch<{ message: string }>(
        "/auth/change-password",
        {
          method: "POST",
          body: JSON.stringify({
            currentPassword: passwordForm.currentPassword,
            newPassword: passwordForm.newPassword,
          }),
        },
        session.accessToken,
      );
      setMessage(result.message);
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update your password.",
      );
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <PageScaffold
      title="Settings"
      description="Manage system-wide operational defaults for billing, timezone handling, and document numbering."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Settings" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          <ActionButton onClick={() => void handleSave()} disabled={saving || loading}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </ActionButton>
        </div>
      }
    >
      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="KG Rate" value={formatCurrency(form.kgRate)} tone="green" icon={<Scale className="h-4 w-4" />} />
        <StatCard label="Invoice Prefix" value={form.invoicePrefix || "N/A"} tone="orange" icon={<FileDigit className="h-4 w-4" />} />
        <StatCard label="Timezone" value={form.timezone || "N/A"} tone="neutral" icon={<Clock3 className="h-4 w-4" />} />
        <StatCard label="Date Format" value={form.dateFormat || "N/A"} tone="green" icon={<Settings2 className="h-4 w-4" />} />
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="SMTP Host" value={form.smtpHost || "Not configured"} tone="neutral" icon={<Mail className="h-4 w-4" />} />
        <StatCard label="SMTP Port" value={form.smtpPort ? String(form.smtpPort) : "N/A"} tone="orange" icon={<Send className="h-4 w-4" />} />
        <StatCard label="Encryption" value={form.smtpEncryption || "N/A"} tone="green" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="Sender Email" value={form.smtpDefaultSenderEmail || "Not configured"} tone="neutral" icon={<Mail className="h-4 w-4" />} />
      </section>

      <Panel
        title="Operational Defaults"
        description="Control system values that impact billing, generated document references, and time-aware workflows."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Company Name" value={form.companyName} onChange={(value) => setForm((current) => ({ ...current, companyName: value }))} />
          <TextField label="Invoice Prefix" value={form.invoicePrefix || ""} onChange={(value) => setForm((current) => ({ ...current, invoicePrefix: value }))} />
          <TextField label="Default KG Rate" type="number" value={form.kgRate ?? 400} onChange={(value) => setForm((current) => ({ ...current, kgRate: Number(value) }))} />
          <TextField label="Timezone" value={form.timezone || ""} onChange={(value) => setForm((current) => ({ ...current, timezone: value }))} />
          <TextField label="Date Format" value={form.dateFormat || ""} onChange={(value) => setForm((current) => ({ ...current, dateFormat: value }))} />
          <TextField label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
        </div>
      </Panel>

      <Panel
        title="Email Configuration"
        description="Configure the SMTP transport used for invoices, receipts, password recovery, and email-channel notifications."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="SMTP Host" value={form.smtpHost || ""} onChange={(value) => setForm((current) => ({ ...current, smtpHost: value }))} />
          <TextField label="SMTP Port" type="number" value={form.smtpPort ?? 587} onChange={(value) => setForm((current) => ({ ...current, smtpPort: Number(value) }))} />
          <TextField label="Username" value={form.smtpUsername || ""} onChange={(value) => setForm((current) => ({ ...current, smtpUsername: value }))} />
          <TextField label="Password" type="password" value={form.smtpPassword || ""} onChange={(value) => setForm((current) => ({ ...current, smtpPassword: value }))} />
          <SelectField
            label="Encryption"
            value={form.smtpEncryption || "TLS"}
            onChange={(value) => setForm((current) => ({ ...current, smtpEncryption: value }))}
            options={[
              { label: "TLS", value: "TLS" },
              { label: "SSL", value: "SSL" },
              { label: "None", value: "NONE" },
            ]}
          />
          <TextField label="Sender Name" value={form.smtpSenderName || ""} onChange={(value) => setForm((current) => ({ ...current, smtpSenderName: value }))} />
          <TextField label="Reply Email" value={form.smtpReplyEmail || ""} onChange={(value) => setForm((current) => ({ ...current, smtpReplyEmail: value }))} />
          <TextField label="Default Sender Email" value={form.smtpDefaultSenderEmail || ""} onChange={(value) => setForm((current) => ({ ...current, smtpDefaultSenderEmail: value }))} />
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <ActionButton
            tone="secondary"
            onClick={() => void handleTestConnection()}
            disabled={testingConnection || loading}
          >
            <Send className="h-4 w-4" />
            {testingConnection ? "Testing..." : "Test Connection"}
          </ActionButton>
          <ActionButton onClick={() => void handleSave()} disabled={saving || loading}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Configuration"}
          </ActionButton>
        </div>
      </Panel>

      <Panel
        title="Security"
        description="Change your current password without leaving the settings workspace."
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleChangePassword}>
          <TextField
            label="Current Password"
            type="password"
            value={passwordForm.currentPassword}
            onChange={(value) =>
              setPasswordForm((current) => ({ ...current, currentPassword: value }))
            }
          />
          <TextField
            label="New Password"
            type="password"
            value={passwordForm.newPassword}
            onChange={(value) =>
              setPasswordForm((current) => ({ ...current, newPassword: value }))
            }
          />
          <TextField
            label="Confirm New Password"
            type="password"
            value={passwordForm.confirmPassword}
            onChange={(value) =>
              setPasswordForm((current) => ({ ...current, confirmPassword: value }))
            }
          />
          <div className="flex items-end">
            <ActionButton
              type="submit"
              disabled={
                passwordSaving ||
                !passwordForm.currentPassword ||
                !passwordForm.newPassword ||
                !passwordForm.confirmPassword
              }
            >
              <ShieldCheck className="h-4 w-4" />
              {passwordSaving ? "Updating..." : "Change Password"}
            </ActionButton>
          </div>
        </form>
      </Panel>
    </PageScaffold>
  );
}
