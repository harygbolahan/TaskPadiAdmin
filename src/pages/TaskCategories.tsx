import { useEffect, useState, useMemo } from 'react';
import {
  FolderPlus,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Trash2,
  Loader2,
  X,
  LayoutGrid,
  List,
  FolderOpen,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Music,
  Users,
  Send,
  Heart,
  Download,
  Globe,
  ClipboardList,
  Share2,
  Star,
  MessageSquare,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskCategoryApi, type TaskCategory } from '../lib/api/taskCategory';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';

interface TaskCategoriesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function isEmoji(str: string): boolean {
  if (!str) return false;
  return /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u.test(str) || (str.length <= 2 && !/[a-zA-Z0-9]/.test(str));
}

function InstagramIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function YoutubeIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <polygon points="10 15 15 12 10 9 10 15" fill="currentColor" />
    </svg>
  );
}

/** Renders clean Lucide icons or emoji for category icon strings without text overflowing */
export function CategoryIcon({ icon, slug, className = "size-5" }: { icon?: string | null; slug?: string; className?: string }) {
  const raw = (icon || slug || '').toLowerCase().trim();

  // If it's an emoji string, render emoji
  if (icon && isEmoji(icon)) {
    return <span className="text-base sm:text-lg select-none leading-none">{icon}</span>;
  }

  // Known icon name mappings
  if (raw.includes('instagram') || raw.includes('ig')) {
    return <InstagramIcon className={`${className} text-pink-600 dark:text-pink-400`} />;
  }
  if (raw.includes('tiktok') || raw.includes('music')) {
    return <Music className={`${className} text-sky-500`} />;
  }
  if (raw.includes('youtube') || raw.includes('yt') || raw.includes('video')) {
    return <YoutubeIcon className={`${className} text-rose-600 dark:text-rose-400`} />;
  }
  if (raw.includes('telegram') || raw.includes('send')) {
    return <Send className={`${className} text-blue-500`} />;
  }
  if (raw.includes('engagement') || raw.includes('heart') || raw.includes('like')) {
    return <Heart className={`${className} text-rose-500`} />;
  }
  if (raw.includes('social') || raw.includes('users') || raw.includes('follow')) {
    return <Users className={`${className} text-emerald-600 dark:text-emerald-400`} />;
  }
  if (raw.includes('app') || raw.includes('download') || raw.includes('install')) {
    return <Download className={`${className} text-amber-500`} />;
  }
  if (raw.includes('website') || raw.includes('globe') || raw.includes('web') || raw.includes('visit')) {
    return <Globe className={`${className} text-indigo-500`} />;
  }
  if (raw.includes('survey') || raw.includes('poll') || raw.includes('clipboard')) {
    return <ClipboardList className={`${className} text-purple-500`} />;
  }
  if (raw.includes('share') || raw.includes('twitter') || raw.includes('x')) {
    return <Share2 className={`${className} text-blue-400`} />;
  }
  if (raw.includes('review') || raw.includes('star')) {
    return <Star className={`${className} text-amber-400`} />;
  }
  if (raw.includes('comment') || raw.includes('message')) {
    return <MessageSquare className={`${className} text-teal-500`} />;
  }
  if (raw.includes('wallet') || raw.includes('pay')) {
    return <Wallet className={`${className} text-emerald-500`} />;
  }

  // Fallback to FolderOpen — NEVER render raw long string text inside small icon circle
  return <FolderOpen className={`${className} text-primary`} />;
}

/** Small inline UUID chip with a click-to-copy button — used so an external
 * partner (CampaignHQ) can be handed a category's UUID for mapping. */
