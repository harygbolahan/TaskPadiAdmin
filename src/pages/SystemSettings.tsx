import React, { useState } from 'react';
import { 
  Palette, 
  Server, 
  Cpu, 
  Terminal, 
  Search, 
  RotateCcw,
  Sliders,
  Lock
} from 'lucide-react';
import type { AuditLog, SystemJob, ApiLog } from '../types/admin';

interface SystemSettingsProps {
  auditLogs: AuditLog[];
  systemJobs: SystemJob[];
  apiLogs: ApiLog[];
  onRetryJob: (jobId: string) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

const PRESETS = {
  Default: {
    '--primary': '#10b981',
    '--secondary': '#ecfdf5',
    '--accent': '#d1fae5',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#065f46',
    '--accent-foreground': '#065f46',
    '--background': '#f8fafc',
    '--foreground': '#0f172a',
    '--card': '#ffffff',
    '--card-foreground': '#0f172a',
    '--ring': '#10b981',
    '--border': '#e2e8f0',
    '--input': '#e2e8f0',
  },
  'Task Farm': {
    '--primary': '#10b981',
    '--secondary': '#f0fdf4',
    '--accent': '#dcfce7',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#14532d',
    '--accent-foreground': '#14532d',
    '--background': '#f4fbf7',
    '--foreground': '#052e16',
    '--card': '#ffffff',
    '--card-foreground': '#052e16',
    '--ring': '#10b981',
    '--border': '#dcf2e6',
    '--input': '#dcf2e6',
  },
  Ocean: {
    '--primary': '#0ea5e9',
    '--secondary': '#f0f9ff',
    '--accent': '#e0f2fe',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#0369a1',
    '--accent-foreground': '#0369a1',
    '--background': '#f8fafc',
    '--foreground': '#0f172a',
    '--card': '#ffffff',
    '--card-foreground': '#0f172a',
    '--ring': '#0ea5e9',
    '--border': '#e2e8f0',
    '--input': '#e2e8f0',
  },
  Sunset: {
    '--primary': '#ea580c',
    '--secondary': '#fff7ed',
    '--accent': '#ffedd5',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#9a3412',
    '--accent-foreground': '#9a3412',
    '--background': '#fafaf9',
    '--foreground': '#1c1917',
    '--card': '#ffffff',
    '--card-foreground': '#1c1917',
    '--ring': '#ea580c',
    '--border': '#e7e5e4',
    '--input': '#e7e5e4',
  },
  Forest: {
    '--primary': '#16a34a',
    '--secondary': '#f0fdf4',
    '--accent': '#dcfce7',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#14532d',
    '--accent-foreground': '#14532d',
    '--background': '#f9fafb',
    '--foreground': '#111827',
    '--card': '#ffffff',
    '--card-foreground': '#111827',
    '--ring': '#16a34a',
    '--border': '#e5e7eb',
    '--input': '#e5e7eb',
  },
  Violet: {
    '--primary': '#7c3aed',
    '--secondary': '#f5f3ff',
    '--accent': '#ede9fe',
    '--primary-foreground': '#ffffff',
    '--secondary-foreground': '#5b21b6',
    '--accent-foreground': '#5b21b6',
    '--background': '#f9fafb',
    '--foreground': '#111827',
    '--card': '#ffffff',
    '--card-foreground': '#111827',
    '--ring': '#7c3aed',
    '--border': '#e5e7eb',
    '--input': '#e5e7eb',
  }
};

const ROLES = ['Owner', 'Super Admin', 'Finance Manager', 'Support Agent'] as const;

const PERMISSIONS = [
  { key: 'ledger', name: 'Audit platform ledger logs' },
  { key: 'moderate', name: 'Approve/Reject work submissions' },
  { key: 'withdraw', name: 'Approve cash payouts' },
  { key: 'earners', name: 'Freeze or manage worker accounts' },
  { key: 'tasks', name: 'Create/Archive campaign tasks' },
  { key: 'theme', name: 'Modify white-label CSS properties' }
];

export default function SystemSettings({
  auditLogs,
  systemJobs,
  apiLogs,
  onRetryJob,
  onAddAuditLog
}: SystemSettingsProps) {
  const [activeSubTab, setActiveSubTab] = useState<'Theme' | 'Health' | 'Api' | 'Roles' | 'Audit'>('Theme');

  // Theme Customizer overrides
  const [currentPreset, setCurrentPreset] = useState<keyof typeof PRESETS>('Default');
  const [themeColors, setThemeColors] = useState<Record<string, string>>({ ...PRESETS.Default });
  const [cornerRadius, setCornerRadius] = useState('8'); // 8px / 0.5rem
  const [themeAppliedSuccess, setThemeAppliedSuccess] = useState(false);

  // Search logs
  const [auditSearch, setAuditSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('All');

  // Roles Matrix configuration state
  const [permissionsMatrix, setPermissionsMatrix] = useState<Record<string, Record<string, boolean>>>({
    Owner: { ledger: true, moderate: true, withdraw: true, earners: true, tasks: true, theme: true },
    'Super Admin': { ledger: true, moderate: true, withdraw: true, earners: true, tasks: true, theme: false },
    'Finance Manager': { ledger: true, moderate: false, withdraw: true, earners: false, tasks: false, theme: false },
    'Support Agent': { ledger: false, moderate: true, withdraw: false, earners: true, tasks: false, theme: false },
  });
  const [matrixSaved, setMatrixSaved] = useState(false);

  // Apply colors dynamically to Document Root
  const applyColorsToRoot = (colors: Record<string, string>, radiusVal: string) => {
    Object.entries(colors).forEach(([variable, hexValue]) => {
      document.documentElement.style.setProperty(variable, hexValue);
    });
    // Set radius
    const remVal = `${parseFloat(radiusVal) / 16}rem`;
    document.documentElement.style.setProperty('--radius', remVal);
  };

  const handleApplyPreset = (name: keyof typeof PRESETS) => {
    setCurrentPreset(name);
    const colors = PRESETS[name];
    setThemeColors({ ...colors });
    applyColorsToRoot(colors, cornerRadius);
    
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Apply Theme Preset',
      details: `Applied white-label theme configuration: ${name}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleColorValueChange = (variable: string, hexCode: string) => {
    const updated = {
      ...themeColors,
      [variable]: hexCode
    };
    setThemeColors(updated);
    applyColorsToRoot(updated, cornerRadius);
  };

  const handleRadiusSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCornerRadius(val);
    applyColorsToRoot(themeColors, val);
  };

  const saveCustomThemeGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    setThemeAppliedSuccess(true);
    setTimeout(() => setThemeAppliedSuccess(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update CSS Theme Variables',
      details: 'Applied customized CSS style token values to document elements.',
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  // Matrix permission toggles
  const handleMatrixToggle = (role: string, permissionKey: string) => {
    setPermissionsMatrix({
      ...permissionsMatrix,
      [role]: {
        ...permissionsMatrix[role],
        [permissionKey]: !permissionsMatrix[role][permissionKey]
      }
    });
  };

  const handleSavePermissions = (e: React.FormEvent) => {
    e.preventDefault();
    setMatrixSaved(true);
    setTimeout(() => setMatrixSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Permissions Matrix',
      details: 'Modified RBAC authorization permissions for operations admins.',
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  // Diagnostics Retry queue job
  const handleTriggerRetryJob = (jobId: string) => {
    onRetryJob(jobId);
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Retry Queue Job',
      details: `Dispatched manual retry command for worker queue job: ${jobId}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  // Filter audit logs
  const filteredAudits = auditLogs.filter(log => {
    const matchesSearch = 
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.details.toLowerCase().includes(auditSearch.toLowerCase()) ||
      log.id.toLowerCase().includes(auditSearch.toLowerCase());
    
    const matchesStatus = auditStatusFilter === 'All' || log.status === auditStatusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header and Sub tabs */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-heading font-semibold tracking-tight">System & white-label Admin</h1>
          <p className="text-sm text-muted-foreground">Adjust brand white-label styles, monitor jobs queue processing, view API traffic, and moderate permissions.</p>
        </div>
        <div className="flex gap-1.5 bg-card border border-border p-0.5 rounded-lg shadow-xs self-stretch md:self-auto overflow-x-auto">
          <button
            onClick={() => setActiveSubTab('Theme')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Theme' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Theme Customizer
          </button>
          <button
            onClick={() => setActiveSubTab('Health')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Health' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            System Diagnostics
          </button>
          <button
            onClick={() => setActiveSubTab('Api')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Api' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            API Logs
          </button>
          <button
            onClick={() => setActiveSubTab('Roles')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Roles' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Admin Matrix
          </button>
          <button
            onClick={() => setActiveSubTab('Audit')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Audit' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Audit Trail
          </button>
        </div>
      </div>

      {/* Content views */}
      {activeSubTab === 'Theme' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans text-xs">
          
          {/* Controls Editor Column */}
          <form onSubmit={saveCustomThemeGlobal} className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-5 h-fit lg:col-span-1">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border pb-3">
              <Palette className="size-4 text-primary" />
              Live Style Tokens Editor
            </h2>

            {/* Presets Grid */}
            <div className="space-y-1.5">
              <label className="font-semibold text-muted-foreground uppercase">Theme Preset Loaders</label>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.keys(PRESETS).map(name => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleApplyPreset(name as keyof typeof PRESETS)}
                    className={`py-1.5 text-[11px] font-semibold border rounded transition-all ${
                      currentPreset === name 
                        ? 'bg-primary/10 border-primary text-primary' 
                        : 'bg-muted/30 border-border text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Selectors */}
            <div className="space-y-3 pt-2">
              <span className="font-semibold text-muted-foreground uppercase block border-t border-border/80 pt-3">Brand Color Config</span>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-foreground block">Primary Green</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={themeColors['--primary']}
                      onChange={(e) => handleColorValueChange('--primary', e.target.value)}
                      className="size-7 rounded border border-border cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      value={themeColors['--primary']}
                      onChange={(e) => handleColorValueChange('--primary', e.target.value)}
                      className="w-full border border-border px-1.5 rounded font-mono text-[10px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground block">Secondary Mint</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={themeColors['--secondary']}
                      onChange={(e) => handleColorValueChange('--secondary', e.target.value)}
                      className="size-7 rounded border border-border cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      value={themeColors['--secondary']}
                      onChange={(e) => handleColorValueChange('--secondary', e.target.value)}
                      className="w-full border border-border px-1.5 rounded font-mono text-[10px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground block">Accent Green</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={themeColors['--accent']}
                      onChange={(e) => handleColorValueChange('--accent', e.target.value)}
                      className="size-7 rounded border border-border cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      value={themeColors['--accent']}
                      onChange={(e) => handleColorValueChange('--accent', e.target.value)}
                      className="w-full border border-border px-1.5 rounded font-mono text-[10px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-foreground block">Text Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={themeColors['--foreground']}
                      onChange={(e) => handleColorValueChange('--foreground', e.target.value)}
                      className="size-7 rounded border border-border cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                    />
                    <input
                      type="text"
                      value={themeColors['--foreground']}
                      onChange={(e) => handleColorValueChange('--foreground', e.target.value)}
                      className="w-full border border-border px-1.5 rounded font-mono text-[10px]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Corner Radius slider */}
            <div className="space-y-2 border-t border-border/80 pt-3">
              <div className="flex justify-between font-semibold">
                <label className="text-muted-foreground uppercase">Border Radius (Radius)</label>
                <span className="font-mono text-foreground">{cornerRadius}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="24"
                value={cornerRadius}
                onChange={handleRadiusSliderChange}
                className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
              />
            </div>

            {themeAppliedSuccess && (
              <div className="text-emerald-600 font-semibold">Theme saved dynamically.</div>
            )}

            <button
              type="submit"
              className="w-full bg-primary hover:bg-primary/80 text-primary-foreground py-2 text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
            >
              Apply Theme Settings Globally
            </button>
          </form>

          {/* Sandbox Live Preview Column */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border pb-3">
              <Sliders className="size-4 text-primary" />
              Live Preview Sandbox (Interactive Elements)
            </h2>
            <p className="text-xs text-muted-foreground">
              Interact with this visual sandbox to preview font weighting and corner radius variables instantly.
            </p>

            <div className="border border-border/80 rounded-xl p-6 bg-slate-50 dark:bg-slate-900/50 space-y-6">
              {/* Button components */}
              <div className="space-y-2">
                <span className="font-semibold text-muted-foreground uppercase text-[10px] block">Buttons System</span>
                <div className="flex flex-wrap gap-2.5">
                  <button className="bg-primary text-primary-foreground px-3.5 py-1.5 text-xs font-semibold rounded-lg shadow-xs">
                    Primary Button
                  </button>
                  <button className="bg-secondary text-secondary-foreground px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-secondary">
                    Secondary Payout
                  </button>
                  <button className="bg-card border border-border text-foreground hover:bg-muted px-3.5 py-1.5 text-xs font-semibold rounded-lg shadow-xs">
                    Outline Border
                  </button>
                </div>
              </div>

              {/* Status components */}
              <div className="space-y-2">
                <span className="font-semibold text-muted-foreground uppercase text-[10px] block">Status Indicators</span>
                <div className="flex flex-wrap gap-2">
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    System Healthy
                  </span>
                  <span className="bg-amber-50 text-amber-700 border border-amber-100 px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-amber-500" />
                    Review Pending
                  </span>
                  <span className="bg-rose-50 text-rose-700 border border-rose-100 px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-rose-500" />
                    Sponsor Blocked
                  </span>
                </div>
              </div>

              {/* Form Input fields */}
              <div className="space-y-2">
                <span className="font-semibold text-muted-foreground uppercase text-[10px] block">Input Form Controls</span>
                <div className="grid grid-cols-2 gap-3 max-w-md">
                  <input
                    type="text"
                    defaultValue="Earners registration handle"
                    className="border border-border p-2.5 rounded-lg text-xs bg-card text-foreground focus:outline-none focus:border-primary"
                  />
                  <select className="border border-border p-2.5 rounded-lg text-xs bg-card text-foreground focus:outline-none focus:border-primary">
                    <option>Platform Matrix: Instagram</option>
                    <option>Platform Matrix: Twitter/X</option>
                  </select>
                </div>
              </div>

              {/* Info Cards */}
              <div className="space-y-2">
                <span className="font-semibold text-muted-foreground uppercase text-[10px] block">Premium Metric Card</span>
                <div className="bg-card border border-border rounded-xl p-4 shadow-xs max-w-sm flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-muted-foreground block font-semibold uppercase">Pending Payouts Ledger</span>
                    <span className="text-xl font-bold font-mono text-foreground mt-1 block">₦485,000</span>
                  </div>
                  <span className="text-xs text-rose-500 font-semibold flex items-center">
                    -12% decrease
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'Health' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 font-sans text-xs">
          {/* Health Diagnostics KPI */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4 lg:col-span-1">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border pb-3">
              <Cpu className="size-4 text-primary" />
              Resource Monitor
            </h2>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground font-semibold uppercase text-[10px]">CPU Memory Pool</span>
                <span className="font-bold text-foreground">12.4% (3.4 GB of 32 GB)</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: '12.4%' }} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground font-semibold uppercase text-[10px]">Active Node Clusters</span>
                <span className="font-bold text-foreground">4/4 Nodes Up</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
                <div className="bg-primary h-full rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="space-y-2 border-t border-border/80 pt-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Database Clusters</span>
                <span className="font-bold text-emerald-500">PostgreSQL Live</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Redis Memory Cache</span>
                <span className="font-bold text-emerald-500">Connected (64MB)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cron Scheduling Nodes</span>
                <span className="font-bold text-emerald-500">Active (12 Tasks)</span>
              </div>
            </div>
          </div>

          {/* Job Queue Monitor */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border pb-3">
              <Server className="size-4 text-primary" />
              Active System Queues (BullMQ / Redis)
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-3">Job ID</th>
                    <th className="p-3">Queue Name</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Runtime</th>
                    <th className="p-3">Failure Reason</th>
                    <th className="p-3 text-center">Diagnostics</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-xs">
                  {systemJobs.map(job => (
                    <tr key={job.id} className="hover:bg-muted/10 transition-all">
                      <td className="p-3 text-foreground font-semibold">
                        {job.id}
                      </td>
                      <td className="p-3 font-sans">
                        {job.name}
                      </td>
                      <td className="p-3 font-sans">
                        <span className={`inline-flex items-center gap-1 text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                          job.status === 'Completed' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                            : job.status === 'Failed' 
                            ? 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20' 
                            : 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20 animate-pulse'
                        }`}>
                          {job.status}
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        {job.runtimeMs ? `${job.runtimeMs}ms` : '-'}
                      </td>
                      <td className="p-3 text-rose-500 font-sans max-w-[150px] truncate" title={job.failedReason}>
                        {job.failedReason || '-'}
                      </td>
                      <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                        {job.status === 'Failed' ? (
                          <button
                            onClick={() => handleTriggerRetryJob(job.id)}
                            className="bg-secondary hover:bg-secondary/80 border border-secondary text-secondary-foreground text-[10px] font-bold px-2 py-1 rounded flex items-center gap-0.5 mx-auto transition-all cursor-pointer"
                          >
                            <RotateCcw className="size-3" />
                            Retry Node
                          </button>
                        ) : (
                          <span className="text-muted-foreground/30 font-medium">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'Api' && (
        <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4 font-sans text-xs">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 border-b border-border pb-3">
            <Terminal className="size-4 text-primary" />
            Vercel Serverless Functions Traffic Log
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-3">Reference ID</th>
                  <th className="p-3 text-center">HTTP Method</th>
                  <th className="p-3">API Endpoint Routing</th>
                  <th className="p-3 text-center">Response Code</th>
                  <th className="p-3 text-right">Latency</th>
                  <th className="p-3 text-right">Client IP</th>
                  <th className="p-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-xs">
                {apiLogs.map(log => (
                  <tr key={log.id} className="hover:bg-muted/10 transition-all">
                    <td className="p-3 text-muted-foreground">
                      {log.id}
                    </td>
                    <td className="p-3 text-center font-sans">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        log.method === 'GET' 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40' 
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/40'
                      }`}>
                        {log.method}
                      </span>
                    </td>
                    <td className="p-3 text-foreground font-semibold font-mono">
                      {log.url}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`font-bold ${
                        log.statusCode === 200 ? 'text-emerald-500' : 'text-rose-500'
                      }`}>
                        {log.statusCode}
                      </span>
                    </td>
                    <td className="p-3 text-right text-muted-foreground">
                      {log.latencyMs}ms
                    </td>
                    <td className="p-3 text-right text-muted-foreground">
                      {log.clientIp}
                    </td>
                    <td className="p-3 text-right text-muted-foreground">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'Roles' && (
        <form onSubmit={handleSavePermissions} className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Lock className="size-4 text-primary" />
                RBAC Access Permissions Matrix
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">Determine check authorizations for platform management roles.</p>
            </div>
            
            <button
              type="submit"
              className="bg-primary hover:bg-primary/80 text-primary-foreground text-xs font-bold px-4 py-2 rounded-lg shadow-xs transition-all cursor-pointer"
            >
              Commit RBAC Settings
            </button>
          </div>

          {matrixSaved && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-xs font-semibold">
              RBAC privileges successfully saved.
            </div>
          )}

          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left border border-border rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Operations Permission</th>
                  {ROLES.map(role => <th key={role} className="p-4 text-center">{role}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {PERMISSIONS.map(p => (
                  <tr key={p.key} className="hover:bg-muted/10 transition-all font-sans">
                    <td className="p-4 font-semibold text-foreground">
                      {p.name}
                    </td>
                    {ROLES.map(role => (
                      <td key={role} className="p-4 text-center">
                        <input
                          type="checkbox"
                          checked={permissionsMatrix[role][p.key]}
                          disabled={role === 'Owner'} // owner is locked all true
                          onChange={() => handleMatrixToggle(role, p.key)}
                          className="rounded border-border text-primary focus:ring-primary size-4 disabled:opacity-50"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      )}

      {activeSubTab === 'Audit' && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center gap-3 font-sans text-xs">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search audit trail logs by action, details, or admin user..."
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:border-primary placeholder-muted-foreground/60 transition-all"
              />
            </div>
            
            <select
              value={auditStatusFilter}
              onChange={(e) => setAuditStatusFilter(e.target.value)}
              className="text-xs border border-border rounded-lg px-2.5 py-2 bg-background font-medium focus:outline-none focus:border-primary text-foreground"
            >
              <option value="All">All Operations</option>
              <option value="Success">Success logs</option>
              <option value="Warning">Warning actions</option>
              <option value="Failed">Failed operations</option>
            </select>
          </div>

          {/* Audit trail list */}
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider font-sans">
                    <th className="p-4">Log ID</th>
                    <th className="p-4">Action Method</th>
                    <th className="p-4">Detailed Parameters</th>
                    <th className="p-4">Moderator</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono text-xs">
                  {filteredAudits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-sm font-sans text-muted-foreground">
                        No operations audits matched criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredAudits.map(log => (
                      <tr key={log.id} className="hover:bg-muted/10 transition-all">
                        <td className="p-4 text-muted-foreground">
                          {log.id}
                        </td>
                        <td className="p-4 font-sans font-bold text-foreground">
                          {log.action}
                        </td>
                        <td className="p-4 font-sans text-muted-foreground max-w-sm truncate" title={log.details}>
                          {log.details}
                        </td>
                        <td className="p-4 font-sans text-foreground">
                          {log.adminName}
                        </td>
                        <td className="p-4 font-sans">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            log.status === 'Success' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-950/20' 
                              : log.status === 'Warning' 
                              ? 'bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20' 
                              : 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-950/20'
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="p-4 text-right text-muted-foreground">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
