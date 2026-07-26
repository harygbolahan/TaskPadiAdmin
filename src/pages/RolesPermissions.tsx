import React, { useEffect, useState, useMemo } from 'react';
import {
  Lock,
  Plus,
  ShieldCheck,
  Key,
  Loader2,
  X,
  LayoutGrid,
  List,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { rolesPermissionsApi, type Role, type Permission } from '../lib/api/rolesPermissions';
import { ApiError } from '../lib/apiClient';

interface RolesPermissionsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function RolesPermissions({ onAddAuditLog }: RolesPermissionsProps) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');

  // Role creator modal
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [selectedPermIds, setSelectedPermIds] = useState<(string | number)[]>([]);
  const [creatorError, setCreatorError] = useState('');
  const [creatorSaving, setCreatorSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [rData, pData] = await Promise.all([rolesPermissionsApi.listRoles(), rolesPermissionsApi.listPermissions()]);
        if (!cancelled) {
          setRoles(rData);
          setPermissions(pData);
        }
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

  const togglePermission = (id: string | number) => {
    setSelectedPermIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newCode.trim()) return setCreatorError('Role code is required');
    if (!newName.trim()) return setCreatorError('Role display name is required');

    setCreatorSaving(true);
    try {
      const created = await rolesPermissionsApi.createRole({
        code: newCode.trim(),
        name: newName.trim(),
        permission_ids: selectedPermIds,
      });

      setRoles((prev) => [...prev, created]);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Create Admin Role',
        details: `Created custom role "${created.name}" (${created.code ?? created.slug ?? created.name}) with ${selectedPermIds.length} permissions`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });

      setIsCreatorOpen(false);
      setNewCode('');
      setNewName('');
      setSelectedPermIds([]);
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorSaving(false);
    }
  };

  const filteredRoles = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return roles.filter(
      (r) => r.name.toLowerCase().includes(term) || (r.code ?? r.slug ?? '').toLowerCase().includes(term)
    );
  }, [roles, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const totalRoles = roles.length;
    const totalPerms = permissions.length;
    return { totalRoles, totalPerms };
  }, [roles, permissions]);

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
            Configure administrative access roles, permission matrices, and system authority tiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsCreatorOpen(true)}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Plus className="size-4" />
            Add Custom Role
          </button>

          {/* View Switcher */}
          <div className="flex bg-muted/60 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 shrink-0">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'cards' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="size-4" />
              Cards
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3.5 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table' ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="size-4" />
              Table
            </button>
          </div>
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
            placeholder="Search roles by name or code..."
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
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredRoles.map((role) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                key={role.id}
                className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
                        <Lock className="size-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-primary uppercase font-mono">#{role.code ?? role.slug ?? role.name}</span>
                        <h3 className="font-heading font-bold text-base text-foreground leading-snug">{role.name}</h3>
                      </div>
                    </div>
                  </div>

                  <div className="bg-muted/20 p-3 rounded-xl space-y-2 text-xs font-mono">
                    <span className="text-muted-foreground text-[10px] uppercase font-bold block">Assigned Permissions</span>
                    <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                      {role.permissions.length === 0 ? (
                        <span className="text-muted-foreground">No permissions attached</span>
                      ) : (
                        role.permissions.map((p: Permission) => (
                          <span key={p.id} className="bg-card text-foreground px-2 py-0.5 rounded text-[10px] font-bold border border-border/30">
                            {p.code}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Role Code</th>
                  <th className="p-4">Display Name</th>
                  <th className="p-4">Granted Permissions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredRoles.map((role) => (
                  <tr key={role.id} className="hover:bg-muted/30 transition-all">
                    <td className="p-4 font-mono font-bold text-primary">{role.code ?? role.slug ?? role.name}</td>
                    <td className="p-4 font-bold text-foreground">{role.name}</td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {role.permissions.map((p: Permission) => (
                          <span key={p.id} className="bg-muted text-foreground px-2 py-0.5 rounded text-[10px] font-bold font-mono">
                            {p.code}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Creator Modal */}
      <AnimatePresence>
        {isCreatorOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsCreatorOpen(false)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-xl w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Create Custom Role</h3>
                <button onClick={() => setIsCreatorOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateRole} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Role Code</label>
                    <input
                      type="text"
                      placeholder="e.g. MODERATOR"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Display Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Content Moderator"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-2">Permissions Matrix</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto p-1 bg-muted/20 rounded-2xl border border-border/30">
                    {permissions.map((p) => {
                      const isChecked = selectedPermIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`p-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-all ${
                            isChecked ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-card text-foreground hover:bg-muted'
                          }`}
                        >
                          <span className="font-mono">{p.code}</span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => togglePermission(p.id)}
                            className="rounded border-border text-primary focus:ring-primary size-4"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>

                {creatorError && <div className="text-xs font-bold text-rose-500">{creatorError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreatorOpen(false)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatorSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {creatorSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Save Role
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
