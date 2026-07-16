"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  FileImage,
  FileSignature,
  FileText,
  ImageUp,
  Palette,
  RefreshCw,
  Save,
} from "lucide-react";
import { PageScaffold } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Panel,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import { buildDocumentUrl, uploadDocument, type UploadedDocument } from "@/lib/documents";
import {
  PERMISSIONS,
  apiFetch,
  buildBrandingFromSettings,
  hasPermission,
  loadSession,
  saveBranding,
  type Session,
} from "@/lib/portal";

type SettingsRecord = {
  companyName: string;
  systemName?: string | null;
  tagline?: string | null;
  address: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  mainLogo?: string | null;
  secondaryLogo?: string | null;
  tertiaryLogo?: string | null;
  invoiceLogo?: string | null;
  reportLogo?: string | null;
  adminHeroImage?: string | null;
  clientHeroImage?: string | null;
  invoiceTemplateUrl?: string | null;
  receiptTemplateUrl?: string | null;
  digitalSignature?: string | null;
  invoiceFooter?: string | null;
  receiptFooter?: string | null;
  colorTheme?: string | null;
  kgRate?: number | null;
  invoicePrefix?: string | null;
};

const initialForm: SettingsRecord = {
  companyName: "",
  systemName: "",
  tagline: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  mainLogo: "",
  secondaryLogo: "",
  tertiaryLogo: "",
  invoiceLogo: "",
  reportLogo: "",
  adminHeroImage: "",
  clientHeroImage: "",
  invoiceTemplateUrl: "",
  receiptTemplateUrl: "",
  digitalSignature: "",
  invoiceFooter: "",
  receiptFooter: "",
  colorTheme: "#0B5D3B",
  kgRate: 400,
  invoicePrefix: "INV-",
};

