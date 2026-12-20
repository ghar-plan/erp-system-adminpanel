import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Employee } from "@/utils/helpers/models/employees/employee.dto";
import useRoles from "../roles/useHooks";
import type { RbacRole } from "../roles/types";

type AssignRolesModalProps = {
  employee: Employee | null;
  onClose: () => void;
  onSaved: () => void;
};

const currentRoleIds = (employee: Employee | null) =>
  (employee?.assignedRoles || []).map((role) => role.id).filter(Boolean);

export default function AssignRolesModal({
  employee,
  onClose,
  onSaved,
}: AssignRolesModalProps) {
  const { getRolesList, assignRole } = useRoles();
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [savingRoles, setSavingRoles] = useState(false);

  useEffect(() => {
    if (!employee) return;
    setSelectedRoleIds(currentRoleIds(employee));
    setLoadingRoles(true);
    getRolesList(setRoles, { limit: 100, offset: 0 }, () => undefined).finally(
      () => setLoadingRoles(false),
    );
  }, [employee]);

  if (!employee) return null;

  const originalRoleIds = currentRoleIds(employee);
  const hasRoleChanges =
    selectedRoleIds.length !== originalRoleIds.length ||
    selectedRoleIds.some((id) => !originalRoleIds.includes(id));

  const onToggleRole = (roleId: string, checked: boolean) => {
    setSelectedRoleIds((current) =>
      checked ? [...new Set([...current, roleId])] : current.filter((id) => id !== roleId),
    );
  };

  const onSaveRoles = async () => {
    if (!employee.userId) return;
    setSavingRoles(true);
    const saved = await assignRole(employee.userId, selectedRoleIds, onSaved);
    setSavingRoles(false);
    if (saved) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl border border-border-main bg-card shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-border-main px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">Assign roles</h2>
            <p className="text-sm text-muted-foreground">
              {employee.name}
              {employee.email ? ` · ${employee.email}` : ""}
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted-foreground/10 cursor-pointer"
            onClick={onClose}
            title="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm font-semibold text-foreground mb-3">Roles</p>
          <p className="text-xs text-muted-foreground mb-3">
            The employee role stays assigned. Additional admin-created roles can be added or removed.
          </p>
          {loadingRoles ? (
            <p className="text-sm text-muted-foreground">Loading roles...</p>
          ) : roles.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((role) => {
                const checked = selectedRoleIds.includes(role.id);
                return (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 rounded-lg border border-border-main px-3 py-2 text-sm cursor-pointer hover:bg-muted-foreground/5"
                  >
                    <input
                      type="checkbox"
                      className="rounded border-border-main"
                      checked={checked}
                      onChange={(e) => onToggleRole(role.id, e.target.checked)}
                    />
                    {role.name}
                    {role.status === false ? (
                      <span className="text-xs text-muted-foreground">(Disabled)</span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No roles available. Create a role first.</p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border-main px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-md border border-border-main text-sm font-semibold text-foreground hover:bg-muted-foreground/5 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSaveRoles}
            disabled={!hasRoleChanges || savingRoles || loadingRoles || !employee.userId}
            className="h-10 px-5 rounded-md bg-primary text-white text-sm font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
