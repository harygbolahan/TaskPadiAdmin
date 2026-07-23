import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  ExternalLink, 
  Pause, 
  Play, 
  Archive, 
  Sparkles,
  X,
  Trash2
} from 'lucide-react';
import type { Task, Advertiser, AuditLog } from '../types/admin';

interface TaskManagementProps {
  tasks: Task[];
  advertisers: Advertiser[];
  onAddTask: (task: Task) => void;
  onUpdateTask: (task: Task) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

const PLATFORMS = [
  'Instagram', 
  'Twitter/X', 
  'Facebook', 
  'YouTube', 
  'Telegram', 
  'Website', 
  'App Store', 
  'Play Store'
] as const;

const CATEGORIES = [
  'Follow', 
  'Like', 
  'Comment', 
  'Share', 
  'Subscribe', 
  'Download', 
  'Visit', 
  'Vote'
] as const;

export default function TaskManagement({
  tasks,
  advertisers,
  onAddTask,
  onUpdateTask,
  onAddAuditLog
}: TaskManagementProps) {
  const [activeSubView, setActiveSubView] = useState<'List' | 'Matrix'>('List');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');

  // Creator drawer state
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [instructionsList, setInstructionsList] = useState<string[]>(['Click on the target link', 'Follow the account', 'Upload screenshot showing your profile handle']);
  const [newInstruction, setNewInstruction] = useState('');
  const [newPlatform, setNewPlatform] = useState<Task['platform']>('Instagram');
  const [newCategory, setNewCategory] = useState<Task['category']>('Follow');
  const [newReward, setNewReward] = useState('150');
  const [newSlots, setNewSlots] = useState('200');
  const [newTargetLink, setNewTargetLink] = useState('');
  const [newVerificationType, setNewVerificationType] = useState<Task['verificationType']>('Manual');
  const [newCountryTargeting, setNewCountryTargeting] = useState<Task['countryTargeting']>('Global');
  const [newMaxTime, setNewMaxTime] = useState('45');
  
  // Verification proofs settings
  const [proofScreenshot, setProofScreenshot] = useState(true);
  const [proofHandle, setProofHandle] = useState(true);
  const [proofUrl, setProofUrl] = useState(false);
  const [proofTextDetail, setProofTextDetail] = useState('');

  const [selectedSponsorId, setSelectedSponsorId] = useState(advertisers[0]?.id || '');
  const [creatorError, setCreatorError] = useState('');

  // Matrix calculator: platform x category active counts
  const getMatrixCount = (platform: string, category: string) => {
    return tasks.filter(
      t => t.platform === platform && t.category === category && t.status === 'Active'
    ).length;
  };

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = 
      task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.advertiserName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesPlatform = selectedPlatform === 'All' || task.platform === selectedPlatform;
    const matchesStatus = selectedStatus === 'All' || task.status === selectedStatus;

    return matchesSearch && matchesPlatform && matchesStatus;
  });

  // Action handlers
  const handleToggleStatus = (task: Task) => {
    let nextStatus: Task['status'] = 'Active';
    if (task.status === 'Active') nextStatus = 'Paused';
    if (task.status === 'Paused') nextStatus = 'Active';

    const updated = { ...task, status: nextStatus };
    onUpdateTask(updated);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: nextStatus === 'Paused' ? 'Pause Task' : 'Resume Task',
      details: `${nextStatus === 'Paused' ? 'Paused' : 'Resumed'} campaign task: "${task.title}" (ID: ${task.id})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleArchiveTask = (task: Task) => {
    const updated = { ...task, status: 'Archived' as const };
    onUpdateTask(updated);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Archive Task',
      details: `Archived marketplace task: "${task.title}" (ID: ${task.id})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  // Instruction list actions
  const addInstruction = () => {
    if (!newInstruction.trim()) return;
    setInstructionsList([...instructionsList, newInstruction.trim()]);
    setNewInstruction('');
  };

  const removeInstruction = (index: number) => {
    setInstructionsList(instructionsList.filter((_, idx) => idx !== index));
  };

  const handleCreateTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newTitle.trim()) { setCreatorError('Task Title is required'); return; }
    if (!newDesc.trim()) { setCreatorError('Task Description is required'); return; }
    if (instructionsList.length === 0) { setCreatorError('Provide at least one step instruction'); return; }
    if (!newTargetLink.trim()) { setCreatorError('Campaign target link is required'); return; }

    const rewardNum = parseFloat(newReward);
    const slotsNum = parseInt(newSlots);
    const maxTimeNum = parseInt(newMaxTime);

    if (isNaN(rewardNum) || rewardNum <= 0) { setCreatorError('Invalid reward amount per slot'); return; }
    if (isNaN(slotsNum) || slotsNum <= 0) { setCreatorError('Invalid total slots budget'); return; }
    if (isNaN(maxTimeNum) || maxTimeNum <= 0) { setCreatorError('Invalid execution time limit'); return; }

    const sponsor = advertisers.find(a => a.id === selectedSponsorId);
    if (!sponsor) { setCreatorError('Please select a valid advertiser sponsor'); return; }

    const newTask: Task = {
      id: `TSK-${Math.floor(100000 + Math.random() * 900000)}`,
      title: newTitle,
      description: newDesc,
      instructions: instructionsList,
      platform: newPlatform,
      category: newCategory,
      reward: rewardNum,
      slotsAssigned: 0,
      slotsCompleted: 0,
      slotsTotal: slotsNum,
      verificationType: newVerificationType,
      status: 'Active',
      targetLink: newTargetLink,
      countryTargeting: newCountryTargeting,
      maxExecutionTime: maxTimeNum,
      requiredProofs: {
        screenshot: proofScreenshot,
        profileHandle: proofHandle,
        exactUrl: proofUrl,
        textDetail: proofTextDetail || undefined
      },
      advertiserId: sponsor.id,
      advertiserName: sponsor.name
    };

    onAddTask(newTask);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Custom Task',
      details: `Created new custom task: "${newTask.title}" for sponsor ${sponsor.name}. Payout: ₦${newTask.reward}. Slots: ${newTask.slotsTotal}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    // Reset fields & close
    setNewTitle('');
    setNewDesc('');
    setInstructionsList(['Click on the target link', 'Follow the account', 'Upload screenshot showing your profile handle']);
    setNewTargetLink('');
    setNewReward('150');
    setNewSlots('200');
    setProofScreenshot(true);
    setProofHandle(true);
    setProofUrl(false);
    setProofTextDetail('');
    setIsCreatorOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Task Matrix & Marketplace</h1>
          <p className="text-sm text-muted-foreground">Monitor categories routing counts, audit live slot budgets, and configure proof requirements.</p>
        </div>
        <div className="flex items-center gap-3 self-stretch md:self-auto">
          {/* Sub Navigation */}
          <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm">
            <button
              onClick={() => setActiveSubView('List')}
              className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all ${
                activeSubView === 'List' 
                  ? 'bg-primary text-primary-foreground shadow-sm' 
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              Task Listing
            </button>
            <button
              onClick={() => setActiveSubView('Matrix')}
              className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-all ${
                activeSubView === 'Matrix' 
                  ? 'bg-primary text-primary-foreground shadow-sm' 
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              Routing Matrix
            </button>
          </div>

          <button
            onClick={() => setIsCreatorOpen(true)}
            className="bg-primary hover:bg-primary/80 text-primary-foreground font-semibold rounded-xl px-4 py-2 text-sm flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="size-4" />
            Create Task
          </button>
        </div>
      </div>

      {activeSubView === 'List' ? (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-card rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search tasks by campaign title, advertiser sponsor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all"
              />
            </div>

            {/* Platform Selection */}
            <select
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Platforms</option>
              {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>

            {/* Status Selection */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Paused">Paused</option>
              <option value="Completed">Completed</option>
              <option value="Draft">Draft</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          {/* Directory Listings Table */}
          <div className="bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Campaign Info</th>
                    <th className="p-4 text-center">Platform/Category</th>
                    <th className="p-4 text-right">Payout Reward</th>
                    <th className="p-4 text-center">Fulfillment Slots</th>
                    <th className="p-4 text-center">Verification Mode</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-sm text-muted-foreground">
                        No campaign listings found matching filters.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map(task => (
                      <tr key={task.id} className="hover:bg-muted/20 transition-all">
                        <td className="p-4">
                          <div className="max-w-xs md:max-w-sm">
                            <span className="font-semibold text-sm text-foreground block truncate" title={task.title}>
                              {task.title}
                            </span>
                            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-0.5">
                              <span className="font-mono text-xs">{task.id}</span>
                              <span>•</span>
                              <span className="truncate">{task.advertiserName}</span>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className="inline-flex flex-col items-center">
                            <span className="bg-secondary text-secondary-foreground text-xs font-semibold px-2 py-0.5 rounded border border-secondary">
                              {task.platform}
                            </span>
                            <span className="text-xs text-muted-foreground font-medium mt-1 uppercase tracking-wide">
                              {task.category}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <span className="font-bold text-sm font-mono text-foreground">
                            ₦{task.reward}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="max-w-[120px] mx-auto space-y-1">
                            <div className="flex justify-between text-sm text-muted-foreground">
                              <span>{task.slotsCompleted}/{task.slotsTotal} filled</span>
                              <span>{Math.round((task.slotsCompleted / task.slotsTotal) * 100)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                              <div 
                                className="bg-primary h-full transition-all duration-500" 
                                style={{ width: `${(task.slotsCompleted / task.slotsTotal) * 100}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded border ${
                            task.verificationType === 'Automated' 
                              ? 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400' 
                              : 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400'
                          }`}>
                            {task.verificationType === 'Automated' ? 'Automated API' : 'Manual Upload'}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                            task.status === 'Active' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                              : task.status === 'Paused' 
                              ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' 
                              : 'bg-slate-100 text-slate-700 border-none dark:bg-slate-800 dark:text-slate-400'
                          }`}>
                            <span className={`size-1.5 rounded-full ${task.status === 'Active' ? 'bg-emerald-500' : task.status === 'Paused' ? 'bg-amber-500' : 'bg-slate-400'}`} />
                            {task.status}
                          </span>
                        </td>
                        <td className="p-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1.5 justify-center">
                            {task.status !== 'Completed' && task.status !== 'Archived' && (
                              <button
                                onClick={() => handleToggleStatus(task)}
                                title={task.status === 'Active' ? 'Pause Campaign' : 'Resume Campaign'}
                                className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-all"
                              >
                                {task.status === 'Active' ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                              </button>
                            )}
                            {task.status !== 'Archived' && (
                              <button
                                onClick={() => handleArchiveTask(task)}
                                title="Archive Campaign"
                                className="p-1.5 hover:bg-rose-50 hover:text-rose-600 rounded transition-all dark:hover:bg-rose-950/20"
                              >
                                <Archive className="size-3.5" />
                              </button>
                            )}
                            <a 
                              href={task.targetLink} 
                              target="_blank" 
                              rel="noreferrer" 
                              title="Open Target Link" 
                              className="p-1.5 hover:bg-muted text-primary rounded transition-all"
                            >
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
        </div>
      ) : (
        /* Categories vs Platforms matrix view */
        <div className="space-y-4">
          <div className="bg-card rounded-2xl p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Operational Category Matrix</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Visual distribution grid showing active tasks routed under each Platform and Category intersection.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-none rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Platform</th>
                    {CATEGORIES.map(cat => <th key={cat} className="p-4 text-center">{cat}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-sm">
                  {PLATFORMS.map(plat => (
                    <tr key={plat} className="hover:bg-muted/10 transition-all">
                      <td className="p-4 font-sans font-bold text-sm bg-muted/10 text-foreground border-r border-border/50 shrink-0">
                        {plat}
                      </td>
                      {CATEGORIES.map(cat => {
                        const count = getMatrixCount(plat, cat);
                        return (
                          <td key={cat} className="p-4 text-center">
                            {count > 0 ? (
                              <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 border border-primary/20 text-primary font-bold">
                                {count}
                              </span>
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
          </div>
        </div>
      )}

      {/* Task Creator Form (Sliding Drawer Overlay) */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setIsCreatorOpen(false)} />
            
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-lg transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl">
                
                {/* Header */}
                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-5 text-primary" />
                    <h2 className="text-base font-heading font-semibold text-foreground">Create Custom Marketplace Task</h2>
                  </div>
                  <button onClick={() => setIsCreatorOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-all">
                    <X className="size-5" />
                  </button>
                </div>

                {/* Form Contents */}
                <form onSubmit={handleCreateTaskSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                  {creatorError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold rounded-xl p-3">
                      {creatorError}
                    </div>
                  )}

                  {/* Sponsor selector */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Funding Advertiser Sponsor</label>
                    <select
                      value={selectedSponsorId}
                      onChange={(e) => setSelectedSponsorId(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    >
                      {advertisers.map(adv => (
                        <option key={adv.id} value={adv.id}>
                          {adv.name} (Budget: ₦{adv.balance.toLocaleString()})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Title & Desc */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Task Listing Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Subscribe to TaskFarm YouTube Channel"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Task Marketplace Description</label>
                    <textarea
                      placeholder="Give details about why workers should complete this campaign."
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      rows={2}
                      className="w-full border-none p-3 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </div>

                  {/* Platforms matrix & Categories */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Target Platform</label>
                      <select
                        value={newPlatform}
                        onChange={(e) => setNewPlatform(e.target.value as Task['platform'])}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Category Action</label>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as Task['category'])}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* Target Link */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground uppercase">Campaign Target URL</label>
                    <input
                      type="url"
                      placeholder="e.g. https://youtube.com/c/taskfarm"
                      value={newTargetLink}
                      onChange={(e) => setNewTargetLink(e.target.value)}
                      className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                    />
                  </div>

                  {/* Payout & Slots */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Reward/Slot (₦)</label>
                      <input
                        type="number"
                        value={newReward}
                        onChange={(e) => setNewReward(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Slot Budget</label>
                      <input
                        type="number"
                        value={newSlots}
                        onChange={(e) => setNewSlots(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Time Limit (Mins)</label>
                      <input
                        type="number"
                        value={newMaxTime}
                        onChange={(e) => setNewMaxTime(e.target.value)}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                      />
                    </div>
                  </div>

                  {/* Verification & Targeting */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Verification Mode</label>
                      <select
                        value={newVerificationType}
                        onChange={(e) => setNewVerificationType(e.target.value as Task['verificationType'])}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        <option value="Manual">Manual Screenshot Review</option>
                        <option value="Automated">Automated Bot Checking</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Target Location</label>
                      <select
                        value={newCountryTargeting}
                        onChange={(e) => setNewCountryTargeting(e.target.value as Task['countryTargeting'])}
                        className="w-full border-none px-3 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      >
                        <option value="Global">Global Marketplace</option>
                        <option value="Nigeria">Nigeria 🇳🇬</option>
                        <option value="India">India 🇮🇳</option>
                        <option value="United States">United States 🇺🇸</option>
                        <option value="United Kingdom">United Kingdom 🇬🇧</option>
                      </select>
                    </div>
                  </div>

                  {/* Step-by-Step Instructions Config */}
                  <div className="rounded-2xl p-6 bg-muted/5 space-y-3">
                    <label className="text-xs font-semibold text-muted-foreground uppercase block">Config step instructions</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add instructional step (e.g. Subscribe and turn on notifications)"
                        value={newInstruction}
                        onChange={(e) => setNewInstruction(e.target.value)}
                        className="flex-1 border-none px-2.5 py-1.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      />
                      <button
                        type="button"
                        onClick={addInstruction}
                        className="bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-secondary px-3 rounded text-sm font-semibold"
                      >
                        Add
                      </button>
                    </div>
                    <ol className="divide-y divide-border border-none rounded-xl bg-card text-sm overflow-hidden">
                      {instructionsList.map((inst, idx) => (
                        <li key={idx} className="p-2.5 flex justify-between items-center hover:bg-muted/10 font-sans text-foreground">
                          <span className="flex-1 truncate">
                            <span className="font-semibold mr-1 font-mono text-muted-foreground">{idx+1}.</span> {inst}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeInstruction(idx)}
                            className="p-1 hover:bg-rose-50 text-muted-foreground hover:text-rose-500 rounded"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Verification Proof Options */}
                  <div className="rounded-2xl p-6 bg-muted/5 space-y-3 text-sm">
                    <label className="text-xs font-semibold text-muted-foreground uppercase block">Earn Proof requirements</label>
                    
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="checkbox"
                          checked={proofScreenshot}
                          onChange={(e) => setProofScreenshot(e.target.checked)}
                          className="rounded border-none bg-muted text-primary focus:ring-primary size-4"
                        />
                        <span>Require Screenshot proof upload</span>
                      </label>
                      
                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="checkbox"
                          checked={proofHandle}
                          onChange={(e) => setProofHandle(e.target.checked)}
                          className="rounded border-none bg-muted text-primary focus:ring-primary size-4"
                        />
                        <span>Require Social Media Profile Handle (@username)</span>
                      </label>
                      
                      <label className="flex items-center gap-2 cursor-pointer text-foreground">
                        <input
                          type="checkbox"
                          checked={proofUrl}
                          onChange={(e) => setProofUrl(e.target.checked)}
                          className="rounded border-none bg-muted text-primary focus:ring-primary size-4"
                        />
                        <span>Require Exact Verification Link / URL</span>
                      </label>
                    </div>

                    <div className="space-y-1 pt-1">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">Optional Instructions detail</label>
                      <input
                        type="text"
                        placeholder="e.g. Please comment something related to Tasker only"
                        value={proofTextDetail}
                        onChange={(e) => setProofTextDetail(e.target.value)}
                        className="w-full border-none px-2.5 py-1.5 rounded text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                      />
                    </div>
                  </div>
                </form>

                {/* Footer Submit */}
                <div className="px-6 py-5 bg-muted/20 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsCreatorOpen(false)}
                    className="flex-1 bg-card hover:bg-muted border-none text-foreground text-center py-2 text-sm font-semibold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateTaskSubmit}
                    className="flex-1 bg-primary hover:bg-primary/80 text-primary-foreground text-center py-2 text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    Publish Campaign Task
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
