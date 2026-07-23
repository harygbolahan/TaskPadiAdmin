import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Trash2, 
  Sliders, 
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AuditLog } from '../types/admin';

interface WorkerGroupsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface WorkerGroup {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  multiplier: number;
  minTasksRequired: number;
  xpBonus: number;
  status: 'Active' | 'Inactive';
}

export default function WorkerGroups({
  onAddAuditLog
}: WorkerGroupsProps) {
  const [groups, setGroups] = useState<WorkerGroup[]>([
    { id: 'GRP-1', name: 'Starter Tier', description: 'Default worker pool for new registrants. Standard payout rates.', memberCount: 1250, multiplier: 1.0, minTasksRequired: 0, xpBonus: 0, status: 'Active' },
    { id: 'GRP-2', name: 'Elite Earners', description: 'Top active workers who completed over 50 verified tasks. Earns 1.2x reward multipliers.', memberCount: 340, multiplier: 1.2, minTasksRequired: 50, xpBonus: 100, status: 'Active' },
    { id: 'GRP-3', name: 'KYC Verified VIP', description: 'Workers with verified Level 2 identity documentation. Direct withdrawals access.', memberCount: 880, multiplier: 1.1, minTasksRequired: 0, xpBonus: 200, status: 'Active' },
    { id: 'GRP-4', name: 'Special Campaign Team', description: 'Selected workers assigned to premium high-budget sponsor tasks.', memberCount: 85, multiplier: 1.5, minTasksRequired: 100, xpBonus: 500, status: 'Active' }
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMultiplier, setNewMultiplier] = useState('1.0');
  const [newMinTasks, setNewMinTasks] = useState('0');
  const [newXpBonus, setNewXpBonus] = useState('0');
  const [creatorError, setCreatorError] = useState('');

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newName.trim()) { setCreatorError('Group name is required'); return; }
    if (!newDesc.trim()) { setCreatorError('Description is required'); return; }

    const mult = parseFloat(newMultiplier);
    const minTasks = parseInt(newMinTasks);
    const xp = parseInt(newXpBonus);

    if (isNaN(mult) || mult < 1.0) { setCreatorError('Multiplier must be at least 1.0'); return; }
    if (isNaN(minTasks) || minTasks < 0) { setCreatorError('Minimum tasks must be positive'); return; }
    if (isNaN(xp) || xp < 0) { setCreatorError('XP bonus must be positive'); return; }

    const newGroup: WorkerGroup = {
      id: `GRP-${Math.floor(100 + Math.random() * 900)}`,
      name: newName.trim(),
      description: newDesc.trim(),
      memberCount: 0,
      multiplier: mult,
      minTasksRequired: minTasks,
      xpBonus: xp,
      status: 'Active'
    };

    setGroups([...groups, newGroup]);
    setIsCreatorOpen(false);
    
    // reset fields
    setNewName('');
    setNewDesc('');
    setNewMultiplier('1.0');
    setNewMinTasks('0');
    setNewXpBonus('0');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Worker Group',
      details: `Created new worker cohort pool: "${newGroup.name}" with reward multiplier of ${newGroup.multiplier}x`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleDeleteGroup = (id: string) => {
    const target = groups.find(g => g.id === id);
    if (!target) return;

    if (target.name === 'Starter Tier') {
      alert('Cannot delete the default Starter Tier group.');
      return;
    }

    setGroups(groups.filter(g => g.id !== id));

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Delete Worker Group',
      details: `Deleted worker cohort pool: "${target.name}" (${target.id})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
  };

  const filteredGroups = groups.filter(g => 
    g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    g.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Cohorts & Groups</h1>
          <p className="text-sm text-muted-foreground">Classify earners into distinct groups, manage payout multipliers, and audit membership thresholds.</p>
        </div>
        <button
          onClick={() => setIsCreatorOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer border-none"
        >
          <Plus className="size-4" />
          Create Worker Cohort
        </button>
      </div>

      {/* Search Filter */}
      <div className="bg-card rounded-2xl p-6 shadow-md border-none">
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search groups by name or target description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
          />
        </div>
      </div>

      {/* Grid List */}
      <AnimatePresence mode="popLayout">
        <motion.div 
          layout
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {filteredGroups.map(g => (
            <motion.div 
              layout
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -15 }}
              whileHover={{ y: -4, scale: 1.01 }}
              transition={{ duration: 0.25 }}
              key={g.id} 
              className="bg-card rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between border-none"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-secondary text-primary border-none">
                      <Users className="size-4" />
                    </div>
                    <div>
                      <h3 className="font-heading font-bold text-base text-foreground">{g.name}</h3>
                      <span className="text-sm font-mono text-muted-foreground block mt-0.5">{g.id}</span>
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    g.status === 'Active' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-slate-100 text-slate-400'
                  }`}>
                    {g.status}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{g.description}</p>
              </div>

              {/* Sub-card statistics summary */}
              <div className="bg-muted/30 px-4 py-3 rounded-xl mt-4 flex items-center justify-between text-sm border-none">
                <div className="space-y-1">
                  <span className="text-muted-foreground block text-xs font-bold uppercase tracking-wider">Multiplier</span>
                  <span className="font-bold text-foreground font-mono bg-primary/10 text-primary border-none rounded px-1.5 py-0.5">{g.multiplier}x</span>
                </div>
                <div className="space-y-1 text-center">
                  <span className="text-muted-foreground block text-xs font-bold uppercase tracking-wider">Requirements</span>
                  <span className="font-semibold text-foreground">{g.minTasksRequired > 0 ? `+${g.minTasksRequired} Tasks` : 'Open Entry'}</span>
                </div>
                <div className="space-y-1 text-right">
                  <span className="text-muted-foreground block text-xs font-bold uppercase tracking-wider">Earners</span>
                  <span className="font-bold text-foreground font-mono">{g.memberCount.toLocaleString()}</span>
                </div>
              </div>

              <div className="mt-4 pt-1 flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                <button 
                  onClick={() => handleDeleteGroup(g.id)}
                  disabled={g.name === 'Starter Tier'}
                  className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 rounded-xl transition-all border-none cursor-pointer disabled:opacity-30 disabled:hover:bg-transparent"
                  title="Delete group cohort"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </AnimatePresence>

      {/* Creator Modal Overlay */}
      <AnimatePresence>
        {isCreatorOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" 
              onClick={() => setIsCreatorOpen(false)} 
            />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ duration: 0.25 }}
              className="bg-card rounded-3xl shadow-2xl w-full max-w-md p-6 relative z-10 mx-4 border-none"
            >
              <h3 className="text-lg font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
                <Sliders className="size-5 text-primary" />
                Create Group Cohort
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                Configure rewards multipliers and task metrics requirements to isolate high-performing worker cohorts.
              </p>

              <form onSubmit={handleCreateGroup} className="space-y-4 font-sans">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Cohort Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Verified Telegram Operators"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Description</label>
                  <textarea
                    placeholder="e.g. VIP cohort requiring phone and KYC identification check. Restricts payout allocations."
                    rows={2}
                    required
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Multiplier</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1.0"
                      placeholder="1.2"
                      required
                      value={newMultiplier}
                      onChange={(e) => setNewMultiplier(e.target.value)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">Min Tasks</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="50"
                      required
                      value={newMinTasks}
                      onChange={(e) => setNewMinTasks(e.target.value)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">XP Bonus</label>
                    <input
                      type="number"
                      min="0"
                      placeholder="100"
                      required
                      value={newXpBonus}
                      onChange={(e) => setNewXpBonus(e.target.value)}
                      className="w-full p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {creatorError && (
                  <div className="text-sm text-rose-500 font-semibold">{creatorError}</div>
                )}

                <div className="flex gap-2 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreatorOpen(false)}
                    className="bg-muted hover:bg-muted/80 text-foreground text-sm font-semibold px-4 py-2.5 rounded-xl transition-all border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2.5 rounded-xl shadow-md transition-all cursor-pointer border-none"
                  >
                    Create Cohort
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
