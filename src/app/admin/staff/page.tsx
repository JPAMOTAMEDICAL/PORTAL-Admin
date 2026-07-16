"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Mail,
  PencilLine,
  Phone,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserRound,
  Users2,
} from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Modal,
  Panel,
  SelectField,
  StatCard,
  TextField,
} from "@/components/admin/Workflow";
import { buildDocumentUrl, uploadDocument, type UploadedDocument } from "@/lib/documents";
import {
  PERMISSIONS,
  apiFetch,
  formatDate,
  formatDateTime,
  hasPermission,
  loadSession,
  type Role,
  type Session,
} from "@/lib/portal";

type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  username?: string | null;
  employeeId?: string | null;
  phone?: string | null;
  address?: string | null;
  photoUrl?: string | null;
  department?: string | null;
  position?: string | null;
  employmentDate?: string | null;
  role: Role;
  status: string;
  createdAt: string;
  lastLoginAt?: string | null;
};

type StaffFormState = {
  fullName: string;
  email: string;
  username: string;
  employeeId: string;
  phone: string;
  address: string;
  photoUrl: string;
  department: string;
  position: string;
  employmentDate: string;
  role: Role;
  status: string;
  password: string;
};

const roleOptions: Array<{ label: string; value: Role }> = [
  { label: "Super Admin", value: "SUPER_ADMIN" },
  { label: "Operations Manager", value: "OPERATIONS_MANAGER" },
  { label: "Client Service Officer", value: "CLIENT_SERVICE_OFFICER" },
  { label: "Accountant", value: "ACCOUNTANT" },
  { label: "Driver", value: "DRIVER" },
  { label: "Hospital Admin", value: "HOSPITAL_ADMIN" },
];

const statusOptions = [
  { label: "Active", value: "ACTIVE" },
  { label: "Suspended", value: "SUSPENDED" },
  { label: "Pending", value: "PENDING" },
];

const initialForm: StaffFormState = {
  fullName: "",
  email: "",
  username: "",
  employeeId: "",
  phone: "",
  address: "",
  photoUrl: "",
  department: "",
  position: "",
  employmentDate: "",
  role: "OPERATIONS_MANAGER",
  status: "ACTIVE",
  password: "",
};

