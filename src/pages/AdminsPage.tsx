import { Fragment, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  ShieldAlert,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  UserX,
  Users as UsersIcon
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '../lib/apiClient';
import { adminApi, type AdminListItem, type AdminRole, type RoleMatrixEntry, type PageInfo } from '../lib/api/admin';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function formatDateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

function roleLabel(role: string | null): string {
  if (!role) return 'No role';
  return role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

const ASSIGNABLE_ROLES: AdminRole[] = ['support_admin', 'finance_admin', 'admin', 'super_admin'];

export default function AdminsPage() {
  const { user } = useAuth();

  const [page, setPage] = useState(1);
  const perPage = 20;
  const [admins, setAdmins] = useState<AdminListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [roleMatrix, setRoleMatrix] = useState<RoleMatrixEntry[]>([]);
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  const [busyUuid, setBusyUuid] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ uuid: string; message: string } | null>(null);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteFirstName, setInviteFirstName] = useState('');
  const [inviteLastName, setInviteLastName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('support_admin');
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState('');

  const [roleChangeUuid, setRoleChangeUuid] = useState<string | null>(null);
  const [roleChangeValue, setRoleChangeValue] = useState<AdminRole>('support_admin');

  const [deactivateUuid, setDeactivateUuid] = useState<string | null>(null);

  useEffect(() => {
    adminApi.roleMatrix().then(setRoleMatrix).catch(() => setRoleMatrix([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await adminApi.list({ page, per_page: perPage });
        if (!cancelled) {
          setAdmins(result.data);
          setPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [page]);

  function permissionsFor(role: string | null): string[] {
    if (!role) return [];
    return roleMatrix.find(r => r.role === role)?.permissions ?? [];
  }

  async function submitInvite(e: FormEvent) {
    e.preventDefault();
    setInviteError('');
    setInviteBusy(true);
    try {
      await adminApi.invite({
        first_name: inviteFirstName.trim(),
        last_name: inviteLastName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setIsInviteOpen(false);
      setInviteFirstName('');
      setInviteLastName('');
      setInviteEmail('');
      setInviteRole('support_admin');
      setPage(1);
      const result = await adminApi.list({ page: 1, per_page: perPage });
      setAdmins(result.data);
      setPageInfo(result.pageInfo);
    } catch (err) {
      setInviteError(errorMessage(err));
    } finally {
      setInviteBusy(false);
    }
  }

  function openRoleChange(admin: AdminListItem) {
    setRoleChangeUuid(admin.uuid);
    setRoleChangeValue((admin.role as AdminRole) ?? 'support_admin');
    setRowError(null);
  }

  async function submitRoleChange(e: FormEvent) {
    e.preventDefault();
    if (!roleChangeUuid) return;
    setBusyUuid(roleChangeUuid);
    setRowError(null);
    try {
      const result = await adminApi.assignRole(roleChangeUuid, roleChangeValue);
      setAdmins(prev => prev.map(a => a.uuid === roleChangeUuid ? { ...a, role: result.role } : a));
      setRoleChangeUuid(null);
    } catch (err) {
      setRowError({ uuid: roleChangeUuid, message: errorMessage(err) });
    } finally {
      setBusyUuid(null);
    }
  }

  async function confirmDeactivate() {
    if (!deactivateUuid) return;
    setBusyUuid(deactivateUuid);
    setRowError(null);
    try {
      const result = await adminApi.deactivate(deactivateUuid);
      setAdmins(prev => prev.map(a => a.uuid === deactivateUuid ? { ...a, status: result.status } : a));
      setDeactivateUuid(null);
    } catch (err) {
      setRowError({ uuid: deactivateUuid, message: errorMessage(err) });
      setDeactivateUuid(null);
    } finally {
      setBusyUuid(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">System Administrators Directory</h1>
          <p className="text-sm text-muted-foreground">Invite admin accounts, assign roles, and deactivate access. Deactivation is one-way — there is no reactivate endpoint.</p>
        </div>
        <button
          onClick={() => { setIsInviteOpen(true); setInviteError(''); }}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-4" />
          Add Administrator
        </button>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Full Name / Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4">2FA</th>
                <th className="p-4">Last Login</th>
                <th className="p-4">Created</th>
                <th className="p-4 text-right pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : admins.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">No admin accounts found.</td></tr>
              ) : (
                admins.map(a => {
                  const isSelf = user?.uuid === a.uuid;
                  const perms = permissionsFor(a.role);
                  const isExpanded = expandedRole === a.uuid;
                  return (
                    <Fragment key={a.uuid}>
                      <tr className="hover:bg-muted/10 transition-all">
                        <td className="p-4">
                          <span className="font-semibold block">{a.full_name}</span>
                          <span className="text-sm text-muted-foreground font-mono">{a.email}</span>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => setExpandedRole(isExpanded ? null : a.uuid)}
                            className="bg-secondary text-primary border-none px-2 py-0.5 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {roleLabel(a.role)}
                            {perms.length > 0 && (isExpanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />)}
                          </button>
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            a.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'
                          }`}>
                            {a.status}
                          </span>
                        </td>
                        <td className="p-4 text-muted-foreground">{a.two_factor_enabled ? 'On' : 'Off'}</td>
                        <td className="p-4 text-muted-foreground">{formatDateTime(a.last_login_at)}</td>
                        <td className="p-4 text-muted-foreground">{formatDateTime(a.created_at)}</td>
                        <td className="p-4 text-right pr-6">
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => openRoleChange(a)}
                              disabled={busyUuid === a.uuid}
                              className="bg-secondary hover:bg-muted text-foreground text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40"
                            >
                              Change Role
                            </button>
                            {a.status === 'ACTIVE' && (
                              <button
                                onClick={() => setDeactivateUuid(a.uuid)}
                                disabled={busyUuid === a.uuid || isSelf}
                                title={isSelf ? 'You cannot deactivate your own account.' : undefined}
                                className="bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all border-none cursor-pointer disabled:opacity-40 flex items-center gap-1"
                              >
                                <UserX className="size-3.5" /> Deactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && perms.length > 0 && (
                        <tr className="bg-muted/10">
                          <td colSpan={7} className="px-4 pb-3 text-xs text-muted-foreground">
                            <span className="font-bold uppercase mr-2">Permissions:</span>
                            {perms.join(', ')}
                          </td>
                        </tr>
                      )}
                      {rowError?.uuid === a.uuid && (
                        <tr>
                          <td colSpan={7} className="px-4 pb-3 text-xs text-rose-500 font-semibold">{rowError.message}</td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> admins
          </span>
          <div className="flex gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button disabled={page === pageInfo.lastPage} onClick={() => setPage(p => p + 1)} className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 font-semibold transition-all border-none cursor-pointer flex items-center gap-1">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Invite modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsInviteOpen(false)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <ShieldAlert className="size-5 text-primary" />
              Add Administrator User
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              The invitee receives a password-reset flow to set their own credentials — no password is emailed directly.
            </p>

            <form onSubmit={submitInvite} className="space-y-4 font-sans text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">First Name</label>
                  <input
                    type="text"
                    required
                    value={inviteFirstName}
                    onChange={(e) => setInviteFirstName(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Last Name</label>
                  <input
                    type="text"
                    required
                    value={inviteLastName}
                    onChange={(e) => setInviteLastName(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Corporate Email</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AdminRole)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  {ASSIGNABLE_ROLES.map(role => (
                    <option key={role} value={role}>{roleLabel(role)}</option>
                  ))}
                </select>
                {permissionsFor(inviteRole).length > 0 && (
                  <p className="text-xs text-muted-foreground pt-1">{permissionsFor(inviteRole).join(', ')}</p>
                )}
              </div>

              {inviteError && <div className="text-sm text-rose-500 font-semibold">{inviteError}</div>}

              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setIsInviteOpen(false)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={inviteBusy} className="bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5">
                  {inviteBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change role modal */}
      {roleChangeUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setRoleChangeUuid(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <UsersIcon className="size-5 text-primary" />
              Change Role
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Replaces this admin's role entirely — an admin holds exactly one role at a time.
            </p>
            <form onSubmit={submitRoleChange} className="space-y-4 font-sans text-sm">
              <select
                value={roleChangeValue}
                onChange={(e) => setRoleChangeValue(e.target.value as AdminRole)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
              >
                {ASSIGNABLE_ROLES.map(role => (
                  <option key={role} value={role}>{roleLabel(role)}</option>
                ))}
              </select>
              {permissionsFor(roleChangeValue).length > 0 && (
                <p className="text-xs text-muted-foreground">{permissionsFor(roleChangeValue).join(', ')}</p>
              )}
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setRoleChangeUuid(null)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={busyUuid === roleChangeUuid} className="bg-primary hover:bg-primary/95 disabled:opacity-40 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5">
                  {busyUuid === roleChangeUuid && <Loader2 className="size-3.5 animate-spin" />}
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate confirm */}
      {deactivateUuid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setDeactivateUuid(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <UserX className="size-5 text-rose-500" />
              Deactivate Administrator
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              This suspends the account and revokes all of its active sessions immediately. There is no reactivate action — undoing this requires a new invite.
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeactivateUuid(null)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">
                Cancel
              </button>
              <button onClick={confirmDeactivate} disabled={busyUuid === deactivateUuid} className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5">
                {busyUuid === deactivateUuid && <Loader2 className="size-3.5 animate-spin" />}
                Confirm Deactivate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
