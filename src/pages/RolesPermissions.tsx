import React, { useEffect, useState, useMemo } from 'react';
import {
  Lock,
  ShieldCheck,
  Key,
  Loader2,
  X,
  Search,
  Edit2,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { rolesPermissionsApi, type RoleMatrixEntry } from '../lib/api/rolesPermissions';
import { ApiError } from '../lib/apiClient';

interface RolesPermissionsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const PROTECTED_ROLE = 'super_admin';

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function roleLabel(role: string): string {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function RolesPermissions({ onAddAuditLog }: RolesPermissionsProps) {
  const [roles, setRoles] = useState<RoleMatrixEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [editingRole, setEditingRole] = useState<RoleMatrixEntry | null>(null);
  const [editSelection, setEditSelection] = useState<Set<string>>(new Set());
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await rolesPermissionsApi.roleMatrix();
        if (!cancelled) setRoles(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // No dedicated permission-catalog endpoint exists — the full universe of
  // permission strings is derived as the union across every role's current
  // matrix (super_admin's seeded row alone already covers all of them).
  const allPermissions = useMemo(() => {
    const set = new Set<string>();
    roles.forEach((r) => r.permissions.forEach((p) => set.add(p)));
    return Array.from(set).sort();
  }, [roles]);

  const filteredRoles = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return roles.filter((r) => r.role.toLowerCase().includes(term) || roleLabel(r.role).toLowerCase().includes(term));
  }, [roles, searchTerm]);

  const metrics = useMemo(
    () => ({ totalRoles: roles.length, totalPerms: allPermissions.length }),
    [roles, allPermissions]
  );

  function openEdit(role: RoleMatrixEntry) {
    setEditingRole(role);
    setEditSelection(new Set(role.permissions));
    setEditError('');
  }

  function closeEdit() {
    setEditingRole(null);
  }

  function togglePermission(name: string) {
    setEditSelection((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function handleSave() {
    if (!editingRole) return;
    setEditSaving(true);
    setEditError('');
    try {
      const updated = await rolesPermissionsApi.updateRolePermissions(editingRole.role, Array.from(editSelection));
      setRoles((prev) => prev.map((r) => (r.role === updated.role ? updated : r)));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Update Role Permissions',
        details: `Updated permission set for role "${roleLabel(updated.role)}" (${updated.permissions.length} permissions)`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      closeEdit();
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditSaving(false);
    }
  }

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Roles & Granular Permissions
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <Lock className="size-3 text-primary" /> {metrics.totalRoles} Defined Roles
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Edit which permissions each fixed admin role grants. Roles themselves are seeded and cannot be created or deleted here.
          </p>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Lock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Defined Roles</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.totalRoles} Roles</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Key className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">System Permissions</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.totalPerms} Caps
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Security Matrix</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              Active
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40">
        <div className="relative w-full">
          <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search roles by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {/* Directory Contents */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading roles and permissions...</span>
        </div>
      ) : (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredRoles.map((role) => {
              const isProtected = role.role === PROTECTED_ROLE;
              return (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={role.role}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
                          <Lock className="size-5" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-primary uppercase font-mono">{role.role}</span>
                          <h3 className="font-heading font-bold text-base text-foreground leading-snug">{roleLabel(role.role)}</h3>
                        </div>
                      </div>
                      {isProtected ? (
                        <span title="super_admin's permissions cannot be edited" className="p-2 text-amber-500">
                          <ShieldAlert className="size-4" />
                        </span>
                      ) : (
                        <button
                          onClick={() => openEdit(role)}
                          title="Edit permissions"
                          className="p-2 text-muted-foreground hover:bg-muted rounded-lg transition-all cursor-pointer border-none"
                        >
                          <Edit2 className="size-4" />
                        </button>
                      )}
                    </div>

                    <div className="bg-muted/20 p-3 rounded-xl space-y-2 text-xs font-mono">
                      <span className="text-muted-foreground text-[10px] uppercase font-bold block">
                        {role.permissions.length} Assigned Permission{role.permissions.length === 1 ? '' : 's'}
                      </span>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                        {role.permissions.length === 0 ? (
                          <span className="text-muted-foreground">No permissions attached</span>
                        ) : (
                          role.permissions.map((p) => (
                            <span key={p} className="bg-card text-foreground px-2 py-0.5 rounded text-[10px] font-bold border border-border/30">
                              {p}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Edit Permissions Modal */}
      <AnimatePresence>
        {editingRole && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closeEdit}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-xl w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">
                  Edit Permissions — {roleLabel(editingRole.role)}
                </h3>
                <button onClick={closeEdit} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto p-1 bg-muted/20 rounded-2xl border border-border/30">
                {allPermissions.map((p) => {
                  const isChecked = editSelection.has(p);
                  return (
                    <label
                      key={p}
                      className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-all ${
                        isChecked ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-card text-foreground hover:bg-muted'
                      }`}
                    >
                      <span className="font-mono">{p}</span>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => togglePermission(p)}
                        className="rounded border-border text-primary focus:ring-primary size-4"
                      />
                    </label>
                  );
                })}
              </div>

              {editError && <div className="text-xs font-bold text-rose-500">{editError}</div>}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={editSaving}
                  className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {editSaving && <Loader2 className="size-3.5 animate-spin" />}
                  Save Permissions
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