export default function StaffPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const canViewStaff = hasPermission(session, PERMISSIONS.USERS_VIEW);
  const canCreateStaff = hasPermission(session, PERMISSIONS.USERS_CREATE);
  const canUpdateStaff = hasPermission(session, PERMISSIONS.USERS_UPDATE);
  const canSetStaffStatus = hasPermission(session, PERMISSIONS.USERS_SET_STATUS);
  const canDeleteStaff = hasPermission(session, PERMISSIONS.USERS_DELETE);
  const canUploadStaffPhoto = hasPermission(session, PERMISSIONS.DOCUMENTS_UPLOAD);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [form, setForm] = useState<StaffFormState>(initialForm);
  const [uploadedPhoto, setUploadedPhoto] = useState<UploadedDocument | null>(null);

  const refresh = useCallback(async () => {
    if (!session?.accessToken) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const payload = await apiFetch<StaffMember[]>(
        "/users",
        undefined,
        session.accessToken,
      );
      setStaff(payload);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load staff records.",
      );
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (!session?.accessToken) {
      const timeout = window.setTimeout(() => {
        setLoading(false);
        setError("Your session has expired. Please sign in again.");
      }, 0);

      return () => {
        window.clearTimeout(timeout);
      };
    }

    if (!canViewStaff) {
      const timeout = window.setTimeout(() => {
        setLoading(false);
        setError("You do not have permission to view staff records.");
      }, 0);

      return () => {
        window.clearTimeout(timeout);
      };
    }

    const timeout = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [canViewStaff, refresh, session?.accessToken]);

  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      const matchesQuery = [member.fullName, member.email, member.username, member.employeeId, member.department, member.position]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" ? true : member.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [query, staff, statusFilter]);

  const stats = useMemo(() => {
    const active = staff.filter((member) => member.status === "ACTIVE").length;
    const suspended = staff.filter((member) => member.status === "SUSPENDED").length;
    const departments = new Set(
      staff.map((member) => member.department).filter(Boolean),
    ).size;
    const roles = new Set(staff.map((member) => member.role)).size;

    return { active, suspended, departments, roles };
  }, [staff]);

  function openCreateModal() {
    setEditingStaff(null);
    setForm(initialForm);
    setUploadedPhoto(null);
    setUploadProgress(0);
    setModalOpen(true);
  }

  function openEditModal(member: StaffMember) {
    setEditingStaff(member);
    setForm({
      fullName: member.fullName,
      email: member.email,
      username: member.username ?? "",
      employeeId: member.employeeId ?? "",
      phone: member.phone ?? "",
      address: member.address ?? "",
      photoUrl: member.photoUrl ?? "",
      department: member.department ?? "",
      position: member.position ?? "",
      employmentDate: member.employmentDate ? member.employmentDate.slice(0, 10) : "",
      role: member.role,
      status: member.status,
      password: "",
    });
    setUploadedPhoto(
      member.photoUrl
        ? {
            originalName: member.fullName,
            mimeType: "image/jpeg",
            size: 0,
            category: "STAFF_PHOTO",
            uploadedAt: member.createdAt,
            previewUrl: member.photoUrl,
            downloadUrl: member.photoUrl,
          }
        : null,
    );
    setUploadProgress(0);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving || uploading) {
      return;
    }
    setModalOpen(false);
    setEditingStaff(null);
    setForm(initialForm);
    setUploadedPhoto(null);
    setUploadProgress(0);
  }

  async function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !session?.accessToken) {
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError("");

    try {
      const uploaded = await uploadDocument({
        token: session.accessToken,
        category: "STAFF_PHOTO",
        file,
        onProgress: setUploadProgress,
      });
      setUploadedPhoto(uploaded);
      setForm((current) => ({
        ...current,
        photoUrl: uploaded.previewUrl ?? "",
      }));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload passport photo.",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function handleSave() {
    if (!session?.accessToken) {
      return;
    }

    if (!form.fullName.trim() || !form.email.trim()) {
      setError("Full name and email are required.");
      return;
    }

    if (!editingStaff && !form.password.trim()) {
      setError("A password is required when creating a staff account.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      username: form.username.trim() || undefined,
      employeeId: form.employeeId.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      photoUrl: form.photoUrl || undefined,
      department: form.department.trim() || undefined,
      position: form.position.trim() || undefined,
      employmentDate: form.employmentDate || undefined,
      role: form.role,
      status: form.status,
      password: form.password.trim() || undefined,
    };

    try {
      await apiFetch(
        editingStaff ? `/users/${editingStaff.id}` : "/users",
        {
          method: editingStaff ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
        session.accessToken,
      );
      setMessage(
        editingStaff
          ? "Staff profile updated successfully."
          : "Staff member created successfully.",
      );
      closeModal();
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save staff profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(member: StaffMember, status: string) {
    if (!session?.accessToken) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(
        `/users/${member.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
        session.accessToken,
      );
      setMessage(`${member.fullName} is now ${status.toLowerCase()}.`);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update staff status.",
      );
    }
  }

  async function removeStaff(member: StaffMember) {
    if (!session?.accessToken) {
      return;
    }

    const shouldDelete = window.confirm(
      `Archive ${member.fullName}? This will soft-delete the staff record.`,
    );
    if (!shouldDelete) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(
        `/users/${member.id}`,
        { method: "DELETE" },
        session.accessToken,
      );
      setMessage(`${member.fullName} has been archived.`);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to archive staff member.",
      );
    }
  }

  return (
    <PageScaffold
      title="Staff Management"
      description="Create, update, suspend, activate, and archive staff accounts with live backend synchronization."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Staff" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          {canCreateStaff ? (
            <ActionButton onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add Staff
            </ActionButton>
          ) : null}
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
        <StatCard label="Active Staff" value={String(stats.active)} tone="green" icon={<Users2 className="h-4 w-4" />} />
        <StatCard label="Suspended" value={String(stats.suspended)} tone="red" icon={<Power className="h-4 w-4" />} />
        <StatCard label="Departments" value={String(stats.departments)} tone="orange" icon={<BriefcaseBusiness className="h-4 w-4" />} />
        <StatCard label="Role Mix" value={String(stats.roles)} tone="neutral" icon={<ShieldCheck className="h-4 w-4" />} />
      </section>

      <Panel
        title="Staff Directory"
        description="Search internal accounts, inspect assignments, and trigger staff lifecycle actions."
        actions={
          <div className="flex flex-wrap gap-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, email, role, or department"
              className="min-w-[260px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
            />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
        }
      >
        <TableShell
          loading={loading}
          empty="No staff records match the current filters."
          head={["Staff", "Role", "Department", "Contact", "Employment", "Status", "Actions"]}
          rows={filteredStaff.map((member) => [
            <div key={`${member.id}-staff`} className="flex items-center gap-3">
              <div className="h-11 w-11 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]">
                {member.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={member.fullName}
                    className="h-full w-full object-cover"
                    src={buildDocumentUrl(member.photoUrl)}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[var(--muted)]">
                    <UserRound className="h-4 w-4" />
                  </div>
                )}
              </div>
              <div>
                <div className="font-medium">{member.fullName}</div>
                <div className="text-xs text-[var(--muted)]">
                  {member.employeeId || "Staff ID pending"}
                </div>
              </div>
            </div>,
            member.role,
            member.department || "Unassigned",
            <div key={`${member.id}-contact`} className="space-y-1">
              <div className="inline-flex items-center gap-2 text-sm">
                <Mail className="h-3.5 w-3.5 text-[var(--muted)]" />
                {member.email}
              </div>
              <div className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
                <Phone className="h-3.5 w-3.5" />
                {member.phone || "No phone"}
              </div>
            </div>,
            <div key={`${member.id}-employment`} className="space-y-1">
              <div>{member.position || "No position"}</div>
              <div className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
                <CalendarDays className="h-3.5 w-3.5" />
                {member.employmentDate ? formatDate(member.employmentDate) : formatDate(member.createdAt)}
              </div>
            </div>,
            member.status,
            <div key={`${member.id}-actions`} className="flex flex-wrap gap-2">
              {canUpdateStaff ? (
                <ActionButton tone="ghost" onClick={() => openEditModal(member)}>
                  <PencilLine className="h-4 w-4" />
                  Edit
                </ActionButton>
              ) : null}
              {canSetStaffStatus ? (
                member.status === "ACTIVE" ? (
                  <ActionButton tone="secondary" onClick={() => void updateStatus(member, "SUSPENDED")}>
                    <Power className="h-4 w-4" />
                    Suspend
                  </ActionButton>
                ) : (
                  <ActionButton tone="secondary" onClick={() => void updateStatus(member, "ACTIVE")}>
                    <ShieldCheck className="h-4 w-4" />
                    Activate
                  </ActionButton>
                )
              ) : null}
              {canDeleteStaff ? (
                <ActionButton tone="danger" onClick={() => void removeStaff(member)}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </ActionButton>
              ) : null}
            </div>,
          ])}
        />
      </Panel>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredStaff.slice(0, 6).map((member) => (
          <article
            key={member.id}
            className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)]">
                {member.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={member.fullName}
                    className="h-full w-full object-cover"
                    src={buildDocumentUrl(member.photoUrl)}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-[var(--muted)]">
                    <UserRound className="h-5 w-5" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-base font-semibold text-[var(--foreground)]">
                    {member.fullName}
                  </h3>
                  <Badge
                    label={member.status}
                    tone={
                      member.status === "ACTIVE"
                        ? "green"
                        : member.status === "SUSPENDED"
                          ? "red"
                          : "orange"
                    }
                  />
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {member.position || "Position pending"} • {member.department || "Department pending"}
                </p>
                <p className="mt-2 text-sm text-[var(--foreground)]">{member.email}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Last login {formatDateTime(member.lastLoginAt)}
                </p>
              </div>
            </div>
          </article>
        ))}
      </section>

      <Modal
        open={modalOpen}
        title={editingStaff ? "Edit Staff" : "Create Staff"}
        description="Manage account credentials, operational role, and employment details."
        onClose={closeModal}
        footer={
          <>
            <ActionButton tone="ghost" onClick={closeModal} disabled={saving || uploading}>
              Cancel
            </ActionButton>
            <ActionButton
              onClick={() => void handleSave()}
              disabled={
                saving ||
                uploading ||
                (editingStaff ? !canUpdateStaff : !canCreateStaff)
              }
            >
              {saving ? "Saving..." : editingStaff ? "Save Changes" : "Create Staff"}
            </ActionButton>
          </>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Full Name" value={form.fullName} onChange={(value) => setForm((current) => ({ ...current, fullName: value }))} />
          <TextField label="Email" type="email" value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} />
          <TextField label="Username" value={form.username} onChange={(value) => setForm((current) => ({ ...current, username: value }))} />
          <TextField label="Staff ID" value={form.employeeId} onChange={(value) => setForm((current) => ({ ...current, employeeId: value }))} placeholder="Leave blank to auto-generate" />
          <TextField label="Phone Number" value={form.phone} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} />
          <TextField label="Position" value={form.position} onChange={(value) => setForm((current) => ({ ...current, position: value }))} />
          <TextField label="Department" value={form.department} onChange={(value) => setForm((current) => ({ ...current, department: value }))} />
          <TextField label="Employment Date" type="date" value={form.employmentDate} onChange={(value) => setForm((current) => ({ ...current, employmentDate: value }))} />
          <SelectField label="Role" value={form.role} onChange={(value) => setForm((current) => ({ ...current, role: value as Role }))} options={roleOptions} />
          <SelectField label="Status" value={form.status} onChange={(value) => setForm((current) => ({ ...current, status: value }))} options={statusOptions} />
          <TextField label={editingStaff ? "Reset Password" : "Password"} type="password" value={form.password} onChange={(value) => setForm((current) => ({ ...current, password: value }))} placeholder={editingStaff ? "Leave blank to keep current password" : "Enter password"} />
          <TextField label="Address" value={form.address} onChange={(value) => setForm((current) => ({ ...current, address: value }))} />
        </div>

        <div className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold text-[var(--foreground)]">Passport Photograph</h4>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Upload JPG, PNG, WEBP, or PDF-backed image assets up to 10MB.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-medium text-[var(--foreground)]">
              <Plus className="h-4 w-4" />
              {uploadedPhoto ? "Replace Photo" : "Upload Photo"}
              <input
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={!canUploadStaffPhoto}
                onChange={handlePhotoUpload}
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
                Uploading passport photograph... {uploadProgress}%
              </p>
            </div>
          ) : null}

          {form.photoUrl ? (
            <div className="mt-4 flex items-center gap-4">
              <div className="h-20 w-20 overflow-hidden rounded-3xl border border-[var(--border)] bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Passport preview"
                  className="h-full w-full object-cover"
                  src={buildDocumentUrl(form.photoUrl)}
                />
              </div>
              <div className="text-sm text-[var(--muted)]">
                <div>{uploadedPhoto?.originalName || "Current passport photograph"}</div>
                <div>{uploadedPhoto?.uploadedAt ? formatDateTime(uploadedPhoto.uploadedAt) : "Ready to save"}</div>
              </div>
            </div>
          ) : null}
        </div>
      </Modal>
    </PageScaffold>
  );
}
