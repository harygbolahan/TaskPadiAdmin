import React, { useEffect, useState, useMemo } from 'react';
import {
  UserCheck,
  ShieldAlert,
  Loader2,
  X,
  LayoutGrid,
  List,
  Search,
  CheckCircle2,
  UserPlus,
  Ban,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { adminUserApi, type AdminUser, type AdminRole, ADMIN_ROLES } from '../lib/api/adminUser';
import { ApiError } from '../lib/apiClient';
import { toast } from '@/lib/ToastManager';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    // 422s carry the generic "given data was invalid" — surface the first field-level reason instead.
    const firstFieldError = err.errors ? Object.values(err.errors)[0]?.[0] : undefined;
    return firstFieldError ?? err.message;
  }
  return 'Something went wrong. Please try again.';
}

function roleLabel(role: string): string {
  return role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AdminsPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Admin invitation modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState<AdminRole>('admin');
  const [inviteError, setInviteError] = useState('');
  const [inviteSaving, setInviteSaving] = useState(false);

  // Deactivate confirm + per-row role change
  const [deactivateTarget, setDeactivateTarget] = useState<AdminUser | null>(null);
  const [deactivateBusy, setDeactivateBusy] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');
  const [roleChangeBusyUuid, setRoleChangeBusyUuid] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await adminUserApi.list();
        if (!cancelled) setAdmins(data);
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
  }, [refreshKey]);

  const handleInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');

    if (!email.trim()) return setInviteError('Admin email is required');
    if (!firstName.trim()) return setInviteError('First name is required');
    if (!lastName.trim()) return setInviteError('Last name is required');

    setInviteSaving(true);
    try {
      const result = await adminUserApi.create({
        email: email.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role,
      });

      if (result.promoted) {
        toast.success('Existing worker made an admin', {
          description: `${email.trim()} can now sign in here with their existing TaskPadi password, and can still use the worker app.`,
        });
      } else {
        toast.success('Invite sent', { description: `A password-setup email was sent to ${email.trim()}.` });
      }

      setIsInviteOpen(false);
      setEmail('');
      setFirstName('');
      setLastName('');
      setRole('admin');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setInviteError(errorMessage(err));
    } finally {
      setInviteSaving(false);
    }
  };

  async function handleDeactivate() {
    if (!deactivateTarget) return;
    setDeactivateBusy(true);
    setDeactivateError('');
    try {
      await adminUserApi.deactivate(deactivateTarget.uuid);
      setAdmins((prev) => prev.map((a) => (a.uuid === deactivateTarget.uuid ? { ...a, status: 'SUSPENDED' } : a)));
      setDeactivateTarget(null);
    } catch (err) {
      setDeactivateError(errorMessage(err));
    } finally {
      setDeactivateBusy(false);
    }
  }

  async function handleRoleChange(admin: AdminUser, nextRole: AdminRole) {
    if (nextRole === admin.role) return;
    setRoleChangeBusyUuid(admin.uuid);
    setRowError((prev) => ({ ...prev, [admin.uuid]: '' }));
    try {
      await adminUserApi.assignRole(admin.uuid, nextRole);
      setAdmins((prev) => prev.map((a) => (a.uuid === admin.uuid ? { ...a, role: nextRole } : a)));
    } catch (err) {
      setRowError((prev) => ({ ...prev, [admin.uuid]: errorMessage(err) }));
    } finally {
      setRoleChangeBusyUuid(null);
    }
  }

  const filteredAdmins = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return admins.filter(
      (a) => a.email.toLowerCase().includes(term) || a.full_name.toLowerCase().includes(term)
    );
  }, [admins, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = admins.length;
    const superAdmins = admins.filter((a) => a.role === 'super_admin').length;
    return { total, superAdmins };
  }, [admins]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Administrator User Management
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <UserCheck className="size-3 text-primary" /> {metrics.total} Administrators
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage system administrators, grant administrative roles, and enforce security policies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsInviteOpen(true)}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <UserPlus className="size-4" />
            Invite Administrator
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
            <UserCheck className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Admins</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ShieldAlert className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Super Admins</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.superAdmins}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Security Policy</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              Enforced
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
            placeholder="Search administrators by name or email..."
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
          <span className="text-sm font-medium text-muted-foreground">Loading administrator users...</span>
        </div>
      ) : viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredAdmins.map((admin) => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.96, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -10 }}
                key={admin.uuid}
                className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
                        {admin.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading font-bold text-base text-foreground truncate">{admin.full_name}</h3>
                        <span className="text-xs text-muted-foreground font-mono block truncate">{admin.email}</span>
                        {admin.is_worker && (
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">Also a worker</span>
                        )}
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${admin.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                      {admin.status}
                    </span>
                  </div>

                  <div className="bg-muted/20 p-3 rounded-xl space-y-2 text-xs">
                    <span className="text-muted-foreground text-[10px] uppercase font-bold block">Role</span>
                    <select
                      value={admin.role}
                      disabled={roleChangeBusyUuid === admin.uuid || admin.status !== 'ACTIVE'}
                      onChange={(e) => void handleRoleChange(admin, e.target.value as AdminRole)}
                      className="w-full bg-card border border-border/40 rounded-lg px-2 py-1.5 text-xs font-bold text-foreground disabled:opacity-50"
                    >
                      {ADMIN_ROLES.map((r) => (
                        <option key={r} value={r}>{roleLabel(r)}</option>
                      ))}
                    </select>
                    {rowError[admin.uuid] && <span className="text-[11px] text-rose-500 font-semibold block">{rowError[admin.uuid]}</span>}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className={`size-3.5 ${admin.two_factor_enabled ? 'text-emerald-500' : 'text-muted-foreground/50'}`} />
                      2FA {admin.two_factor_enabled ? 'On' : 'Off'}
                    </span>
                    {admin.status === 'ACTIVE' && (
                      <button
                        onClick={() => setDeactivateTarget(admin)}
                        className="text-rose-500 hover:underline font-semibold flex items-center gap-1 cursor-pointer border-none bg-transparent"
                      >
                        <Ban className="size-3" /> Deactivate
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Admin Name</th>
                  <th className="p-4">Email Address</th>
                  <th className="p-4">Role</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredAdmins.map((admin) => (
                  <tr key={admin.uuid} className="hover:bg-muted/30 transition-all">
                    <td className="p-4 font-bold text-foreground">
                      {admin.full_name}
                      {admin.is_worker && (
                        <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">Also a worker</span>
                      )}
                    </td>
                    <td className="p-4 font-mono text-muted-foreground">{admin.email}</td>
                    <td className="p-4">
                      <select
                        value={admin.role}
                        disabled={roleChangeBusyUuid === admin.uuid || admin.status !== 'ACTIVE'}
                        onChange={(e) => void handleRoleChange(admin, e.target.value as AdminRole)}
                        className="bg-muted/40 border-none rounded-lg px-2 py-1.5 text-xs font-bold text-foreground disabled:opacity-50"
                      >
                        {ADMIN_ROLES.map((r) => (
                          <option key={r} value={r}>{roleLabel(r)}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${admin.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                        {admin.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      {admin.status === 'ACTIVE' && (
                        <button
                          onClick={() => setDeactivateTarget(admin)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none"
                          title="Deactivate"
                        >
                          <Ban className="size-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Invite Modal */}
      <AnimatePresence>
        {isInviteOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsInviteOpen(false)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-lg w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Invite Administrator</h3>
                <button onClick={() => setIsInviteOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleInviteAdmin} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">First Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Mabrook"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Last Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Yusuf"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="admin@taskpadi.ng"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-2">Role</label>
                  <div className="flex flex-wrap gap-2">
                    {ADMIN_ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                          role === r
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-muted/40 text-muted-foreground border-border/40 hover:text-foreground'
                        }`}
                      >
                        {roleLabel(r)}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground bg-muted/20 rounded-xl p-3">
                  No password is set here — the invitee gets a password-reset email and chooses their own on first sign-in.
                  If the email already belongs to a worker, that same account becomes an admin too — same password, and it can still use the worker app.
                </p>

                {inviteError && <div className="text-xs font-bold text-rose-500">{inviteError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(false)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={inviteSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {inviteSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Send Invite
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Deactivate Confirm Modal */}
      <AnimatePresence>
        {deactivateTarget && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => !deactivateBusy && setDeactivateTarget(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-sm w-full border border-border/40 space-y-4 z-10"
            >
              <h3 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                <Ban className="size-5 text-rose-500" />
                Deactivate Administrator
              </h3>
              <p className="text-sm text-muted-foreground">
                Suspend <strong className="text-foreground">{deactivateTarget.full_name}</strong>'s admin access? They won't be able to sign in until reactivated.
              </p>
              {deactivateError && <div className="text-xs font-bold text-rose-500">{deactivateError}</div>}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeactivateTarget(null)}
                  disabled={deactivateBusy}
                  className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeactivate()}
                  disabled={deactivateBusy}
                  className="flex-1 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {deactivateBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Deactivate
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
