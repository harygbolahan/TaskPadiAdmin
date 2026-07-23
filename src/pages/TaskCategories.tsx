import React, { useState } from 'react';
import { 
  FolderPlus, 
  Search, 
  Trash2, 
  Edit2, 
  Layers, 
  Compass, 
  ExternalLink,
  Plus,
  X
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface TaskCategoriesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  platform: 'Instagram' | 'Twitter/X' | 'Facebook' | 'YouTube' | 'Telegram' | 'Website' | 'App Store' | 'Play Store';
  taskCount: number;
  totalSlotsCompleted: number;
  description: string;
}

export default function TaskCategories({
  onAddAuditLog
}: TaskCategoriesProps) {
  const [categories, setCategories] = useState<CategoryItem[]>([
    { id: 'CAT-1', name: 'Instagram Follow', slug: 'instagram-follow', platform: 'Instagram', taskCount: 8, totalSlotsCompleted: 14500, description: 'Requires workers to follow a target Instagram handle and provide their username check.' },
    { id: 'CAT-2', name: 'Twitter Retweet', slug: 'twitter-retweet', platform: 'Twitter/X', taskCount: 12, totalSlotsCompleted: 38200, description: 'Requires workers to repost / retweet a pinned post link, verified via automated API check.' },
    { id: 'CAT-3', name: 'Telegram Join', slug: 'telegram-join', platform: 'Telegram', taskCount: 5, totalSlotsCompleted: 9800, description: 'Requires workers to join a target Telegram channel, verified via Telegram bot checking API.' },
    { id: 'CAT-4', name: 'Website Traffic Click', slug: 'website-traffic-click', platform: 'Website', taskCount: 15, totalSlotsCompleted: 78000, description: 'Requires workers to visit a target website link, stay for 30s and paste verification code.' }
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPlatform, setNewPlatform] = useState<CategoryItem['platform']>('Instagram');
  const [newDesc, setNewDesc] = useState('');
  const [creatorError, setCreatorError] = useState('');

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newName.trim()) { setCreatorError('Category name is required'); return; }
    if (!newDesc.trim()) { setCreatorError('Description is required'); return; }

    const slug = newName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const newCat: CategoryItem = {
      id: `CAT-${Math.floor(100 + Math.random() * 900)}`,
      name: newName.trim(),
      slug,
      platform: newPlatform,
      taskCount: 0,
      totalSlotsCompleted: 0,
      description: newDesc.trim()
    };

    setCategories([...categories, newCat]);
    setIsCreatorOpen(false);
    
    // reset
    setNewName('');
    setNewDesc('');
    setNewPlatform('Instagram');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Task Category',
      details: `Created new micro-task routing category: "${newCat.name}" under platform ${newCat.platform}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleDeleteCategory = (id: string) => {
    const target = categories.find(c => c.id === id);
    if (!target) return;

    setCategories(categories.filter(c => c.id !== id));

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Delete Task Category',
      details: `Deleted micro-task routing category: "${target.name}" (${target.id})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
  };

  const filteredCategories = categories.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.platform.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Campaign Categories</h1>
          <p className="text-sm text-muted-foreground">Configure social platform actions categories, write instructions presets, and audit completed metrics counts.</p>
        </div>
        <button
          onClick={() => setIsCreatorOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <FolderPlus className="size-4" />
          Add Category
        </button>
      </div>

      {/* Filters */}
      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search categories by name, slug, or platform..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {/* Categories Table List */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Category ID</th>
                <th className="p-4">Name / Slug</th>
                <th className="p-4">Target Platform</th>
                <th className="p-4">Description Preset</th>
                <th className="p-4 text-center">Active Campaigns</th>
                <th className="p-4 text-right">Completed Tasks Volume</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                    No task categories found. Click "Add Category" to create one.
                  </td>
                </tr>
              ) : (
                filteredCategories.map(cat => (
                  <tr key={cat.id} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4 font-mono font-semibold text-muted-foreground">
                      {cat.id}
                    </td>
                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-foreground block">{cat.name}</span>
                        <span className="text-sm text-muted-foreground font-mono">{cat.slug}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="bg-secondary text-primary font-semibold px-2 py-0.5 rounded border-none text-xs">
                        {cat.platform}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground max-w-xs truncate" title={cat.description}>
                      {cat.description}
                    </td>
                    <td className="p-4 text-center font-bold font-mono text-foreground">
                      {cat.taskCount}
                    </td>
                    <td className="p-4 text-right font-semibold font-mono text-foreground">
                      {cat.totalSlotsCompleted.toLocaleString()} slots
                    </td>
                    <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded transition-all cursor-pointer"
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

      {/* Creator modal overlay */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreatorOpen(false)} />
          
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <FolderPlus className="size-5 text-primary" />
              Add Task Category
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Create a new category category to map advertiser requests and assign verification types.
            </p>

            <form onSubmit={handleCreateCategory} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Category Name</label>
                <input
                  type="text"
                  placeholder="e.g. YouTube Comment"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Target Social Platform</label>
                <select
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value as any)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="Instagram">Instagram</option>
                  <option value="Twitter/X">Twitter/X</option>
                  <option value="Facebook">Facebook</option>
                  <option value="YouTube">YouTube</option>
                  <option value="Telegram">Telegram</option>
                  <option value="Website">Website</option>
                  <option value="App Store">App Store</option>
                  <option value="Play Store">Play Store</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Instruction Template Description</label>
                <textarea
                  placeholder="Provide guide template instructions for workers to follow when doing tasks under this category."
                  rows={3}
                  required
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              {creatorError && (
                <div className="text-sm text-rose-500 font-semibold">{creatorError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatorOpen(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
