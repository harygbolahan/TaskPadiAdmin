import { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  ExternalLink,
  Pause,
  Play,
  XCircle,
  Copy,
  CalendarClock,
  Users,
  Sparkles,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskApi, type TaskListItem, type TaskType, type TaskStatus } from '../lib/api/task';
import { taskCategoryApi, type TaskCategory } from '../lib/api/taskCategory';

interface TaskManagementProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'INSTAGRAM_FOLLOW', label: 'Instagram Follow' },
  { value: 'INSTAGRAM_LIKE', label: 'Instagram Like' },
  { value: 'TIKTOK_FOLLOW', label: 'TikTok Follow' },
  { value: 'TELEGRAM_JOIN', label: 'Telegram Join' },
  { value: 'YOUTUBE_SUBSCRIBE', label: 'YouTube Subscribe' },
  { value: 'WEBSITE_VISIT', label: 'Website Visit' },
  { value: 'APP_DOWNLOAD', label: 'App Download' },
  { value: 'POLL_VOTE', label: 'Poll Vote' },
  { value: 'SURVEY', label: 'Survey' },
];

const STATUS_OPTIONS: TaskStatus[] = ['DRAFT', 'SCHEDULED', 'LIVE', 'PAUSED', 'SLOTS_EXHAUSTED', 'EXPIRED', 'COMPLETED', 'CANCELLED'];

function statusBadgeClasses(status: TaskStatus): string {
  switch (status) {
    case 'LIVE': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400';
    case 'PAUSED': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400';
    case 'CANCELLED': return 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400';
    case 'DRAFT': case 'SCHEDULED': return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400';
    default: return 'bg-muted text-muted-foreground';
  }
}