export default function BrandingPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const canViewBranding = hasPermission(session, PERMISSIONS.SETTINGS_VIEW);
  const canSaveBranding = hasPermission(session, PERMISSIONS.SETTINGS_UPSERT);
  const canUploadAssets = hasPermission(session, PERMISSIONS.DOCUMENTS_UPLOAD);
  const [form, setForm] = useState<SettingsRecord>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!session?.accessToken) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const settings = await apiFetch<SettingsRecord>(
        "/settings",
        undefined,
        session.accessToken,
      );
      const next = { ...initialForm, ...settings };
      setForm(next);
      saveBranding(buildBrandingFromSettings(next));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load branding settings.",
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

      if (!canViewBranding) {
        setLoading(false);
        setError("You do not have permission to view branding settings.");
        return;
      }

      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [canViewBranding, refresh, session?.accessToken]);

  async function handleAssetUpload(
    field:
      | "mainLogo"
      | "secondaryLogo"
      | "tertiaryLogo"
      | "invoiceLogo"
      | "reportLogo"
      | "adminHeroImage"
      | "clientHeroImage"
      | "invoiceTemplateUrl"
      | "receiptTemplateUrl"
      | "digitalSignature",
    category:
      | "BRANDING_ASSET"
      | "TEMPLATE_ASSET"
      | "SIGNATURE_ASSET",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    if (!file || !session?.accessToken) {
      return;
    }

    setUploadingAsset(field);
    setUploadProgress(0);
    setError("");

    try {
      const uploaded = await uploadDocument({
        token: session.accessToken,
        category,
        file,
        onProgress: setUploadProgress,
      });
      setForm((current) => ({
        ...current,
        [field]: uploaded.previewUrl || uploaded.downloadUrl || "",
      }));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload branding asset.",
      );
    } finally {
      setUploadingAsset("");
      setUploadProgress(0);
      event.target.value = "";
    }
  }

  async function handleSave() {
    if (!session?.accessToken) {
      return;
    }

    if (!form.companyName?.trim() || !form.address?.trim()) {
      setError("Company name and address are required.");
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
            ...form,
            companyName: form.companyName.trim(),
            systemName: form.systemName?.trim() || undefined,
            tagline: form.tagline?.trim() || undefined,
            address: form.address.trim(),
            phone: form.phone?.trim() || undefined,
            email: form.email?.trim() || undefined,
            website: form.website?.trim() || undefined,
            invoiceFooter: form.invoiceFooter?.trim() || undefined,
            receiptFooter: form.receiptFooter?.trim() || undefined,
          }),
        },
        session.accessToken,
      );
      const next = { ...initialForm, ...payload };
      setForm(next);
      saveBranding(buildBrandingFromSettings(next));
      setMessage("Branding, templates, and company settings updated successfully.");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save branding settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  const activeAssets = [
    form.mainLogo,
    form.secondaryLogo,
    form.tertiaryLogo,
    form.invoiceTemplateUrl,
    form.receiptTemplateUrl,
    form.digitalSignature,
  ].filter(Boolean).length;

  return (
    <PageScaffold
      title="Branding & Templates"
      description="Manage merged corporate identity, company metadata, document templates, and signature assets from a live backend-connected module."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Branding" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          <ActionButton
            onClick={() => void handleSave()}
            disabled={saving || loading || !canSaveBranding}
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Branding"}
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
        <StatCard label="Active Assets" value={String(activeAssets)} tone="green" icon={<Palette className="h-4 w-4" />} />
        <StatCard label="Logo Slots" value="3" tone="orange" icon={<ImageUp className="h-4 w-4" />} />
        <StatCard label="Template Slots" value="2" tone="neutral" icon={<FileText className="h-4 w-4" />} />
        <StatCard label="Theme Colour" value={form.colorTheme || "#0B5D3B"} tone="green" icon={<FileImage className="h-4 w-4" />} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel
          title="Brand Identity"
          description="Update organization identity, merged logos, hero visuals, and the color foundation used across both portals."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <TextField label="Company Name" value={form.companyName} onChange={(value) => setForm((current) => ({ ...current, companyName: value }))} />
            <TextField label="System Name" value={form.systemName || ""} onChange={(value) => setForm((current) => ({ ...current, systemName: value }))} />
            <TextField label="Tagline" value={form.tagline || ""} onChange={(value) => setForm((current) => ({ ...current, tagline: value }))} />
            <TextField label="Theme Colour" value={form.colorTheme || ""} onChange={(value) => setForm((current) => ({ ...current, colorTheme: value }))} />
            <TextField label="Phone" value={form.phone || ""} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
            <TextField label="Email" value={form.email || ""} onChange={(value) => setForm((current) => ({ ...current, email: value }))} />
            <TextField label="Website" value={form.website || ""} onChange={(value) => setForm((current) => ({ ...current, website: value }))} />
            <TextField label="Invoice Prefix" value={form.invoicePrefix || ""} onChange={(value) => setForm((current) => ({ ...current, invoicePrefix: value }))} />
            <div className="md:col-span-2">
              <TextAreaField label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} rows={3} />
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <AssetUploadCard title="Logo 1" fieldValue={form.mainLogo} uploading={uploadingAsset === "mainLogo"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("mainLogo", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Logo 2" fieldValue={form.secondaryLogo} uploading={uploadingAsset === "secondaryLogo"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("secondaryLogo", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Logo 3" fieldValue={form.tertiaryLogo} uploading={uploadingAsset === "tertiaryLogo"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("tertiaryLogo", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Admin Hero" fieldValue={form.adminHeroImage} uploading={uploadingAsset === "adminHeroImage"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("adminHeroImage", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Client Hero" fieldValue={form.clientHeroImage} uploading={uploadingAsset === "clientHeroImage"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("clientHeroImage", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Digital Signature" fieldValue={form.digitalSignature} uploading={uploadingAsset === "digitalSignature"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("digitalSignature", "SIGNATURE_ASSET", event)} disabled={!canUploadAssets} />
          </div>
        </Panel>

        <Panel
          title="Document Template Manager"
          description="Upload official invoice and receipt design files so the system stores a single approved template source of truth."
        >
          <div className="grid gap-4">
            <AssetUploadCard title="Invoice Template" fieldValue={form.invoiceTemplateUrl} uploading={uploadingAsset === "invoiceTemplateUrl"} uploadProgress={uploadProgress} accept=".html,.htm,.pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={(event) => void handleAssetUpload("invoiceTemplateUrl", "TEMPLATE_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Receipt Template" fieldValue={form.receiptTemplateUrl} uploading={uploadingAsset === "receiptTemplateUrl"} uploadProgress={uploadProgress} accept=".html,.htm,.pdf,.png,.jpg,.jpeg,.doc,.docx" onChange={(event) => void handleAssetUpload("receiptTemplateUrl", "TEMPLATE_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Invoice Logo Slot" fieldValue={form.invoiceLogo} uploading={uploadingAsset === "invoiceLogo"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("invoiceLogo", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />
            <AssetUploadCard title="Receipt/Report Logo Slot" fieldValue={form.reportLogo} uploading={uploadingAsset === "reportLogo"} uploadProgress={uploadProgress} onChange={(event) => void handleAssetUpload("reportLogo", "BRANDING_ASSET", event)} disabled={!canUploadAssets} />

            <TextAreaField label="Invoice Footer" value={form.invoiceFooter || ""} onChange={(value) => setForm((current) => ({ ...current, invoiceFooter: value }))} rows={3} />
            <TextAreaField label="Receipt Footer" value={form.receiptFooter || ""} onChange={(value) => setForm((current) => ({ ...current, receiptFooter: value }))} rows={3} />
          </div>
        </Panel>
      </section>
    </PageScaffold>
  );
}

function AssetUploadCard({
  title,
  fieldValue,
  onChange,
  uploading,
  uploadProgress,
  accept,
  disabled,
}: {
  title: string;
  fieldValue?: string | null;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  uploading: boolean;
  uploadProgress: number;
  accept?: string;
  disabled?: boolean;
}) {
  const isImageAsset = Boolean(fieldValue && /\.(png|jpg|jpeg|webp)$/i.test(fieldValue));

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--foreground)]">{title}</h3>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Upload and store the approved asset on the server.
          </p>
        </div>
        <label className={`inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--foreground)] ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
          <ImageUp className="h-4 w-4" />
          Upload
          <input
            accept={accept ?? "image/jpeg,image/png,image/webp,application/pdf"}
            className="hidden"
            disabled={disabled}
            onChange={onChange}
            type="file"
          />
        </label>
      </div>

      {uploading ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-[#0B5D3B] transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Uploading... {uploadProgress}%
          </p>
        </div>
      ) : null}

      {fieldValue ? (
        <div className="mt-4 space-y-3">
          {isImageAsset ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={title}
              className="h-28 w-full rounded-2xl border border-[var(--border)] object-cover"
              src={buildDocumentUrl(fieldValue)}
            />
          ) : null}
          <a
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B5D3B] hover:underline"
            href={buildDocumentUrl(fieldValue)}
            rel="noreferrer"
            target="_blank"
          >
            <FileSignature className="h-4 w-4" />
            Open uploaded asset
          </a>
        </div>
      ) : null}
    </div>
  );
}
