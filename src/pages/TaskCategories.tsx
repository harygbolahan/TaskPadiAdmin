import { useEffect, useState } from 'react';
import {
  FolderPlus,
  Search,
  Edit2,
  Ban,
  RotateCcw,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { ApiError } from '../lib/apiClient';
import { taskCategoryApi, type TaskCategory } from '../lib/api/taskCategory';

interface TaskCategoriesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export default function TaskCategories({ onAddAuditLog }: TaskCategoriesProps) {
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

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

  const [refreshKey, setRefreshKey] = useState(0);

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
    return () => { cancelled = true; };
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

    if (!formName.trim()) { setFormError('Category name is required'); return; }
    if (!formSlug.trim()) { setFormError('Slug is required'); return; }

    setFormBusy(true);
    try {
      const payload = {
        name: formName.trim(),
        slug: formSlug.trim(),
        icon: formIcon.trim() || null,
        sort_order: formSortOrder.trim() ? Number(formSortOrder) : undefined,
      };

      if (modalMode === 'create') {
        await taskCategoryApi.create(payload);
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: 'Create Task Category',
          details: `Created task category: "${payload.name}" (${payload.slug})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
      } else if (editingUuid) {
        await taskCategoryApi.update(editingUuid, payload);
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: 'Update Task Category',
          details: `Updated task category: "${payload.name}" (${payload.slug})`,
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

  async function handleDeactivate(cat: TaskCategory) {
    setActionBusyUuid(cat.uuid);
    try {
      await taskCategoryApi.deactivate(cat.uuid);
      setCategories(prev => prev.map(c => c.uuid === cat.uuid ? { ...c, is_active: false } : c));
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Deactivate Task Category',
        details: `Deactivated task category: "${cat.name}" (${cat.slug})`,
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

  async function handleReactivate(cat: TaskCategory) {
    setActionBusyUuid(cat.uuid);
    try {
      await taskCategoryApi.update(cat.uuid, { is_active: true });
      setCategories(prev => prev.map(c => c.uuid === cat.uuid ? { ...c, is_active: true } : c));
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Reactivate Task Category',
        details: `Reactivated task category: "${cat.name}" (${cat.slug})`,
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

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.slug.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Task Categories</h1>
          <p className="text-sm text-muted-foreground">Manage the task routing taxonomy — name, slug, icon, and sort order.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border-none"
        >
          <FolderPlus className="size-4" />
          Add Category
        </button>
      </div>

      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search categories by name or slug..."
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
                <th className="p-4">Name / Slug</th>
                <th className="p-4">Icon</th>
                <th className="p-4 text-center">Sort Order</th>
                <th className="p-4 text-center">Tasks</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="size-5 animate-spin text-primary inline" /></td></tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-sm text-muted-foreground">
                    No task categories found. Click "Add Category" to create one.
                  </td>
                </tr>
              ) : (
                filteredCategories.map(cat => (
                  <tr key={cat.uuid} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-foreground block">{cat.name}</span>
                        <span className="text-sm text-muted-foreground font-mono">{cat.slug}</span>
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground">{cat.icon ?? '—'}</td>
                    <td className="p-4 text-center font-mono text-foreground">{cat.sort_order}</td>
                    <td className="p-4 text-center font-bold font-mono text-foreground">{cat.task_count}</td>
                    <td className="p-4 text-center">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cat.is_active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' : 'bg-muted text-muted-foreground'}`}>
                        {cat.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => openEdit(cat)}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                          title="Edit"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                        {cat.is_active ? (
                          <button
                            onClick={() => void handleDeactivate(cat)}
                            disabled={actionBusyUuid === cat.uuid}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Deactivate"
                          >
                            {actionBusyUuid === cat.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                          </button>
                        ) : (
                          <button
                            onClick={() => void handleReactivate(cat)}
                            disabled={actionBusyUuid === cat.uuid}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                            title="Reactivate"
                          >
                            {actionBusyUuid === cat.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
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
              <FolderPlus className="size-5 text-primary" />
              {modalMode === 'create' ? 'Add Task Category' : 'Edit Task Category'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {modalMode === 'create' ? 'Create a new task routing category.' : 'Update this category\'s details.'}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Name</label>
                <input
                  type="text"
                  placeholder="e.g. Social Follows"
                  required
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Slug</label>
                <input
                  type="text"
                  placeholder="social-follows"
                  required
                  value={formSlug}
                  onChange={(e) => { setFormSlug(e.target.value); setSlugTouched(true); }}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Icon (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. users"
                    value={formIcon}
                    onChange={(e) => setFormIcon(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Sort Order</label>
                  <input
                    type="number"
                    placeholder="10"
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(e.target.value)}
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
                  {modalMode === 'create' ? 'Create Category' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
