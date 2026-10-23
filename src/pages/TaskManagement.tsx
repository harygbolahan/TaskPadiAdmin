import { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Plus,
  ExternalLink,
  Pause,
  Play,
  XCircle,
  CalendarClock,
  Users,
  Link2,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  LayoutGrid,
  List,
  RotateCcw,
  CheckSquare,
  Layers,
  Eye,
  Copy,
  Check,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { toast } from '../lib/ToastManager';
import { taskApi, type TaskListItem, type TaskDetail, type TaskType, type TaskStatus } from '../lib/api/task';
import { taskCategoryApi, type TaskCategory } from '../lib/api/taskCategory';
import { taskTypeApi, type TaskType as TaskTypeConfig } from '../lib/api/taskType';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';

interface TaskManagementProps {
  onAddAuditLog: (log: AuditLog) => void;
  setActiveTab?: (tab: string) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

const STATUS_OPTIONS: TaskStatus[] = ['DRAFT', 'SCHEDULED', 'LIVE', 'PAUSED', 'SLOTS_EXHAUSTED', 'EXPIRED', 'COMPLETED', 'CANCELLED'];

function statusBadgeClasses(status: TaskStatus): string {
  switch (status) {
    case 'LIVE':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/40';
    case 'PAUSED':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40';
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/40';
    case 'COMPLETED':
      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/40';
    case 'DRAFT':
    case 'SCHEDULED':
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border border-slate-200/50 dark:border-slate-700/40';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export default function TaskManagement({ onAddAuditLog }: TaskManagementProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // List state
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [pageInfo, setPageInfo] = useState<{ currentPage: number; lastPage: number; total: number } | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 12;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<TaskType | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [taskTypes, setTaskTypes] = useState<TaskTypeConfig[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskListItem | null>(null);

  // Extend-expiry / raise-slots modal
  const [fieldModal, setFieldModal] = useState<{ task: TaskListItem; kind: 'extend' | 'raise' | 'url' } | null>(null);
  const [fieldValue, setFieldValue] = useState('');
  const [fieldBusy, setFieldBusy] = useState(false);
  const [fieldError, setFieldError] = useState('');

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

  // View Task Details Drawer state
  const [selectedTaskUuid, setSelectedTaskUuid] = useState<string | null>(null);
  const [detailTask, setDetailTask] = useState<TaskDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [copiedInstructions, setCopiedInstructions] = useState(false);

  // Fetch task detail when selectedTaskUuid changes
  useEffect(() => {
    if (!selectedTaskUuid) {
      setDetailTask(null);
      return;
    }
    let cancelled = false;
    async function load() {
      setDetailLoading(true);
      setDetailError('');
      try {
        const t = await taskApi.show(selectedTaskUuid!);
        if (!cancelled) setDetailTask(t);
      } catch (err) {
        if (!cancelled) {
          const msg = errorMessage(err);
          setDetailError(msg);
          toast.error('Failed to load task details', { description: msg });
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedTaskUuid, refreshKey]);

  useEffect(() => {
    async function loadCategories() {
      try {
        const data = await taskCategoryApi.list();
        setCategories(data);
      } catch (err) {
        // non-fatal: filters/create-drawer just show fewer categories, but the admin should still know why
        toast.error('Failed to load task categories', { description: errorMessage(err) });
      }
    }
    void loadCategories();
  }, [refreshKey]);

  useEffect(() => {
    async function loadTaskTypes() {
      try {
        const data = await taskTypeApi.list();
        setTaskTypes(data.filter((t) => t.is_active));
      } catch (err) {
        // non-fatal: filters/create-drawer just show fewer task types, but the admin should still know why
        toast.error('Failed to load task types', { description: errorMessage(err) });
      }
    }
    void loadTaskTypes();
  }, [refreshKey]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 350);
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
        if (!cancelled) {
          const msg = errorMessage(err);
          setError(msg);
          toast.error('Failed to load task campaigns', { description: msg });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, statusFilter, typeFilter, categoryFilter, page, refreshKey]);

  const isAnyFilterActive = useMemo(() => {
    return searchTerm !== '' || statusFilter !== 'All' || typeFilter !== 'All' || categoryFilter !== 'All';
  }, [searchTerm, statusFilter, typeFilter, categoryFilter]);

  function clearAllFilters() {
    setSearchTerm('');
    setStatusFilter('All');
    setTypeFilter('All');
    setCategoryFilter('All');
    setPage(1);
  }

  // Summary Metrics computed from current state / pageInfo
  const metrics = useMemo(() => {
    const total = pageInfo?.total ?? tasks.length;
    const live = tasks.filter((t) => t.status === 'LIVE').length;
    const paused = tasks.filter((t) => t.status === 'PAUSED').length;
    const completed = tasks.filter((t) => t.status === 'COMPLETED' || t.status === 'SLOTS_EXHAUSTED').length;
    return { total, live, paused, completed };
  }, [tasks, pageInfo]);

  async function handleTogglePause(task: TaskListItem) {
    setActionBusyUuid(task.uuid);
    try {
      if (task.status === 'LIVE') {
        await taskApi.pause(task.uuid);
        toast.success(`Task "${task.title}" paused`);
      } else {
        await taskApi.resume(task.uuid);
        toast.success(`Task "${task.title}" resumed`);
      }
      onAddAuditLog({
        id: generateAuditId(),
        action: task.status === 'LIVE' ? 'Pause Task' : 'Resume Task',
        details: `${task.status === 'LIVE' ? 'Paused' : 'Resumed'} task ${task.uuid} ("${task.title}").`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(task.status === 'LIVE' ? 'Failed to pause task' : 'Failed to resume task', { description: errorMessage(err) });
    } finally {
      setActionBusyUuid(null);
    }
  }

  async function handlePublishTask(task: TaskListItem) {
    setActionBusyUuid(task.uuid);
    try {
      await taskApi.publish(task.uuid);
      toast.success(`Task "${task.title}" published`);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Publish Task',
        details: `Published task ${task.uuid} ("${task.title}").`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error('Failed to publish task', { description: errorMessage(err) });
    } finally {
      setActionBusyUuid(null);
    }
  }

  async function handleCancelTask(task: TaskListItem) {
    if (!confirm(`Are you sure you want to cancel "${task.title}"? Unused slots will be refunded to sponsor.`)) return;
    setActionBusyUuid(task.uuid);
    try {
      await taskApi.cancel(task.uuid);
      toast.success(`Task "${task.title}" cancelled`);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Cancel Task',
        details: `Cancelled task ${task.uuid} ("${task.title}").`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error('Failed to cancel task', { description: errorMessage(err) });
    } finally {
      setActionBusyUuid(null);
    }
  }

  function handleDeleted() {
    if (deleteTarget) {
      toast.success(`Task "${deleteTarget.title}" deleted`);
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Delete Task',
        details: `Deleted task ${deleteTarget.uuid} ("${deleteTarget.title}").`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    }
    if (selectedTaskUuid === deleteTarget?.uuid) setSelectedTaskUuid(null);
    setDeleteTarget(null);
    setRefreshKey((k) => k + 1);
  }

  function openFieldModal(task: TaskListItem, kind: 'extend' | 'raise' | 'url') {
    setFieldModal({ task, kind });
    setFieldValue(kind === 'url' ? task.target_url : '');
    setFieldError('');
  }

  async function submitFieldModal() {
    if (!fieldModal) return;
    const val = fieldValue.trim();
    if (!val) {
      setFieldError('Field value is required.');
      return;
    }
    setFieldBusy(true);
    setFieldError('');
    try {
      if (fieldModal.kind === 'extend') {
        const iso = new Date(val).toISOString();
        await taskApi.extendExpiry(fieldModal.task.uuid, iso);
        toast.success(`Extended expiry date for "${fieldModal.task.title}"`);
      } else if (fieldModal.kind === 'raise') {
        const delta = parseInt(val, 10);
        if (!Number.isFinite(delta) || delta <= 0) {
          setFieldError('Enter a positive integer delta.');
          setFieldBusy(false);
          return;
        }
        await taskApi.raiseSlots(fieldModal.task.uuid, delta);
        toast.success(`Added ${delta} extra slots for "${fieldModal.task.title}"`);
      } else {
        await taskApi.update(fieldModal.task.uuid, { target_url: val });
        toast.success(`Updated target URL for "${fieldModal.task.title}"`);
      }
      setFieldModal(null);
      setFieldValue('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = errorMessage(err);
      setFieldError(msg);
      toast.error('Failed to update task', { description: msg });
    } finally {
      setFieldBusy(false);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return setCreatorError('Title is required.');
    if (!newInstructions.trim()) return setCreatorError('Instructions are required.');
    const rewardNaira = parseFloat(newRewardNaira);
    if (!Number.isFinite(rewardNaira) || rewardNaira <= 0) return setCreatorError('Enter a valid reward amount in Naira.');
    const totalSlots = parseInt(newTotalSlots, 10);
    if (!Number.isFinite(totalSlots) || totalSlots <= 0) return setCreatorError('Total slots must be a positive integer.');

    setCreatorBusy(true);
    setCreatorError('');
    try {
      await taskApi.create({
        category_uuid: newCategoryUuid || undefined,
        type: newType,
        title: newTitle.trim(),
        instructions: newInstructions.trim(),
        target_url: newTargetUrl.trim() || undefined,
        reward_kobo: Math.round(rewardNaira * 100),
        total_slots: totalSlots,
        max_per_worker: parseInt(newMaxPerWorker, 10) || 1,
        expires_at: newExpiresAt ? new Date(newExpiresAt).toISOString() : undefined,
      });

      onAddAuditLog({
        id: generateAuditId(),
        action: 'Create Task',
        details: `Created task "${newTitle.trim()}" with ${totalSlots} slots at ₦${rewardNaira}/slot.`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });

      toast.success(`Task "${newTitle.trim()}" created`);
      setIsCreatorOpen(false);
      setNewTitle('');
      setNewInstructions('');
      setNewTargetUrl('');
      setNewRewardNaira('');
      setNewTotalSlots('');
      setNewMaxPerWorker('');
      setNewExpiresAt('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = errorMessage(err);
      setCreatorError(msg);
      toast.error('Failed to create task', { description: msg });
    } finally {
      setCreatorBusy(false);
    }
  }


  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Task Campaign Management</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Tasks
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure campaign tasks, manage total slots, monitor live engagement, and extend deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Create Task Button */}
          <button
            onClick={() => setIsCreatorOpen(true)}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Plus className="size-4" />
            Create Task Campaign
          </button>

          {/* View Mode Switcher */}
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckSquare className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Live Campaigns</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.live}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Pause className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Paused Tasks</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.paused}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Completed</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.completed}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Layers className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Loaded</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search tasks by title or task UUID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TaskStatus | 'All');
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as TaskType | 'All');
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Task Types</option>
              {taskTypes.map((tt) => (
                <option key={tt.code} value={tt.code}>
                  {tt.name}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="text-sm bg-muted/40 rounded-xl px-3.5 py-2.5 font-medium focus:outline-none text-foreground border-none cursor-pointer hover:bg-muted/60 transition-colors"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.uuid} value={c.uuid}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {isAnyFilterActive && (
            <button
              onClick={clearAllFilters}
              className="text-xs font-semibold text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 px-3.5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 border-none cursor-pointer"
            >
              <RotateCcw className="size-3.5" /> Reset Filters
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
          <span className="text-sm font-medium text-muted-foreground">Loading task campaigns...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {tasks.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <CheckSquare className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No task campaigns found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting your search keyword or clearing status and category filters.
                </p>
                {isAnyFilterActive && (
                  <button
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 px-3.5 py-2 rounded-xl transition-all cursor-pointer border-none"
                  >
                    <RotateCcw className="size-3.5" /> Clear Filters
                  </button>
                )}
              </div>
            ) : (
              tasks.map((task) => {
                const filledRatio = task.total_slots > 0 ? (task.slots_taken / task.total_slots) * 100 : 0;
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    key={task.uuid}
                    className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 flex flex-col justify-between p-5 space-y-4"
                  >
                    <div className="space-y-3">
                      {/* Title & Badge */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                            {task.type}
                          </span>
                          <h3
                            onClick={() => setSelectedTaskUuid(task.uuid)}
                            className="font-heading font-bold text-base text-foreground leading-snug hover:text-primary transition-colors line-clamp-2 mt-0.5 cursor-pointer"
                            title="Click to view task details"
                          >
                            {task.title}
                          </h3>
                        </div>

                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusBadgeClasses(task.status)}`}>
                          {task.status}
                        </span>
                      </div>

                      {/* Reward and Slot Telemetry */}
                      <div className="grid grid-cols-2 gap-2 bg-muted/20 p-3 rounded-xl text-xs">
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Reward / Task</span>
                          <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                            {task.reward.formatted}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Filled Slots</span>
                          <span className="font-bold font-mono text-foreground text-sm">
                            {task.slots_taken} / {task.total_slots}
                          </span>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="space-y-1">
                        <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              filledRatio >= 100 ? 'bg-blue-500' : 'bg-primary'
                            }`}
                            style={{ width: `${Math.min(100, filledRatio)}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                          <span>{Math.round(filledRatio)}% filled</span>
                          <span>Max {task.max_per_worker}/worker</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-border/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedTaskUuid(task.uuid)}
                          className="p-1.5 text-primary hover:text-primary/80 bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors cursor-pointer"
                          title="View Task Details"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          onClick={() => openFieldModal(task, 'extend')}
                          className="p-1.5 text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted rounded-lg transition-colors cursor-pointer"
                          title="Extend Expiry Date"
                        >
                          <CalendarClock className="size-4" />
                        </button>
                        <button
                          onClick={() => openFieldModal(task, 'raise')}
                          className="p-1.5 text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted rounded-lg transition-colors cursor-pointer"
                          title="Raise Total Slots"
                        >
                          <Users className="size-4" />
                        </button>
                        {(task.status === 'DRAFT' || task.status === 'SCHEDULED') && (
                          <button
                            onClick={() => openFieldModal(task, 'url')}
                            className="p-1.5 text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted rounded-lg transition-colors cursor-pointer"
                            title="Edit Target URL"
                          >
                            <Link2 className="size-4" />
                          </button>
                        )}
                        {task.target_url && (
                          <a
                            href={task.target_url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-muted-foreground hover:text-foreground bg-muted/40 hover:bg-muted rounded-lg transition-colors cursor-pointer"
                            title="Open Target URL"
                          >
                            <ExternalLink className="size-4" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {task.status === 'DRAFT' || task.status === 'SCHEDULED' ? (
                          <button
                            onClick={() => void handlePublishTask(task)}
                            disabled={actionBusyUuid === task.uuid}
                            className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl text-xs px-2.5 py-1.5 border border-emerald-500/20 transition-all cursor-pointer flex items-center gap-1 disabled:opacity-40"
                          >
                            {actionBusyUuid === task.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                            Publish
                          </button>
                        ) : task.status === 'LIVE' ? (
                          <button
                            onClick={() => void handleTogglePause(task)}
                            disabled={actionBusyUuid === task.uuid}
                            className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold rounded-xl text-xs px-2.5 py-1.5 border border-amber-500/20 transition-all cursor-pointer flex items-center gap-1 disabled:opacity-40"
                          >
                            {actionBusyUuid === task.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Pause className="size-3.5" />}
                            Pause
                          </button>
                        ) : task.status === 'PAUSED' ? (
                          <button
                            onClick={() => void handleTogglePause(task)}
                            disabled={actionBusyUuid === task.uuid}
                            className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl text-xs px-2.5 py-1.5 border border-emerald-500/20 transition-all cursor-pointer flex items-center gap-1 disabled:opacity-40"
                          >
                            {actionBusyUuid === task.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                            Resume
                          </button>
                        ) : null}

                        {task.status !== 'CANCELLED' && task.status !== 'COMPLETED' && (
                          <button
                            onClick={() => void handleCancelTask(task)}
                            disabled={actionBusyUuid === task.uuid}
                            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold rounded-xl text-xs px-2 py-1.5 border border-rose-500/20 transition-all cursor-pointer disabled:opacity-40"
                            title="Cancel Task"
                          >
                            <XCircle className="size-3.5" />
                          </button>
                        )}

                        {task.slots_taken === 0 && (
                          <button
                            onClick={() => setDeleteTarget(task)}
                            className="bg-card hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground font-bold rounded-xl text-xs px-2 py-1.5 border border-border/50 hover:border-rose-500/20 transition-all cursor-pointer"
                            title="Delete Task"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Table View */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Task Campaign</th>
                  <th className="p-4">Type</th>
                  <th className="p-4 text-center">Reward</th>
                  <th className="p-4 text-center">Slots (Filled/Total)</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-muted-foreground">
                      No task campaigns found matching current filters.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => (
                    <tr key={task.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4">
                        <div className="min-w-0 cursor-pointer" onClick={() => setSelectedTaskUuid(task.uuid)}>
                          <span className="font-bold text-foreground block truncate hover:text-primary transition-colors">{task.title}</span>
                          <span className="text-xs text-muted-foreground font-mono block">UUID: #{task.uuid.slice(0, 8)}</span>
                        </div>
                      </td>
                      <td className="p-4 font-mono font-bold text-primary text-xs">{task.type}</td>
                      <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {task.reward.formatted}
                      </td>
                      <td className="p-4 text-center font-mono font-bold text-foreground">
                        {task.slots_taken} / {task.total_slots}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(task.status)}`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedTaskUuid(task.uuid)}
                            className="bg-primary/10 hover:bg-primary/20 text-primary font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer flex items-center gap-1"
                            title="View Task Details"
                          >
                            <Eye className="size-3.5" /> View
                          </button>
                          {task.status === 'DRAFT' || task.status === 'SCHEDULED' ? (
                            <button
                              onClick={() => void handlePublishTask(task)}
                              className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            >
                              Publish
                            </button>
                          ) : task.status === 'LIVE' ? (
                            <button
                              onClick={() => void handleTogglePause(task)}
                              className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            >
                              Pause
                            </button>
                          ) : task.status === 'PAUSED' ? (
                            <button
                              onClick={() => void handleTogglePause(task)}
                              className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            >
                              Resume
                            </button>
                          ) : null}
                          {(task.status === 'DRAFT' || task.status === 'SCHEDULED') && (
                            <button
                              onClick={() => openFieldModal(task, 'url')}
                              className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            >
                              Edit URL
                            </button>
                          )}
                          <button
                            onClick={() => openFieldModal(task, 'extend')}
                            className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                          >
                            Extend
                          </button>
                          {task.slots_taken === 0 && (
                            <button
                              onClick={() => setDeleteTarget(task)}
                              className="bg-muted hover:bg-rose-500/10 hover:text-rose-500 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                              title="Delete Task"
                            >
                              <Trash2 className="size-3.5" />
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
      )}

      {/* Pagination Footer */}
      {pageInfo && pageInfo.lastPage > 1 && (
        <div className="bg-card rounded-2xl p-4 shadow-sm border border-border/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <span className="text-muted-foreground text-center sm:text-left">
            Showing Page <strong className="text-foreground">{pageInfo.currentPage}</strong> of <strong className="text-foreground">{pageInfo.lastPage}</strong> —{' '}
            <strong className="text-foreground">{pageInfo.total}</strong> total tasks
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="size-4" /> Previous
            </button>
            <button
              disabled={page === pageInfo.lastPage}
              onClick={() => setPage((p) => p + 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-3.5 py-2 disabled:opacity-40 disabled:hover:bg-muted font-bold transition-all border-none cursor-pointer flex items-center gap-1"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Create Task Campaign Drawer */}
      <AnimatePresence>
        {isCreatorOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsCreatorOpen(false)}
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-6">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                className="pointer-events-auto w-screen max-w-full sm:max-w-3xl md:max-w-4xl lg:max-w-[850px] xl:max-w-[950px] bg-card shadow-2xl flex flex-col justify-between sm:rounded-l-3xl border-l border-border/40 overflow-hidden"
              >
                {/* Drawer Header */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 flex items-center justify-between border-b border-border/30">
                  <div className="flex items-center gap-3">
                    <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0 border border-primary/20">
                      <Plus className="size-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-heading font-bold text-foreground">Create Task Campaign</h2>
                      <span className="text-xs text-muted-foreground">Publish new task campaign and allocate reward slots.</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsCreatorOpen(false)}
                    className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-all border-none shrink-0 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Form Contents */}
                <form onSubmit={handleCreateTask} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Task Type</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as TaskType)}
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer"
                      >
                        {taskTypes.map((tt) => (
                          <option key={tt.code} value={tt.code}>
                            {tt.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Category (Optional)</label>
                      <select
                        value={newCategoryUuid}
                        onChange={(e) => setNewCategoryUuid(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer"
                      >
                        <option value="">No Category</option>
                        {categories.map((c) => (
                          <option key={c.uuid} value={c.uuid}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Task Campaign Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Follow @taskpadi_official on Instagram"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Instructions for Earners</label>
                    <textarea
                      rows={3}
                      placeholder="Specify step-by-step instructions (e.g. Click target link, follow account, take screenshot of profile)..."
                      value={newInstructions}
                      onChange={(e) => setNewInstructions(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Target URL (Optional)</label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={newTargetUrl}
                      onChange={(e) => setNewTargetUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                    <div>
                      <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Reward Per Slot (₦)</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="50"
                        value={newRewardNaira}
                        onChange={(e) => setNewRewardNaira(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Total Available Slots</label>
                      <input
                        type="number"
                        placeholder="100"
                        value={newTotalSlots}
                        onChange={(e) => setNewTotalSlots(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Max Per Worker</label>
                      <input
                        type="number"
                        placeholder="1"
                        value={newMaxPerWorker}
                        onChange={(e) => setNewMaxPerWorker(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Expiration Date (Optional)</label>
                    <input
                      type="datetime-local"
                      value={newExpiresAt}
                      onChange={(e) => setNewExpiresAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer"
                    />
                  </div>

                  {creatorError && <div className="text-xs font-bold text-rose-500 bg-rose-50 p-3 rounded-xl">{creatorError}</div>}
                </form>

                {/* Footer Buttons */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 border-t border-border/30 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCreatorOpen(false)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs sm:text-sm font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={creatorBusy}
                    onClick={handleCreateTask}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {creatorBusy && <Loader2 className="size-4 animate-spin" />}
                    Publish Campaign
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Field Adjustment Modal (Extend / Raise Slots) */}
      <AnimatePresence>
        {fieldModal && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setFieldModal(null)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-md w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">
                  {fieldModal.kind === 'extend' ? 'Extend Task Expiry Date' : fieldModal.kind === 'raise' ? 'Raise Total Task Slots' : 'Edit Target URL'}
                </h3>
                <button
                  onClick={() => setFieldModal(null)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className="text-xs text-muted-foreground">
                Target task: <strong className="text-foreground">{fieldModal.task.title}</strong>
              </p>

              <div>
                <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">
                  {fieldModal.kind === 'extend' ? 'New Expiry Timestamp' : fieldModal.kind === 'raise' ? 'Extra Slots to Add' : 'New Target URL'}
                </label>
                <input
                  type={fieldModal.kind === 'extend' ? 'datetime-local' : fieldModal.kind === 'raise' ? 'number' : 'url'}
                  placeholder={fieldModal.kind === 'raise' ? 'e.g. 50' : fieldModal.kind === 'url' ? 'https://...' : ''}
                  value={fieldValue}
                  onChange={(e) => setFieldValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                />
              </div>

              {fieldError && <div className="text-xs font-bold text-rose-500">{fieldError}</div>}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setFieldModal(null)}
                  className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void submitFieldModal()}
                  disabled={fieldBusy}
                  className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {fieldBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Submit Update
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* View Task Details Drawer */}
      <AnimatePresence>
        {selectedTaskUuid && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setSelectedTaskUuid(null)}
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-6">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                className="pointer-events-auto w-screen max-w-full sm:max-w-xl md:max-w-2xl bg-card shadow-2xl flex flex-col justify-between sm:rounded-l-3xl border-l border-border/40 overflow-hidden"
              >
                {/* Drawer Header */}
                <div className="px-5 sm:px-6 py-4 bg-muted/30 flex items-center justify-between border-b border-border/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0 border border-primary/20">
                      <Eye className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base sm:text-lg font-heading font-bold text-foreground truncate">Task Campaign Details</h2>
                        {detailTask && (
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${statusBadgeClasses(detailTask.status)}`}>
                            {detailTask.status}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground font-mono block truncate">
                        UUID: #{selectedTaskUuid}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedTaskUuid(null)}
                    className="p-2 text-muted-foreground hover:text-foreground rounded-xl hover:bg-muted transition-all border-none shrink-0 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6 space-y-6">
                  {detailLoading ? (
                    <div className="py-20 flex flex-col items-center justify-center gap-3">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <span className="text-sm text-muted-foreground font-medium">Fetching task details...</span>
                    </div>
                  ) : detailError ? (
                    <div className="p-4 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-2xl text-sm font-semibold">
                      {detailError}
                    </div>
                  ) : detailTask ? (
                    <>
                      {/* Title & Metadata Header */}
                      <div className="bg-card rounded-2xl p-5 border border-border/40 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-primary font-mono uppercase tracking-wider">
                            {detailTask.type}
                          </span>
                          {detailTask.category && (
                            <span className="bg-muted px-2.5 py-1 rounded-full text-xs font-semibold text-muted-foreground">
                              {detailTask.category.name}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg sm:text-xl font-heading font-bold text-foreground leading-snug">
                          {detailTask.title}
                        </h3>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/40 text-xs text-muted-foreground">
                          <div>
                            <span className="block text-[10px] uppercase font-semibold text-muted-foreground">Created</span>
                            <span className="font-mono text-foreground font-medium">{detailTask.created_at ? new Date(detailTask.created_at).toLocaleDateString() : '—'}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase font-semibold text-muted-foreground">Published</span>
                            <span className="font-mono text-foreground font-medium">{detailTask.published_at ? new Date(detailTask.published_at).toLocaleDateString() : 'Draft'}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase font-semibold text-muted-foreground">Expires</span>
                            <span className="font-mono text-foreground font-medium">{detailTask.expires_at ? new Date(detailTask.expires_at).toLocaleDateString() : 'No expiry'}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase font-semibold text-muted-foreground">Created By</span>
                            <span className="font-medium text-foreground truncate block">{detailTask.creator?.name ?? 'Admin'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Telemetry Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase block">Reward Per Task</span>
                          <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            {detailTask.reward.formatted}
                          </div>
                        </div>

                        <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase block">Total Budget</span>
                          <div className="text-lg font-bold font-mono text-foreground">
                            ₦{((detailTask.reward.kobo * detailTask.total_slots) / 100).toLocaleString()}
                          </div>
                        </div>

                        <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 space-y-1 col-span-2 sm:col-span-1">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase block">Max / Earner</span>
                          <div className="text-lg font-bold font-mono text-foreground">
                            {detailTask.max_per_worker} slot
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar & Slots */}
                      <div className="bg-card rounded-2xl p-5 border border-border/40 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                          <span className="text-foreground">Slot Completion Progress</span>
                          <span className="font-mono text-primary font-bold">
                            {detailTask.slots_taken} of {detailTask.total_slots} slots taken ({detailTask.total_slots > 0 ? Math.round((detailTask.slots_taken / detailTask.total_slots) * 100) : 0}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, detailTask.total_slots > 0 ? (detailTask.slots_taken / detailTask.total_slots) * 100 : 0)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{detailTask.slots_remaining} open slots remaining</span>
                          <span>Max {detailTask.max_per_worker} completion(s) per earner</span>
                        </div>
                      </div>

                      {/* Target Link */}
                      {detailTask.target_url && (
                        <div className="bg-muted/30 rounded-2xl p-4 border border-border/40 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase block">Target Destination URL</span>
                            <a
                              href={detailTask.target_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-mono text-primary hover:underline truncate block mt-0.5"
                            >
                              {detailTask.target_url}
                            </a>
                          </div>
                          <a
                            href={detailTask.target_url}
                            target="_blank"
                            rel="noreferrer"
                            className="bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold px-3 py-2 rounded-xl transition-colors shrink-0 flex items-center gap-1.5"
                          >
                            <ExternalLink className="size-3.5" /> Open Link
                          </a>
                        </div>
                      )}

                      {/* Instructions */}
                      <div className="bg-card rounded-2xl p-5 border border-border/40 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Instructions for Earners</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(detailTask.instructions);
                              setCopiedInstructions(true);
                              setTimeout(() => setCopiedInstructions(false), 2000);
                            }}
                            className="text-xs font-bold text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer bg-muted/50 px-2.5 py-1 rounded-lg"
                          >
                            {copiedInstructions ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
                            {copiedInstructions ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="text-sm text-foreground whitespace-pre-line leading-relaxed bg-muted/20 p-3.5 rounded-xl border border-border/30">
                          {detailTask.instructions}
                        </p>
                      </div>

                      {/* Administrative Action Controls */}
                      <div className="bg-card rounded-2xl p-5 border border-border/40 space-y-3 shadow-xs">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Campaign Controls</span>
                        <div className="flex flex-wrap gap-2">
                          {detailTask.status === 'DRAFT' || detailTask.status === 'SCHEDULED' ? (
                            <button
                              onClick={() => void handlePublishTask(detailTask)}
                              disabled={actionBusyUuid === detailTask.uuid}
                              className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl text-xs px-3.5 py-2 border border-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                            >
                              {actionBusyUuid === detailTask.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                              Publish Task
                            </button>
                          ) : detailTask.status === 'LIVE' ? (
                            <button
                              onClick={() => void handleTogglePause(detailTask)}
                              disabled={actionBusyUuid === detailTask.uuid}
                              className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold rounded-xl text-xs px-3.5 py-2 border border-amber-500/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                            >
                              {actionBusyUuid === detailTask.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Pause className="size-3.5" />}
                              Pause Campaign
                            </button>
                          ) : detailTask.status === 'PAUSED' ? (
                            <button
                              onClick={() => void handleTogglePause(detailTask)}
                              disabled={actionBusyUuid === detailTask.uuid}
                              className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold rounded-xl text-xs px-3.5 py-2 border border-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                            >
                              {actionBusyUuid === detailTask.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                              Resume Campaign
                            </button>
                          ) : null}

                          <button
                            onClick={() => openFieldModal(detailTask, 'extend')}
                            className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs px-3.5 py-2 transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            <CalendarClock className="size-3.5" /> Extend Expiry
                          </button>

                          <button
                            onClick={() => openFieldModal(detailTask, 'raise')}
                            className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl text-xs px-3.5 py-2 transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            <Users className="size-3.5" /> Raise Slots
                          </button>

                          {detailTask.status !== 'CANCELLED' && detailTask.status !== 'COMPLETED' && (
                            <button
                              onClick={() => void handleCancelTask(detailTask)}
                              disabled={actionBusyUuid === detailTask.uuid}
                              className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold rounded-xl text-xs px-3.5 py-2 border border-rose-500/20 transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                            >
                              <XCircle className="size-3.5" /> Cancel Task
                            </button>
                          )}

                          {detailTask.slots_taken === 0 && (
                            <button
                              onClick={() => setDeleteTarget(detailTask)}
                              className="bg-card hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground font-bold rounded-xl text-xs px-3.5 py-2 border border-border/50 hover:border-rose-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <Trash2 className="size-3.5" /> Delete Task
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {deleteTarget && (
        <ConfirmDeleteModal
          title="Delete Task"
          itemName={deleteTarget.title}
          onConfirm={() => taskApi.delete(deleteTarget.uuid)}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
