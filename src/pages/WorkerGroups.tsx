import { useEffect, useState } from 'react';
import {
  Users,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Loader2,
  UserPlus,
  UserMinus,
  X
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { workerGroupApi, type WorkerGroup } from '../lib/api/workerGroup';
import { workerApi, type WorkerListItem } from '../lib/api/worker';

interface WorkerGroupsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function WorkerGroups({ onAddAuditLog }: WorkerGroupsProps) {
  const [groups, setGroups] = useState<WorkerGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMultiplier, setFormMultiplier] = useState('1.00');
  const [formMinTasks, setFormMinTasks] = useState('0');
  const [formXpBonus, setFormXpBonus] = useState('0');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  // Member management — there is no backend endpoint to list a group's full
  // membership roster (only a live count), so "recently added this session"
  // is tracked client-side for admin confirmation rather than pretending to
  // show a persisted roster we don't have access to.
  const [membersGroup, setMembersGroup] = useState<WorkerGroup | null>(null);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [debouncedMemberSearch, setDebouncedMemberSearch] = useState('');
  const [memberSearchResults, setMemberSearchResults] = useState<WorkerListItem[]>([]);
  const [memberSearchLoading, setMemberSearchLoading] = useState(false);
  const [memberSearchError, setMemberSearchError] = useState('');
  const [memberActionBusyUuid, setMemberActionBusyUuid] = useState<string | null>(null);
  const [memberActionError, setMemberActionError] = useState('');
  const [sessionMembers, setSessionMembers] = useState<Record<string, WorkerListItem[]>>({});

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await workerGroupApi.list();
        if (!cancelled) setGroups(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [refreshKey]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedMemberSearch(memberSearchTerm), 400);
    return () => clearTimeout(t);
  }, [memberSearchTerm]);

  useEffect(() => {
    if (!membersGroup) return;
    let cancelled = false;
    async function search() {
      setMemberSearchLoading(true);
      setMemberSearchError('');
      try {
        const result = await workerApi.list({ search: debouncedMemberSearch || undefined, per_page: 10, sort: '-created_at' });
        if (!cancelled) setMemberSearchResults(result.data);
      } catch (err) {
        if (!cancelled) setMemberSearchError(errorMessage(err));
      } finally {
        if (!cancelled) setMemberSearchLoading(false);
      }
    }
    void search();
    return () => { cancelled = true; };
  }, [membersGroup, debouncedMemberSearch]);

  function openCreate() {
    setModalMode('create');
    setEditingUuid(null);
    setFormName('');
    setFormDescription('');
    setFormMultiplier('1.00');
    setFormMinTasks('0');
    setFormXpBonus('0');
    setFormError('');
  }

  function openEdit(group: WorkerGroup) {
    setModalMode('edit');
    setEditingUuid(group.uuid);
    setFormName(group.name);
    setFormDescription(group.description ?? '');
    setFormMultiplier(String(group.multiplier));
    setFormMinTasks(String(group.min_tasks_required));
    setFormXpBonus(String(group.xp_bonus));
    setFormError('');
  }

  function closeModal() {
    setModalMode(null);
    setEditingUuid(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!formName.trim()) { setFormError('Group name is required'); return; }

    const multiplier = Number(formMultiplier);
    const minTasks = Number(formMinTasks);
    const xpBonus = Number(formXpBonus);
    if (isNaN(multiplier) || multiplier < 1) { setFormError('Multiplier must be at least 1.00'); return; }
    if (isNaN(minTasks) || minTasks < 0) { setFormError('Minimum tasks must be zero or greater'); return; }
    if (isNaN(xpBonus) || xpBonus < 0) { setFormError('XP bonus must be zero or greater'); return; }

    setFormBusy(true);
    try {
      const payload = {
        name: formName.trim(),
        description: formDescription.trim() || null,
        multiplier,
        min_tasks_required: minTasks,
        xp_bonus: xpBonus,
      };

      if (modalMode === 'create') {
        await workerGroupApi.create(payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Create Worker Group',
          details: `Created worker cohort: "${payload.name}" (multiplier ${payload.multiplier}x)`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      } else if (editingUuid) {
        await workerGroupApi.update(editingUuid, payload);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Update Worker Group',
          details: `Updated worker cohort: "${payload.name}"`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      }

      closeModal();
      setRefreshKey(k => k + 1);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setFormBusy(false);
    }
  }

  async function handleDeactivate(group: WorkerGroup) {
    setActionBusyUuid(group.uuid);
    try {
      await workerGroupApi.deactivate(group.uuid);
      setGroups(prev => prev.map(g => g.uuid === group.uuid ? { ...g, is_active: false } : g));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Deactivate Worker Group',
        details: `Deactivated worker cohort: "${group.name}"`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
    }
  }

  async function handleReactivate(group: WorkerGroup) {
    setActionBusyUuid(group.uuid);
    try {
      await workerGroupApi.update(group.uuid, { is_active: true });
      setGroups(prev => prev.map(g => g.uuid === group.uuid ? { ...g, is_active: true } : g));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Reactivate Worker Group',
        details: `Reactivated worker cohort: "${group.name}"`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
    }
  }

  function openMembers(group: WorkerGroup) {
    setMembersGroup(group);
    setMemberSearchTerm('');
    setDebouncedMemberSearch('');
    setMemberSearchResults([]);
    setMemberSearchError('');
    setMemberActionError('');
  }

  function closeMembers() {
    setMembersGroup(null);
  }

  function updateGroupMemberCount(uuid: string, count: number) {
    setGroups(prev => prev.map(g => g.uuid === uuid ? { ...g, member_count: count } : g));
    setMembersGroup(prev => (prev && prev.uuid === uuid ? { ...prev, member_count: count } : prev));
  }

  async function handleAddMember(worker: WorkerListItem) {
    if (!membersGroup) return;
    setMemberActionBusyUuid(worker.uuid);
    setMemberActionError('');
    try {
      const result = await workerGroupApi.addMember(membersGroup.uuid, worker.uuid);
      updateGroupMemberCount(membersGroup.uuid, result.member_count);
      setSessionMembers(prev => {
        const existing = prev[membersGroup.uuid] ?? [];
        if (existing.some(w => w.uuid === worker.uuid)) return prev;
        return { ...prev, [membersGroup.uuid]: [...existing, worker] };
      });
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Add Worker Group Member',
        details: `Added ${worker.full_name} to worker cohort "${membersGroup.name}"`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setMemberActionError(errorMessage(err));
    } finally {
      setMemberActionBusyUuid(null);
    }
  }

  async function handleRemoveMember(worker: WorkerListItem) {
    if (!membersGroup) return;
    setMemberActionBusyUuid(worker.uuid);
    setMemberActionError('');
    try {
      const result = await workerGroupApi.removeMember(membersGroup.uuid, worker.uuid);
      updateGroupMemberCount(membersGroup.uuid, result.member_count);
      setSessionMembers(prev => {
        const existing = prev[membersGroup.uuid] ?? [];
        return { ...prev, [membersGroup.uuid]: existing.filter(w => w.uuid !== worker.uuid) };
      });
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Remove Worker Group Member',
        details: `Removed ${worker.full_name} from worker cohort "${membersGroup.name}"`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } catch (err) {
      setMemberActionError(errorMessage(err));
    } finally {
      setMemberActionBusyUuid(null);
    }
  }

  const filteredGroups = groups.filter(g =>
    g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (g.description ?? '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const currentSessionMembers = membersGroup ? (sessionMembers[membersGroup.uuid] ?? []) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Cohorts &amp; Groups</h1>
          <p className="text-sm text-muted-foreground">Classify workers into manually-managed cohorts. Multiplier, minimum tasks, and XP bonus are configured here for future use — they are not yet applied to task rewards, XP grants, or payouts.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border-none"
        >
          <Users className="size-4" />
          Create Cohort
        </button>
      </div>

      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search cohorts by name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Name / Description</th>
                <th className="p-4 text-center">Multiplier</th>
                <th className="p-4 text-center">Min Tasks</th>
                <th className="p-4 text-center">XP Bonus</th>
                <th className="p-4 text-center">Members</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    No worker cohorts found. Click "Create Cohort" to add one.
                  </td>
                </tr>
              ) : (
                filteredGroups.map(group => (
                  <tr key={group.uuid} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-foreground block">{group.name}</span>
                        {group.description && (
                          <span className="text-sm text-muted-foreground block max-w-sm">{group.description}</span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-center font-mono text-foreground">{group.multiplier.toFixed(2)}x</td>
                    <td className="p-4 text-center font-mono text-foreground">{group.min_tasks_required}</td>
                    <td className="p-4 text-center font-mono text-foreground">{group.xp_bonus}</td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => openMembers(group)}
                        className="font-bold font-mono text-primary hover:underline cursor-pointer border-none bg-transparent"
                        title="Manage members"
                      >
                        {group.member_count}
                      </button>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${group.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                        {group.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => openMembers(group)}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                          title="Manage members"
                        >
                          <Users className="size-3.5" />
                        </button>
                        <button
                          onClick={() => openEdit(group)}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                          title="Edit"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        {group.is_active ? (
                          <button
                            onClick={() => void handleDeactivate(group)}
                            disabled={actionBusyUuid === group.uuid}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Deactivate"
                          >
                            {actionBusyUuid === group.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                          </button>
                        ) : (
                          <button
                            onClick={() => void handleReactivate(group)}
                            disabled={actionBusyUuid === group.uuid}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Reactivate"
                          >
                            {actionBusyUuid === group.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closeModal} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Users className="size-5 text-primary" />
              {modalMode === 'create' ? 'Create Worker Cohort' : 'Edit Worker Cohort'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {modalMode === 'create' ? 'Create a new manually-managed worker cohort.' : 'Update this cohort\'s details.'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
                <input
                  type="text"
                  placeholder="e.g. Elite Earners"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Description (optional)</label>
                <textarea
                  placeholder="What this cohort is for"
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 resize-none"
                />
              </div>

              <div className="bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-400 text-xs rounded-xl p-3 leading-relaxed">
                Multiplier, minimum tasks, and XP bonus are stored for future use only. They do not currently affect task rewards, XP grants, or payouts.
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Multiplier</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={formMultiplier}
                    onChange={(e) => setFormMultiplier(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Min Tasks</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formMinTasks}
                    onChange={(e) => setFormMinTasks(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">XP Bonus</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formXpBonus}
                    onChange={(e) => setFormXpBonus(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
              </div>

              {formError && (
                <div className="text-sm text-rose-500 font-semibold">{formError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formBusy}
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                >
                  {formBusy && <Loader2 className="size-3.5 animate-spin" />}
                  {modalMode === 'create' ? 'Create Cohort' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {membersGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={closeMembers} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-lg p-6 relative z-10 mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2">
                  <Users className="size-5 text-primary" />
                  Manage Members — {membersGroup.name}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">{membersGroup.member_count} member{membersGroup.member_count === 1 ? '' : 's'} currently in this cohort.</p>
              </div>
              <button onClick={closeMembers} className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none">
                <X className="size-4" />
              </button>
            </div>

            {memberActionError && <div className="text-sm text-rose-500 font-semibold mb-2">{memberActionError}</div>}

            <div className="space-y-1 mb-4">
              <label className="text-xs font-bold text-muted-foreground uppercase">Search Workers</label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search by name, username, or email..."
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>
            </div>

            <div className="bg-muted/20 rounded-xl divide-y divide-border max-h-60 overflow-y-auto mb-4">
              {memberSearchLoading ? (
                <div className="p-4 text-center"><Loader2 className="size-4 animate-spin text-primary inline" /></div>
              ) : memberSearchError ? (
                <div className="p-4 text-center text-sm text-rose-500">{memberSearchError}</div>
              ) : memberSearchResults.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">No workers found.</div>
              ) : (
                memberSearchResults.map(worker => {
                  const isSessionMember = currentSessionMembers.some(w => w.uuid === worker.uuid);
                  return (
                    <div key={worker.uuid} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate">{worker.full_name}</div>
                        <div className="text-xs text-muted-foreground truncate">{worker.email}</div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button
                          onClick={() => void handleAddMember(worker)}
                          disabled={memberActionBusyUuid === worker.uuid}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                          title="Add to cohort"
                        >
                          {memberActionBusyUuid === worker.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
                        </button>
                        <button
                          onClick={() => void handleRemoveMember(worker)}
                          disabled={memberActionBusyUuid === worker.uuid}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                          title="Remove from cohort"
                        >
                          {memberActionBusyUuid === worker.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <UserMinus className="size-3.5" />}
                        </button>
                      </div>
                      {isSessionMember && (
                        <span className="text-xs font-bold text-emerald-600 shrink-0">Added</span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {currentSessionMembers.length > 0 && (
              <div>
                <label className="text-xs font-bold text-muted-foreground uppercase block mb-1.5">Added This Session</label>
                <div className="space-y-1.5">
                  {currentSessionMembers.map(worker => (
                    <div key={worker.uuid} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2">
                      <span className="text-sm text-foreground">{worker.full_name}</span>
                      <button
                        onClick={() => void handleRemoveMember(worker)}
                        disabled={memberActionBusyUuid === worker.uuid}
                        className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer border-none bg-transparent disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