function CopyableUuid({ uuid, className = '' }: { uuid: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    void navigator.clipboard.writeText(uuid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-mono text-muted-foreground/80 ${className}`}>
      {uuid}
      <button
        onClick={handleCopy}
        title="Copy UUID"
        className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer border-none bg-transparent shrink-0"
      >
        {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
      </button>
    </span>
  );
}

export default function TaskCategories({ onAddAuditLog }: TaskCategoriesProps) {
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [formIcon, setFormIcon] = useState('');
  const [formSortOrder, setFormSortOrder] = useState('');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);

  const [actionBusyUuid, setActionBusyUuid] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<TaskCategory | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await taskCategoryApi.list();
        if (!cancelled) setCategories(data);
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

  function openCreate() {
    setModalMode('create');
    setEditingUuid(null);
    setFormName('');
    setFormSlug('');
    setSlugTouched(false);
    setFormIcon('');
    setFormSortOrder('');
    setFormError('');
  }

  function openEdit(cat: TaskCategory) {
    setModalMode('edit');
    setEditingUuid(cat.uuid);
    setFormName(cat.name);
    setFormSlug(cat.slug);
    setSlugTouched(true);
    setFormIcon(cat.icon ?? '');
    setFormSortOrder(String(cat.sort_order));
    setFormError('');
  }

  function closeModal() {
    setModalMode(null);
    setEditingUuid(null);
  }

  function handleNameChange(value: string) {
    setFormName(value);
    if (!slugTouched) setFormSlug(slugify(value));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) return setFormError('Category name is required.');
    if (!formSlug.trim()) return setFormError('Slug is required.');

    setFormBusy(true);
    try {
      if (modalMode === 'create') {
        const created = await taskCategoryApi.create({
          name: formName.trim(),
          slug: formSlug.trim(),
          icon: formIcon.trim() || undefined,
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
        });
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: 'Create Task Category',
          details: `Created category "${created.name}" (${created.uuid}).`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
        setActionMessage(`Category "${created.name}" created.`);
      } else if (modalMode === 'edit' && editingUuid) {
        const updated = await taskCategoryApi.update(editingUuid, {
          name: formName.trim(),
          slug: formSlug.trim(),
          icon: formIcon.trim() || undefined,
          sort_order: formSortOrder ? parseInt(formSortOrder, 10) : undefined,
        });
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: 'Update Task Category',
          details: `Updated category "${updated.name}" (${updated.uuid}).`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success',
        });
        setActionMessage(`Category "${updated.name}" updated.`);
      }
      closeModal();
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setFormBusy(false);
      setTimeout(() => setActionMessage(''), 3500);
    }
  }

  async function handleToggleActive(cat: TaskCategory) {
    setActionBusyUuid(cat.uuid);
    try {
      if (cat.is_active) {
        await taskCategoryApi.disable(cat.uuid);
        setActionMessage(`Category "${cat.name}" disabled.`);
      } else {
        await taskCategoryApi.enable(cat.uuid);
        setActionMessage(`Category "${cat.name}" enabled.`);
      }
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: cat.is_active ? 'Disable Task Category' : 'Enable Task Category',
        details: `${cat.is_active ? 'Disabled' : 'Enabled'} category "${cat.name}" (${cat.uuid}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setActionMessage(errorMessage(err));
    } finally {
      setActionBusyUuid(null);
      setTimeout(() => setActionMessage(''), 3500);
    }
  }

  function handleDeleted() {
    if (deleteTarget) {
      setActionMessage(`Category "${deleteTarget.name}" deleted.`);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Delete Task Category',
        details: `Deleted category "${deleteTarget.name}" (${deleteTarget.uuid}).`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    }
    setDeleteTarget(null);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setActionMessage(''), 3500);
  }

  const filteredCategories = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return categories.filter(
      (cat) => cat.name.toLowerCase().includes(term) || cat.slug.toLowerCase().includes(term)
    );
  }, [categories, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = categories.length;
    const active = categories.filter((c) => c.is_active).length;
    const disabled = categories.filter((c) => !c.is_active).length;
    return { total, active, disabled };
  }, [categories]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Task Categories</h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.total} Total
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Organize task campaigns into logical categories, assign icons, and control category visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={openCreate}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <FolderPlus className="size-4" />
            Create Category
          </button>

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
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Categories</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              {metrics.active}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <XCircle className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Disabled</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.disabled}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md col-span-2 lg:col-span-1">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <FolderOpen className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Categories</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">{metrics.total}</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search category by name or slug..."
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
        </div>

        {actionMessage && (
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-xs font-semibold">
            {actionMessage}
          </div>
        )}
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
          <span className="text-sm font-medium text-muted-foreground">Loading task categories...</span>
        </div>
      ) : viewMode === 'cards' ? (
        /* Cards View */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredCategories.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-card rounded-2xl border border-border/40 shadow-sm space-y-3">
                <FolderOpen className="size-10 text-muted-foreground/40 mx-auto" />
                <div className="text-base font-semibold text-foreground">No categories found</div>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Try adjusting your search filter or add a new category.
                </p>
              </div>
            ) : (
              filteredCategories.map((cat) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.2 }}
                  key={cat.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden border border-border/40 flex flex-col justify-between p-5 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="size-11 rounded-2xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0 border border-primary/20">
                          <CategoryIcon icon={cat.icon} slug={cat.slug} className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading font-bold text-base text-foreground leading-snug">{cat.name}</h3>
                          <span className="text-xs text-muted-foreground font-mono block">slug: {cat.slug}</span>
                          <CopyableUuid uuid={cat.uuid} className="mt-1" />
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          cat.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50'
                        }`}
                      >
                        {cat.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </div>

                    <div className="bg-muted/20 p-2.5 rounded-xl text-xs flex justify-between font-mono">
                      <span className="text-muted-foreground">Sort Order</span>
                      <span className="font-bold text-foreground">#{cat.sort_order}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/30 flex items-center justify-between gap-2">
                    <button
                      onClick={() => openEdit(cat)}
                      className="bg-card hover:bg-muted text-foreground font-bold rounded-xl text-xs px-3 py-1.5 border border-border/50 transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Edit2 className="size-3.5" />
                      Edit
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => void handleToggleActive(cat)}
                        disabled={actionBusyUuid === cat.uuid}
                        className={`font-bold rounded-xl text-xs px-3 py-1.5 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40 border ${
                          cat.is_active
                            ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/20'
                            : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        }`}
                      >
                        {actionBusyUuid === cat.uuid ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : cat.is_active ? (
                          <Ban className="size-3.5" />
                        ) : (
                          <RotateCcw className="size-3.5" />
                        )}
                        {cat.is_active ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        onClick={() => setDeleteTarget(cat)}
                        className="bg-card hover:bg-rose-500/10 hover:text-rose-500 text-muted-foreground font-bold rounded-xl text-xs px-2.5 py-1.5 border border-border/50 hover:border-rose-500/20 transition-all cursor-pointer"
                        title="Delete category"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Table View */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Category Name</th>
                  <th className="p-4">Slug</th>
                  <th className="p-4 text-center">Sort Order</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredCategories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-muted-foreground">
                      No categories found matching search filter.
                    </td>
                  </tr>
                ) : (
                  filteredCategories.map((cat) => (
                    <tr key={cat.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 border border-primary/20">
                            <CategoryIcon icon={cat.icon} slug={cat.slug} className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-foreground block">{cat.name}</span>
                            <CopyableUuid uuid={cat.uuid} />
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-mono text-muted-foreground">{cat.slug}</td>
                      <td className="p-4 text-center font-mono font-bold text-foreground">#{cat.sort_order}</td>
                      <td className="p-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            cat.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                          }`}
                        >
                          {cat.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEdit(cat)}
                            className="bg-card hover:bg-muted text-foreground font-bold rounded-lg text-xs px-2.5 py-1 border border-border/50 transition-all cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => void handleToggleActive(cat)}
                            className="bg-muted hover:bg-muted/80 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                          >
                            {cat.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            onClick={() => setDeleteTarget(cat)}
                            className="bg-muted hover:bg-rose-500/10 hover:text-rose-500 text-foreground font-bold rounded-lg text-xs px-2.5 py-1 transition-all cursor-pointer"
                            title="Delete category"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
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

      {/* Modal Form */}
      <AnimatePresence>
        {modalMode && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={closeModal}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-md w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">
                  {modalMode === 'create' ? 'Create Task Category' : 'Edit Task Category'}
                </h3>
                <button onClick={closeModal} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Category Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Social Engagement"
                    value={formName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">URL Slug</label>
                  <input
                    type="text"
                    placeholder="e.g. social-engagement"
                    value={formSlug}
                    onChange={(e) => {
                      setFormSlug(e.target.value);
                      setSlugTouched(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase block">Icon / Emoji</label>
                    <span className="text-[10px] text-muted-foreground">Type name or pick preset</span>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g. instagram, youtube, telegram, 📱"
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                  {/* Preset Quick-Select Icons */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    {['instagram', 'tiktok', 'telegram', 'youtube', 'heart', 'download', 'globe', 'clipboard', 'users'].map((iconPreset) => (
                      <button
                        key={iconPreset}
                        type="button"
                        onClick={() => setFormIcon(iconPreset)}
                        className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                          formIcon.toLowerCase().trim() === iconPreset
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-muted/40 hover:bg-muted border-border/40 text-muted-foreground hover:text-foreground'
                        }`}
                        title={`Select ${iconPreset}`}
                      >
                        <CategoryIcon icon={iconPreset} className="size-4" />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Sort Order</label>
                  <input
                    type="number"
                    placeholder="0"
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                {formError && <div className="text-xs font-bold text-rose-500">{formError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formBusy}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {formBusy && <Loader2 className="size-3.5 animate-spin" />}
                    Save Category
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {deleteTarget && (
        <ConfirmDeleteModal
          title="Delete Task Category"
          itemName={deleteTarget.name}
          onConfirm={() => taskCategoryApi.delete(deleteTarget.uuid)}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
