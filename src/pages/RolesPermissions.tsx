import React, { useEffect, useState } from 'react';
import {
  Check,
  Lock,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { adminApi, type RoleMatrixEntry } from '@/lib/api/admin';
import { ApiError } from '@/lib/apiClient';

interface RolesPermissionsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const PROTECTED_ROLE = 'super_admin';

function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sorted = [...b].sort();
  return [...a].sort().every((v, i) => v === sorted[i]);
}

export default function RolesPermissions({
  onAddAuditLog
}: RolesPermissionsProps) {
  const [roles, setRoles] = useState<string[]>([]);
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [savedMatrix, setSavedMatrix] = useState<Record<string, string[]>>({});
  const [editableMatrix, setEditableMatrix] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [savedRole, setSavedRole] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  useEffect(() => {
    adminApi
      .roleMatrix()
      .then((rows: RoleMatrixEntry[]) => {
        const roleNames = rows.map((r) => r.role);
        const matrix = Object.fromEntries(rows.map((r) => [r.role, r.permissions]));
        const permsUnion = Array.from(new Set(rows.flatMap((r) => r.permissions))).sort();

        setRoles(roleNames);
        setAllPermissions(permsUnion);
        setSavedMatrix(matrix);
        setEditableMatrix(matrix);
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Failed to load the role/permission matrix.'))
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = (role: string, permission: string) => {
    if (role === PROTECTED_ROLE) return;

    setEditableMatrix((prev) => {
      const current = prev[role] ?? [];
      const next = current.includes(permission)
        ? current.filter((p) => p !== permission)
        : [...current, permission];
      return { ...prev, [role]: next };
    });
  };

  const handleSaveRole = async (role: string) => {
    setRowError((prev) => ({ ...prev, [role]: '' }));
    setSavingRole(role);

    const from = savedMatrix[role] ?? [];
    const to = editableMatrix[role] ?? [];

    try {
      const updated = await adminApi.updateRolePermissions(role, to);
      setSavedMatrix((prev) => ({ ...prev, [role]: updated.permissions }));
      setEditableMatrix((prev) => ({ ...prev, [role]: updated.permissions }));
      setSavedRole(role);
      setTimeout(() => setSavedRole((cur) => (cur === role ? null : cur)), 3000);

      const added = to.filter((p) => !from.includes(p));
      const removed = from.filter((p) => !to.includes(p));
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Role Permissions',
        details: `Role "${role}": +[${added.join(', ')}] -[${removed.join(', ')}]`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setRowError((prev) => ({ ...prev, [role]: err instanceof ApiError ? err.message : 'Failed to update role permissions.' }));
    } finally {
      setSavingRole(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Access Control Roles & Permissions</h1>
          <p className="text-sm text-muted-foreground">Live RBAC matrix for the {roles.length || 5} real admin roles and {allPermissions.length || '~29'} permission strings — every toggle here maps to a real <code className="font-mono">Gate::authorize()</code> check. Each role saves independently; <span className="font-semibold text-foreground">super_admin</span> is not editable.</p>
        </div>
      </div>

      {loading ? (
        <div className="bg-card rounded-2xl shadow-sm p-8 flex items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="size-4 animate-spin" /> Loading role/permission matrix…
        </div>
      ) : loadError ? (
        <div className="bg-card rounded-2xl shadow-sm p-8 text-sm text-rose-500 font-semibold">{loadError}</div>
      ) : (
        <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Lock className="size-4 text-primary" />
            RBAC Permissions Matrix
          </h2>

          <div className="overflow-x-auto text-sm font-sans">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 min-w-56">Permission</th>
                  {roles.map((role) => (
                    <th key={role} className="p-4 text-center min-w-28">{role}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-medium text-foreground">
                {allPermissions.map((permission) => (
                  <tr key={permission} className="hover:bg-muted/10 transition-all">
                    <td className="p-4 font-mono text-xs font-semibold text-foreground">
                      {permission}
                    </td>
                    {roles.map((role) => {
                      const isAllowed = (editableMatrix[role] ?? []).includes(permission);
                      const isProtected = role === PROTECTED_ROLE;
                      return (
                        <td key={role} className="p-4 text-center">
                          <button
                            type="button"
                            disabled={isProtected}
                            onClick={() => handleToggle(role, permission)}
                            className={`size-6 rounded border transition-all inline-flex items-center justify-center ${
                              isAllowed
                                ? 'bg-primary/10 text-primary border-primary/30'
                                : 'bg-muted text-muted-foreground'
                            } ${isProtected ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            {isAllowed && <Check className="size-3.5 stroke-[3px]" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border/70">
                  <td className="p-4 text-xs font-semibold text-muted-foreground uppercase">Save role</td>
                  {roles.map((role) => {
                    const isProtected = role === PROTECTED_ROLE;
                    const dirty = !sameSet(editableMatrix[role] ?? [], savedMatrix[role] ?? []);
                    return (
                      <td key={role} className="p-4 text-center align-top">
                        {isProtected ? (
                          <span className="text-xs text-muted-foreground">Locked</span>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              disabled={!dirty || savingRole === role}
                              onClick={() => handleSaveRole(role)}
                              className="bg-primary hover:bg-primary/95 disabled:opacity-40 disabled:cursor-not-allowed text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all flex items-center gap-1 cursor-pointer"
                            >
                              {savingRole === role ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : savedRole === role ? (
                                <Check className="size-3.5 text-emerald-100" />
                              ) : null}
                              {savedRole === role ? 'Saved' : 'Save'}
                            </button>
                            {rowError[role] && (
                              <span className="text-[10px] text-rose-500 font-semibold max-w-24">{rowError[role]}</span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