export default function TaskManagement({ onAddAuditLog }: TaskManagementProps) {
  const [view, setView] = useState<'List' | 'Matrix'>('List');

  // List state
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 15;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<TaskType | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');

  // Extend-expiry / raise-slots modal
  const [fieldModal, setFieldModal] = useState<{ task: TaskListItem; kind: 'extend' | 'raise' } | null>(null);
  const [fieldValue, setFieldValue] = useState('');
  const [fieldBusy, setFieldBusy] = useState(false);
  const [fieldError, setFieldError] = useState('');

  // Matrix state
  const [matrixTasks, setMatrixTasks] = useState<TaskListItem[]>([]);
  const [matrixTotal, setMatrixTotal] = useState(0);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [matrixError, setMatrixError] = useState('');

  // Create-task drawer
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newCategoryUuid, setNewCategoryUuid] = useState('');
  const [newType, setNewType] = useState<TaskType>('WEBSITE_VISIT');
  const [newTitle, setNewTitle] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [newTargetUrl, setNewTargetUrl] = useState('');
  const [newRewardNaira, setNewRewardNaira] = useState('');
  const [newTotalSlots, setNewTotalSlots] = useState('');
  const [newMaxPerWorker, setNewMaxPerWorker] = useState('');
  const [newExpiresAt, setNewExpiresAt] = useState('');
  const [creatorError, setCreatorError] = useState('');
  const [creatorBusy, setCreatorBusy] = useState(false);

  useEffect(() => {
    async function loadCategories() {
      try {
        const data = await taskCategoryApi.list();
        setCategories(data);
      } catch {
        // category list failure is non-fatal for the task list itself
      }
    }
    void loadCategories();
  }, [refreshKey]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(searchTerm); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const result = await taskApi.list({
          search: debouncedSearch || undefined,
          status: statusFilter === 'All' ? undefined : statusFilter,
          type: typeFilter === 'All' ? undefined : typeFilter,
          category_uuid: categoryFilter === 'All' ? undefined : categoryFilter,
          page,
          per_page: perPage,
          sort: '-created_at',
        });
        if (!cancelled) {
          setTasks(result.data);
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
  }, [debouncedSearch, statusFilter, typeFilter, categoryFilter, page, refreshKey]);

  // Matrix data: live tasks aggregated client-side by type x category
  useEffect(() => {
    if (view !== 'Matrix') return;
    let cancelled = false;
    async function load() {
      setMatrixLoading(true);
      setMatrixError('');
      try {
        const result = await taskApi.list({ status: 'LIVE', per_page: 100, sort: '-created_at' });
        if (!cancelled) {
          setMatrixTasks(result.data);
          setMatrixTotal(result.pageInfo?.total ?? result.data.length);
        }
      } catch (err) {
        if (!cancelled) setMatrixError(errorMessage(err));
      } finally {
        if (!cancelled) setMatrixLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [view, refreshKey]);

  function getMatrixCount(type: TaskType, categoryUuid: string): number {
    return matrixTasks.filter(t => t.type === type && t.category?.uuid === categoryUuid).length;
  }

  async function runLifecycleAction(task: TaskListItem, kind: 'publish' | 'pause' | 'resume' | 'cancel' | 'duplicate') {
    setActionBusyUuid(task.uuid);
    setActionMessage('');
    try {
      let updated: TaskListItem;
      switch (kind) {
        case 'publish': updated = await taskApi.publish(task.uuid); break;
        case 'pause': updated = await taskApi.pause(task.uuid); break;
        case 'resume': updated = await taskApi.resume(task.uuid); break;
        case 'cancel': updated = await taskApi.cancel(task.uuid); break;
        case 'duplicate': updated = await taskApi.duplicate(task.uuid); break;
      }
      if (kind === 'duplicate') {
        setActionMessage(`Duplicated as new draft: "${updated.title}"`);
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Duplicate Task',
          details: `Duplicate Task on task "${task.title}" (${task.uuid}) — new draft ${updated.uuid}`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
        setRefreshKey(k => k + 1);
      } else {
        setTasks(prev => prev.map(t => t.uuid === task.uuid ? updated : t));
        const label = kind.charAt(0).toUpperCase() + kind.slice(1) + ' Task';
        onAddAuditLog({
          id: generateAuditId(),
          action: label,
          details: `${label} on task "${task.title}" (${task.uuid})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      }
    } catch (err) {
      setActionMessage(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
      setTimeout(() => setActionMessage(''), 4000);
    }
  }

  function openFieldModal(task: TaskListItem, kind: 'extend' | 'raise') {
    setFieldModal({ task, kind });
    setFieldValue(kind === 'raise' ? String(task.total_slots) : '');
    setFieldError('');
  }

  async function submitFieldModal() {
    if (!fieldModal) return;
    const { task, kind } = fieldModal;
    setFieldError('');

    if (kind === 'extend') {
      if (!fieldValue) { setFieldError('Pick a new expiry date.'); return; }
      setFieldBusy(true);
      try {
        const updated = await taskApi.extendExpiry(task.uuid, new Date(fieldValue).toISOString());
        setTasks(prev => prev.map(t => t.uuid === task.uuid ? updated : t));
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Extend Task Expiry',
          details: `Extend Task Expiry on task "${task.title}" (${task.uuid}) — new expiry ${fieldValue}`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
        setFieldModal(null);
      } catch (err) {
        setFieldError(errorMessage(err));
      } finally {
        setFieldBusy(false);
      }
    } else {
      const slots = parseInt(fieldValue, 10);
      if (!Number.isFinite(slots) || slots < 1) { setFieldError('Enter a valid total slot count.'); return; }
      setFieldBusy(true);
      try {
        const updated = await taskApi.raiseSlots(task.uuid, slots);
        setTasks(prev => prev.map(t => t.uuid === task.uuid ? updated : t));
        onAddAuditLog({
          id: generateAuditId(),
          action: 'Raise Task Slots',
          details: `Raise Task Slots on task "${task.title}" (${task.uuid}) — total slots now ${slots}`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
        setFieldModal(null);
      } catch (err) {
        setFieldError(errorMessage(err));
      } finally {
        setFieldBusy(false);
      }
    }
  }

  async function handleCreateTaskSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreatorError('');

    if (!newCategoryUuid) { setCreatorError('Select a category'); return; }
    if (!newTitle.trim()) { setCreatorError('Title is required'); return; }
    if (!newInstructions.trim()) { setCreatorError('Instructions are required'); return; }
    if (!newTargetUrl.trim()) { setCreatorError('Target URL is required'); return; }

    const rewardNaira = parseFloat(newRewardNaira);
    const slots = parseInt(newTotalSlots, 10);
    if (!Number.isFinite(rewardNaira) || rewardNaira <= 0) { setCreatorError('Invalid reward amount'); return; }
    if (!Number.isFinite(slots) || slots <= 0) { setCreatorError('Invalid total slots'); return; }

    setCreatorBusy(true);
    try {
      const created = await taskApi.create({
        category_uuid: newCategoryUuid,
        type: newType,
        title: newTitle.trim(),
        instructions: newInstructions.trim(),
        target_url: newTargetUrl.trim(),
        reward_kobo: Math.round(rewardNaira * 100),
        total_slots: slots,
        max_per_worker: newMaxPerWorker.trim() ? parseInt(newMaxPerWorker, 10) : undefined,
        expires_at: newExpiresAt ? new Date(newExpiresAt).toISOString() : undefined,
      });

      onAddAuditLog({
        id: generateAuditId(),
        action: 'Create Task',
        details: `Created new task: "${created.title}" (${created.uuid}). Reward: ${created.reward.formatted}. Slots: ${created.total_slots}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });

      setNewCategoryUuid('');
      setNewType('WEBSITE_VISIT');
      setNewTitle('');
      setNewInstructions('');
      setNewTargetUrl('');
      setNewRewardNaira('');
      setNewTotalSlots('');
      setNewMaxPerWorker('');
      setNewExpiresAt('');
      setIsCreatorOpen(false);
      setRefreshKey(k => k + 1);
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Task Marketplace</h1>
          <p className="text-sm text-muted-foreground">Manage task listings, lifecycle actions, and routing categories.</p>
        </div>
        <div className="flex items-center gap-3 self-stretch md:self-auto">
          <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm">
            <button
              onClick={() => setView('List')}
              className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer border-none ${view === 'List' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              Task Listing
            </button>
            <button
              onClick={() => setView('Matrix')}
              className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all cursor-pointer border-none ${view === 'Matrix' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              Routing Matrix
            </button>
          </div>

          <button
            onClick={() => setIsCreatorOpen(true)}
            className="bg-primary hover:bg-primary/80 text-primary-foreground font-semibold rounded-xl px-4 py-2 text-sm flex items-center gap-1.5 shadow-sm transition-all cursor-pointer border-none"
          >
            <Plus className="size-4" />
            Create Task
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-sm font-semibold">
          {actionMessage}
        </div>
      )}

      {view === 'List' ? (
        <div className="space-y-4">
          <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search tasks by title..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value as TaskType | 'All'); setPage(1); }}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Types</option>
              {TASK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Categories</option>
              {categories.map(c => <option key={c.uuid} value={c.uuid}>{c.name}</option>)}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as TaskStatus | 'All'); setPage(1); }}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {error && <div className="text-sm text-rose-500 font-semibold">{error}</div>}

          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Task Info</th>
                    <th className="p-4 text-center">Type / Category</th>
                    <th className="p-4 text-right">Reward</th>
                    <th className="p-4 text-center">Slots</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loading ? (
                    <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
                  ) : tasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                        No tasks found matching filters.
                      </td>
                    </tr>
                  ) : (
                    tasks.map(task => (
                      <tr key={task.uuid} className="hover:bg-muted/20 transition-all">
                        <td className="p-4">
                          <div className="max-w-xs md:max-w-sm">
                            <span className="font-semibold text-sm text-foreground block truncate" title={task.title}>{task.title}</span>
                            <span className="text-xs text-muted-foreground font-mono">{task.uuid.slice(0, 8)}</span>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className="bg-secondary text-secondary-foreground text-xs font-semibold px-2 py-0.5 rounded border border-secondary">{task.type}</span>
                            <span className="text-xs text-muted-foreground font-medium mt-1">{task.category?.name ?? '—'}</span>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-bold text-sm font-mono text-foreground">{task.reward.formatted}</span>
                        </td>
                        <td className="p-4">
                          <div className="max-w-30 mx-auto space-y-1">
                            <div className="flex justify-between text-sm text-muted-foreground">
                              <span>{task.slots_taken}/{task.total_slots}</span>
                              <span>{Math.round((task.slots_taken / task.total_slots) * 100)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div className="bg-primary h-full transition-all duration-500" style={{ width: `${Math.min(100, (task.slots_taken / task.total_slots) * 100)}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${statusBadgeClasses(task.status)}`}>{task.status}</span>
                        </td>
                        <td className="p-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1 justify-center flex-wrap">
                            {(task.status === 'DRAFT' || task.status === 'SCHEDULED') && (
                              <button onClick={() => void runLifecycleAction(task, 'publish')} disabled={actionBusyUuid === task.uuid} title="Publish" className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-600 rounded transition-all border-none disabled:opacity-40 cursor-pointer">
                                <Play className="size-3.5" />
                              </button>
                            )}
                            {task.status === 'LIVE' && (
                              <button onClick={() => void runLifecycleAction(task, 'pause')} disabled={actionBusyUuid === task.uuid} title="Pause" className="p-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/20 text-amber-600 rounded transition-all border-none disabled:opacity-40 cursor-pointer">
                                <Pause className="size-3.5" />
                              </button>
                            )}
                            {(task.status === 'PAUSED' || task.status === 'SLOTS_EXHAUSTED') && (
                              <button onClick={() => void runLifecycleAction(task, 'resume')} disabled={actionBusyUuid === task.uuid} title="Resume" className="p-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 text-emerald-600 rounded transition-all border-none disabled:opacity-40 cursor-pointer">
                                <Play className="size-3.5" />
                              </button>
                            )}
                            {task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && (
                              <button onClick={() => void runLifecycleAction(task, 'cancel')} disabled={actionBusyUuid === task.uuid} title="Cancel" className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 rounded transition-all border-none disabled:opacity-40 cursor-pointer">
                                <XCircle className="size-3.5" />
                              </button>
                            )}
                            <button onClick={() => void runLifecycleAction(task, 'duplicate')} disabled={actionBusyUuid === task.uuid} title="Duplicate as draft" className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-all border-none disabled:opacity-40 cursor-pointer">
                              <Copy className="size-3.5" />
                            </button>
                            {task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && (
                              <>
                                <button onClick={() => openFieldModal(task, 'extend')} title="Extend expiry" className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-all border-none cursor-pointer">
                                  <CalendarClock className="size-3.5" />
                                </button>
                                <button onClick={() => openFieldModal(task, 'raise')} title="Raise slots" className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-all border-none cursor-pointer">
                                  <Users className="size-3.5" />
                                </button>
                              </>
                            )}
                            <a href={task.target_url} target="_blank" rel="noreferrer" title="Open Target Link" className="p-1.5 hover:bg-muted text-primary rounded transition-all">
                              <ExternalLink className="size-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {pageInfo && pageInfo.lastPage > 1 && (
            <div className="bg-card rounded-2xl shadow-sm px-5 py-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> — <strong className="text-foreground">{pageInfo.total}</strong> tasks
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
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Type × Category Routing Matrix</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Live task counts by task type and category{matrixTotal > matrixTasks.length ? ` (sample of ${matrixTasks.length} of ${matrixTotal} live tasks)` : ''}.
              </p>
            </div>

            {matrixError && <div className="text-sm text-rose-500 font-semibold">{matrixError}</div>}

            {matrixLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-none rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      <th className="p-4">Type</th>
                      {categories.map(c => <th key={c.uuid} className="p-4 text-center">{c.name}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono text-sm">
                    {TASK_TYPES.map(t => (
                      <tr key={t.value} className="hover:bg-muted/10 transition-all">
                        <td className="p-4 font-sans font-bold text-sm bg-muted/10 text-foreground border-r border-border/50 shrink-0">{t.label}</td>
                        {categories.map(c => {
                          const count = getMatrixCount(t.value, c.uuid);
                          return (
                            <td key={c.uuid} className="p-4 text-center">
                              {count > 0 ? (
                                <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-primary font-bold">{count}</span>
                              ) : (
                                <span className="text-muted-foreground/30">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Extend-expiry / Raise-slots modal */}
      {fieldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setFieldModal(null)} />
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-sm p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground mb-1">
              {fieldModal.kind === 'extend' ? 'Extend Task Expiry' : 'Raise Total Slots'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4 truncate">{fieldModal.task.title}</p>
            {fieldModal.kind === 'extend' ? (
              <input
                type="datetime-local"
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
              />
            ) : (
              <input
                type="number"
                min={1}
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
              />
            )}
            {fieldError && <div className="text-sm text-rose-500 font-semibold mt-2">{fieldError}</div>}
            <div className="flex gap-2 justify-end pt-4">
              <button onClick={() => setFieldModal(null)} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer">Cancel</button>
              <button onClick={() => void submitFieldModal()} disabled={fieldBusy} className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5">
                {fieldBusy && <Loader2 className="size-3.5 animate-spin" />}
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Task Creator Drawer */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setIsCreatorOpen(false)} />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-lg transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl">

                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-5 text-primary" />
                    <h2 className="text-base font-heading font-semibold text-foreground">Create Task</h2>
                  </div>
                  <button onClick={() => setIsCreatorOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-all border-none">
                    <X className="size-5" />
                  </button>
                </div>

                <form onSubmit={handleCreateTaskSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
                  {creatorError && (
                    <div className="bg-rose-50 dark:bg-rose-950/20 text-rose-800 dark:text-rose-400 text-sm font-semibold rounded-xl p-3">{creatorError}</div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Category</label>
                      <select
                        value={newCategoryUuid}
                        onChange={(e) => setNewCategoryUuid(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        <option value="">Select category…</option>
                        {categories.filter(c => c.is_active).map(c => <option key={c.uuid} value={c.uuid}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Task Type</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as TaskType)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        {TASK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Subscribe to TaskFarm YouTube Channel"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Instructions</label>
                    <textarea
                      placeholder="Step-by-step instructions for the worker."
                      value={newInstructions}
                      onChange={(e) => setNewInstructions(e.target.value)}
                      rows={4}
                      className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Target URL</label>
                    <input
                      type="url"
                      placeholder="e.g. https://youtube.com/c/taskfarm"
                      value={newTargetUrl}
                      onChange={(e) => setNewTargetUrl(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Reward (₦)</label>
                      <input
                        type="number"
                        value={newRewardNaira}
                        onChange={(e) => setNewRewardNaira(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Total Slots</label>
                      <input
                        type="number"
                        value={newTotalSlots}
                        onChange={(e) => setNewTotalSlots(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Max/Worker</label>
                      <input
                        type="number"
                        placeholder="1"
                        value={newMaxPerWorker}
                        onChange={(e) => setNewMaxPerWorker(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Expires At (optional)</label>
                    <input
                      type="datetime-local"
                      value={newExpiresAt}
                      onChange={(e) => setNewExpiresAt(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>
                </form>

                <div className="px-6 py-5 bg-muted/20 flex gap-3">
                  <button type="button" onClick={() => setIsCreatorOpen(false)} className="flex-1 bg-card hover:bg-muted border-none text-foreground text-center py-2 text-sm font-semibold rounded-xl transition-all cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateTaskSubmit}
                    disabled={creatorBusy}
                    className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2 text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5 border-none"
                  >
                    {creatorBusy && <Loader2 className="size-3.5 animate-spin" />}
                    Create Task
                  </button>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
