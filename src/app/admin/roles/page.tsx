"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LockKeyhole,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  UserCog,
  Users2,
} from "lucide-react";
import { PageScaffold, TableShell } from "@/components/admin/Scaffold";
import {
  ActionButton,
  Badge,
  Modal,
  Panel,
  StatCard,
  TextAreaField,
  TextField,
} from "@/components/admin/Workflow";
import {
  PERMISSIONS,
  apiFetch,
  hasAnyPermission,
  hasPermission,
  loadSession,
  type PermissionCode,
  type Session,
} from "@/lib/portal";

type PermissionRecord = {
  id: string;
  code: string;
  label: string;
  description?: string | null;
  module: string;
};

type AccessRoleRecord = {
  id: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  permissions: Array<{
    permission: PermissionRecord;
  }>;
};

type UserRecord = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  accessRoles?: Array<{
    roleId: string;
    role: {
      id: string;
      name: string;
    };
  }>;
};

type RoleFormState = {
  name: string;
  description: string;
};

const initialRoleForm: RoleFormState = {
  name: "",
  description: "",
};

export default function RolesPage() {
  const session = useMemo(() => loadSession(), []) as Session | null;
  const [roles, setRoles] = useState<AccessRoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [draftPermissionCodes, setDraftPermissionCodes] = useState<string[]>([]);
  const [draftUserRoleIds, setDraftUserRoleIds] = useState<string[]>([]);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AccessRoleRecord | null>(null);
  const [roleForm, setRoleForm] = useState<RoleFormState>(initialRoleForm);
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [savingUserRoles, setSavingUserRoles] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const canViewRoles = hasPermission(session, PERMISSIONS.ACCESS_ROLES_VIEW);
  const canViewPermissions = hasPermission(
    session,
    PERMISSIONS.ACCESS_PERMISSIONS_VIEW,
  );
  const canManageRoles = hasPermission(session, PERMISSIONS.ACCESS_ROLES_MANAGE);
  const canManageRolePermissions = hasPermission(
    session,
    PERMISSIONS.ACCESS_ROLE_PERMISSIONS_MANAGE,
  );
  const canManageUserRoles = hasPermission(
    session,
    PERMISSIONS.ACCESS_USER_ROLES_MANAGE,
  );
  const canViewUsers = hasPermission(session, PERMISSIONS.USERS_VIEW);

  const refresh = useCallback(async () => {
    if (!session?.accessToken) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [rolesPayload, permissionsPayload, usersPayload] = await Promise.all([
        apiFetch<AccessRoleRecord[]>("/access-control/roles", undefined, session.accessToken),
        canViewPermissions
          ? apiFetch<PermissionRecord[]>(
              "/access-control/permissions",
              undefined,
              session.accessToken,
            )
          : Promise.resolve([]),
        canViewUsers || canManageUserRoles
          ? apiFetch<UserRecord[]>("/users", undefined, session.accessToken)
          : Promise.resolve([]),
      ]);

      setRoles(rolesPayload);
      setPermissions(permissionsPayload);
      setUsers(usersPayload);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load access control data.",
      );
    } finally {
      setLoading(false);
    }
  }, [canManageUserRoles, canViewPermissions, canViewUsers, session?.accessToken]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!session?.accessToken) {
        setLoading(false);
        setError("Your session has expired. Please sign in again.");
        return;
      }

      if (!canViewRoles) {
        setLoading(false);
        setError("You do not have permission to view access roles.");
        return;
      }

      void refresh();
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [canViewRoles, refresh, session?.accessToken]);

  const resolvedRole = roles.find((role) => role.id === selectedRoleId) ?? roles[0] ?? null;
  const resolvedUser = users.find((user) => user.id === selectedUserId) ?? users[0] ?? null;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!resolvedRole) {
        setDraftPermissionCodes([]);
        return;
      }

      if (resolvedRole.id !== selectedRoleId) {
        setSelectedRoleId(resolvedRole.id);
      }

      setDraftPermissionCodes(
        resolvedRole.permissions.map((entry) => entry.permission.code),
      );
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [resolvedRole, selectedRoleId]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!resolvedUser) {
        setDraftUserRoleIds([]);
        return;
      }

      if (resolvedUser.id !== selectedUserId) {
        setSelectedUserId(resolvedUser.id);
      }

      setDraftUserRoleIds(
        resolvedUser.accessRoles?.map((entry) => entry.role.id) ?? [],
      );
    }, 0);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [resolvedUser, selectedUserId]);

  const selectedRole = resolvedRole;
  const selectedUser = resolvedUser;

  const permissionGroups = useMemo(() => {
    return permissions.reduce<Record<string, PermissionRecord[]>>((groups, permission) => {
      if (!groups[permission.module]) {
        groups[permission.module] = [];
      }
      groups[permission.module].push(permission);
      return groups;
    }, {});
  }, [permissions]);

  const roleUserCounts = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((user) => {
      (user.accessRoles ?? []).forEach((entry) => {
        counts.set(entry.role.id, (counts.get(entry.role.id) ?? 0) + 1);
      });
    });
    return counts;
  }, [users]);

  const stats = useMemo(() => {
    const restrictedRoles = roles.filter(
      (role) => role.permissions.length <= 5,
    ).length;
    return {
      roles: roles.length,
      systemRoles: roles.filter((role) => role.isSystem).length,
      customRoles: roles.filter((role) => !role.isSystem).length,
      permissions: permissions.length,
      restrictedRoles,
    };
  }, [permissions.length, roles]);

  function openCreateRoleModal() {
    setEditingRole(null);
    setRoleForm(initialRoleForm);
    setRoleModalOpen(true);
  }

  function openEditRoleModal(role: AccessRoleRecord) {
    setEditingRole(role);
    setRoleForm({
      name: role.name,
      description: role.description ?? "",
    });
    setRoleModalOpen(true);
  }

  function closeRoleModal() {
    if (savingRole) {
      return;
    }
    setRoleModalOpen(false);
    setEditingRole(null);
    setRoleForm(initialRoleForm);
  }

  async function saveRole() {
    if (!session?.accessToken) {
      return;
    }

    if (!roleForm.name.trim()) {
      setError("Role name is required.");
      return;
    }

    setSavingRole(true);
    setError("");
    setMessage("");

    try {
      await apiFetch(
        editingRole
          ? `/access-control/roles/${editingRole.id}`
          : "/access-control/roles",
        {
          method: editingRole ? "PATCH" : "POST",
          body: JSON.stringify({
            name: roleForm.name.trim(),
            description: roleForm.description.trim() || undefined,
          }),
        },
        session.accessToken,
      );
      setMessage(
        editingRole
          ? "Access role updated successfully."
          : "Access role created successfully.",
      );
      closeRoleModal();
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save access role.",
      );
    } finally {
      setSavingRole(false);
    }
  }

  async function deleteRole(role: AccessRoleRecord) {
    if (!session?.accessToken) {
      return;
    }

    const confirmed = window.confirm(
      `Delete ${role.name}? This removes the custom role definition.`,
    );
    if (!confirmed) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await apiFetch(
        `/access-control/roles/${role.id}`,
        {
          method: "DELETE",
        },
        session.accessToken,
      );
      setMessage(`${role.name} was deleted successfully.`);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete access role.",
      );
    }
  }

  function togglePermission(code: string) {
    setDraftPermissionCodes((current) =>
      current.includes(code)
        ? current.filter((entry) => entry !== code)
        : [...current, code],
    );
  }

  async function saveRolePermissions() {
    if (!session?.accessToken || !selectedRole) {
      return;
    }

    setSavingPermissions(true);
    setError("");
    setMessage("");

    try {
      await apiFetch(
        `/access-control/roles/${selectedRole.id}/permissions`,
        {
          method: "PATCH",
          body: JSON.stringify({
            permissionCodes: draftPermissionCodes,
          }),
        },
        session.accessToken,
      );
      setMessage(`Permissions for ${selectedRole.name} were updated.`);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update role permissions.",
      );
    } finally {
      setSavingPermissions(false);
    }
  }

  function toggleUserRole(roleId: string) {
    setDraftUserRoleIds((current) =>
      current.includes(roleId)
        ? current.filter((entry) => entry !== roleId)
        : [...current, roleId],
    );
  }

  async function saveUserRoles() {
    if (!session?.accessToken || !selectedUser) {
      return;
    }

    setSavingUserRoles(true);
    setError("");
    setMessage("");

    try {
      await apiFetch(
        `/access-control/users/${selectedUser.id}/roles`,
        {
          method: "PATCH",
          body: JSON.stringify({
            roleIds: draftUserRoleIds,
          }),
        },
        session.accessToken,
      );
      setMessage(`Access roles for ${selectedUser.fullName} were updated.`);
      await refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update user access roles.",
      );
    } finally {
      setSavingUserRoles(false);
    }
  }

  if (!session?.accessToken) {
    return (
      <PageScaffold
        title="Roles & Permissions"
        description="Your session is no longer active."
        breadcrumb={[
          { label: "Admin", href: "/admin/dashboard" },
          { label: "Roles" },
        ]}
      >
        <Panel
          title="Session Expired"
          description="Sign in again to continue managing role-based permissions."
        >
          <p className="text-sm text-[var(--muted)]">
            Re-authentication is required before access control changes can be made.
          </p>
        </Panel>
      </PageScaffold>
    );
  }

  return (
    <PageScaffold
      title="Roles & Permissions"
      description="Create access roles, assign granular permissions, and connect staff to the live database-backed RBAC system."
      breadcrumb={[
        { label: "Admin", href: "/admin/dashboard" },
        { label: "Roles" },
      ]}
      actions={
        <div className="flex flex-wrap gap-3">
          <ActionButton tone="ghost" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </ActionButton>
          {canManageRoles ? (
            <ActionButton onClick={openCreateRoleModal}>
              <Plus className="h-4 w-4" />
              Create Role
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

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Access Roles" value={String(stats.roles)} tone="green" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label="System Roles" value={String(stats.systemRoles)} tone="neutral" icon={<LockKeyhole className="h-4 w-4" />} />
        <StatCard label="Custom Roles" value={String(stats.customRoles)} tone="orange" icon={<PencilLine className="h-4 w-4" />} />
        <StatCard label="Permissions" value={String(stats.permissions)} tone="green" icon={<LockKeyhole className="h-4 w-4" />} />
        <StatCard label="Restricted Roles" value={String(stats.restrictedRoles)} tone="red" icon={<UserCog className="h-4 w-4" />} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <Panel
          title="Role Directory"
          description="Review each role’s permission footprint and the number of staff currently assigned."
        >
          <TableShell
            head={["Role", "Type", "Permissions", "Assigned Users", "Actions"]}
            loading={loading}
            empty="No access roles are available."
            rows={roles.map((role) => [
              <div key={`${role.id}-name`} className="space-y-1">
                <div className="font-semibold text-[var(--foreground)]">{role.name}</div>
                <div className="text-xs text-[var(--muted)]">
                  {role.description || "No role description provided."}
                </div>
              </div>,
              <Badge
                key={`${role.id}-type`}
                label={role.isSystem ? "SYSTEM" : "CUSTOM"}
                tone={role.isSystem ? "neutral" : "blue"}
              />,
              String(role.permissions.length),
              String(roleUserCounts.get(role.id) ?? 0),
              <div key={`${role.id}-actions`} className="flex flex-wrap gap-2">
                <ActionButton tone="ghost" onClick={() => setSelectedRoleId(role.id)}>
                  Open
                </ActionButton>
                {canManageRoles ? (
                  <ActionButton tone="secondary" onClick={() => openEditRoleModal(role)}>
                    Edit
                  </ActionButton>
                ) : null}
                {canManageRoles && !role.isSystem ? (
                  <ActionButton tone="danger" onClick={() => void deleteRole(role)}>
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </ActionButton>
                ) : null}
              </div>,
            ])}
          />
        </Panel>

        <Panel
          title="Permission Workspace"
          description="Select a role and persist the exact permission set that should be enforced by route guards and UI checks."
          actions={
            canManageRolePermissions && selectedRole ? (
              <ActionButton
                onClick={() => void saveRolePermissions()}
                disabled={savingPermissions}
              >
                <Save className="h-4 w-4" />
                {savingPermissions ? "Saving..." : "Save Permissions"}
              </ActionButton>
            ) : undefined
          }
        >
          {selectedRole ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((role) => (
                  <button
                    key={role.id}
                    className={`rounded-2xl border px-4 py-2 text-sm font-medium transition ${
                      selectedRole.id === role.id
                        ? "border-[#0B5D3B] bg-emerald-50 text-[#0B5D3B]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                    }`}
                    onClick={() => setSelectedRoleId(role.id)}
                    type="button"
                  >
                    {role.name}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--foreground)]">
                    {selectedRole.name}
                  </span>
                  <Badge
                    label={selectedRole.isSystem ? "SYSTEM" : "CUSTOM"}
                    tone={selectedRole.isSystem ? "neutral" : "blue"}
                  />
                </div>
                <p className="mt-2 text-sm text-[var(--muted)]">
                  {selectedRole.description || "No description has been added for this role yet."}
                </p>
              </div>

              {Object.entries(permissionGroups).map(([module, modulePermissions]) => (
                <div key={module} className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--foreground)]">
                        {module}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {modulePermissions.length} permission
                        {modulePermissions.length === 1 ? "" : "s"} available
                        in this module.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {modulePermissions.map((permission) => {
                      const checked = draftPermissionCodes.includes(permission.code);
                      const disabled =
                        !canManageRolePermissions ||
                        (selectedRole.isSystem &&
                          permission.code === PERMISSIONS.ACCESS_ROLES_MANAGE);
                      return (
                        <label
                          key={permission.id}
                          className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
                            checked
                              ? "border-emerald-200 bg-emerald-50"
                              : "border-[var(--border)] bg-[var(--surface-muted)]"
                          } ${disabled ? "opacity-70" : ""}`}
                        >
                          <input
                            checked={checked}
                            className="mt-1 h-4 w-4 rounded border-[var(--border)] text-[#0B5D3B] focus:ring-emerald-200"
                            disabled={disabled}
                            onChange={() => togglePermission(permission.code)}
                            type="checkbox"
                          />
                          <span className="space-y-1">
                            <span className="block text-sm font-medium text-[var(--foreground)]">
                              {permission.label}
                            </span>
                            <span className="block text-xs text-[var(--muted)]">
                              {permission.code}
                            </span>
                            {permission.description ? (
                              <span className="block text-xs text-[var(--muted)]">
                                {permission.description}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-6 text-sm text-[var(--muted)]">
              Create or load an access role to begin assigning permissions.
            </div>
          )}
        </Panel>
      </section>

      {hasAnyPermission(session, [
        PERMISSIONS.ACCESS_USER_ROLES_MANAGE as PermissionCode,
        PERMISSIONS.USERS_VIEW as PermissionCode,
      ]) ? (
        <Panel
          title="Staff Role Assignment"
          description="Connect staff accounts to one or more RBAC roles that determine the permissions attached to their authenticated sessions."
          actions={
            canManageUserRoles && selectedUser ? (
              <ActionButton
                onClick={() => void saveUserRoles()}
                disabled={savingUserRoles}
              >
                <Users2 className="h-4 w-4" />
                {savingUserRoles ? "Saving..." : "Save User Roles"}
              </ActionButton>
            ) : undefined
          }
        >
          {users.length ? (
            <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
              <div className="space-y-3">
                <label className="grid gap-2 text-sm">
                  <span className="font-medium text-[var(--foreground)]">
                    Select Staff Member
                  </span>
                  <select
                    className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[#0B5D3B] focus:ring-4 focus:ring-emerald-100"
                    onChange={(event) => setSelectedUserId(event.target.value)}
                    value={selectedUserId}
                  >
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.fullName} ({user.role})
                      </option>
                    ))}
                  </select>
                </label>

                {selectedUser ? (
                  <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                    <div className="text-sm font-semibold text-[var(--foreground)]">
                      {selectedUser.fullName}
                    </div>
                    <div className="mt-1 text-xs text-[var(--muted)]">
                      {selectedUser.email}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge label={selectedUser.role} tone="neutral" />
                      <Badge
                        label={selectedUser.status}
                        tone={selectedUser.status === "ACTIVE" ? "green" : "orange"}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {roles.map((role) => {
                  const checked = draftUserRoleIds.includes(role.id);
                  return (
                    <label
                      key={role.id}
                      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
                        checked
                          ? "border-emerald-200 bg-emerald-50"
                          : "border-[var(--border)] bg-[var(--surface)]"
                      } ${canManageUserRoles ? "" : "opacity-70"}`}
                    >
                      <input
                        checked={checked}
                        className="mt-1 h-4 w-4 rounded border-[var(--border)] text-[#0B5D3B] focus:ring-emerald-200"
                        disabled={!canManageUserRoles}
                        onChange={() => toggleUserRole(role.id)}
                        type="checkbox"
                      />
                      <span className="space-y-1">
                        <span className="block text-sm font-medium text-[var(--foreground)]">
                          {role.name}
                        </span>
                        <span className="block text-xs text-[var(--muted)]">
                          {role.description || "No description provided."}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-4 py-6 text-sm text-[var(--muted)]">
              No staff accounts are available for role assignment.
            </div>
          )}
        </Panel>
      ) : null}

      <Modal
        description="Define a reusable access role for route guards and UI permission checks."
        footer={
          <>
            <ActionButton tone="ghost" onClick={closeRoleModal}>
              Cancel
            </ActionButton>
            <ActionButton onClick={() => void saveRole()} disabled={savingRole}>
              <Save className="h-4 w-4" />
              {savingRole ? "Saving..." : editingRole ? "Update Role" : "Create Role"}
            </ActionButton>
          </>
        }
        onClose={closeRoleModal}
        open={roleModalOpen}
        title={editingRole ? "Edit Access Role" : "Create Access Role"}
      >
        <div className="grid gap-4">
          <TextField
            label="Role Name"
            onChange={(value) =>
              setRoleForm((current) => ({
                ...current,
                name: value,
              }))
            }
            value={roleForm.name}
          />
          <TextAreaField
            label="Description"
            onChange={(value) =>
              setRoleForm((current) => ({
                ...current,
                description: value,
              }))
            }
            rows={4}
            value={roleForm.description}
          />
        </div>
      </Modal>
    </PageScaffold>
  );
}
