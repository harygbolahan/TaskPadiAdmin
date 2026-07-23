import React, { useState } from 'react';
import { 
  CheckSquare, 
  Search, 
  Trash2, 
  Settings,
  Plus,
  X,
  Sliders,
  Cpu
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface TaskTypesProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface TaskTypeItem {
  id: string;
  name: string;
  verificationMethod: 'Manual Review' | 'Automated API Bot' | 'OAuth Verification';
  baseReward: number; // in NGN (₦)
  averageVerificationTimeSec: number;
  apiCheckerName?: string;
  status: 'Active' | 'Under Maintenance';
}

export default function TaskTypes({
  onAddAuditLog
}: TaskTypesProps) {
  const [types, setTypes] = useState<TaskTypeItem[]>([
    { id: 'TYP-101', name: 'Instagram Follow Check', verificationMethod: 'Manual Review', baseReward: 120, averageVerificationTimeSec: 2700, status: 'Active' },
    { id: 'TYP-102', name: 'Twitter Repost API Checker', verificationMethod: 'Automated API Bot', baseReward: 180, averageVerificationTimeSec: 15, apiCheckerName: 'twitter-repost-validator', status: 'Active' },
    { id: 'TYP-103', name: 'Telegram Membership Bot', verificationMethod: 'Automated API Bot', baseReward: 250, averageVerificationTimeSec: 10, apiCheckerName: 'telegram-membership-checker', status: 'Active' },
    { id: 'TYP-104', name: 'App Store Store Download', verificationMethod: 'Manual Review', baseReward: 850, averageVerificationTimeSec: 7200, status: 'Active' },
    { id: 'TYP-105', name: 'YouTube Subscription Check', verificationMethod: 'OAuth Verification', baseReward: 300, averageVerificationTimeSec: 5, apiCheckerName: 'youtube-oauth-subscription', status: 'Under Maintenance' }
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newVerification, setNewVerification] = useState<TaskTypeItem['verificationMethod']>('Manual Review');
  const [newBaseReward, setNewBaseReward] = useState('150');
  const [newApiName, setNewApiName] = useState('');
  const [creatorError, setCreatorError] = useState('');

  const handleCreateType = (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newName.trim()) { setCreatorError('Name is required'); return; }
    
    const rewardVal = parseFloat(newBaseReward);
    if (isNaN(rewardVal) || rewardVal <= 0) { setCreatorError('Base reward must be positive'); return; }

    const newType: TaskTypeItem = {
      id: `TYP-${Math.floor(100 + Math.random() * 900)}`,
      name: newName.trim(),
      verificationMethod: newVerification,
      baseReward: rewardVal,
      averageVerificationTimeSec: newVerification === 'Manual Review' ? 3600 : 15,
      apiCheckerName: newVerification !== 'Manual Review' ? (newApiName.trim() || 'default-checker') : undefined,
      status: 'Active'
    };

    setTypes([...types, newType]);
    setIsCreatorOpen(false);
    
    // reset
    setNewName('');
    setNewBaseReward('150');
    setNewApiName('');
    setNewVerification('Manual Review');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Task Type',
      details: `Created new verification task type "${newType.name}" utilizing ${newType.verificationMethod}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleDeleteType = (id: string) => {
    const target = types.find(t => t.id === id);
    if (!target) return;

    setTypes(types.filter(t => t.id !== id));

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Delete Task Type',
      details: `Deleted task verification action type: "${target.name}"`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Warning'
    });
  };

  const filteredTypes = types.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.verificationMethod.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Campaign Action & Verification Types</h1>
          <p className="text-sm text-muted-foreground">Adjust base payout rewards, manage oauth verification modules, and configure automated cron bots checkers.</p>
        </div>
        <button
          onClick={() => setIsCreatorOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-4" />
          Add Verification Type
        </button>
      </div>

      {/* Filter */}
      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search task types by name or verification model..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {filteredTypes.map(t => (
          <div key={t.id} className="bg-card rounded-2xl p-6 shadow-sm flex flex-col justify-between hover:border-primary/45 transition-all">
            <div className="space-y-3">
              <div className="flex justify-between items-start">
                <span className="bg-secondary text-primary font-mono text-xs font-bold px-1.5 py-0.5 rounded">
                  {t.id}
                </span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  t.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                }`}>
                  {t.status}
                </span>
              </div>
              <h3 className="font-heading font-bold text-base text-foreground">{t.name}</h3>
              
              <div className="space-y-1 text-sm text-muted-foreground pt-1">
                <div>Verification: <strong className="text-foreground">{t.verificationMethod}</strong></div>
                {t.apiCheckerName && (
                  <div className="flex items-center gap-1 mt-0.5">
                    <Cpu className="size-3 text-primary" />
                    Checker: <span className="font-mono text-xs bg-muted px-1 rounded">{t.apiCheckerName}</span>
                  </div>
                )}
                <div className="mt-0.5">Avg Time: <strong className="text-foreground">{t.averageVerificationTimeSec > 60 ? `${Math.round(t.averageVerificationTimeSec/60)}m` : `${t.averageVerificationTimeSec}s`}</strong></div>
              </div>
            </div>

            <div className="border-t border-border/70 mt-4 pt-3 flex items-center justify-between text-sm">
              <div className="space-y-0.5">
                <span className="text-sm text-muted-foreground block">Base Reward</span>
                <strong className="text-sm font-mono text-foreground">₦{t.baseReward.toLocaleString()}</strong>
              </div>
              <button
                onClick={() => handleDeleteType(t.id)}
                className="p-1 hover:bg-rose-50 text-rose-500 rounded border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                title="Delete type"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Creator modal */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreatorOpen(false)} />
          
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Sliders className="size-5 text-primary" />
              Add Verification Type
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Map and deploy a new micro-task checker rule node onto the marketplace engine.
            </p>

            <form onSubmit={handleCreateType} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Type Name</label>
                <input
                  type="text"
                  placeholder="e.g. TikTok Profile Video Like"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Verification Engine</label>
                <select
                  value={newVerification}
                  onChange={(e) => setNewVerification(e.target.value as any)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="Manual Review">Manual Verification (Human Audit Queue)</option>
                  <option value="Automated API Bot">Automated Bot Checker (API call check)</option>
                  <option value="OAuth Verification">OAuth Verified Action (Strict check)</option>
                </select>
              </div>

              {newVerification !== 'Manual Review' && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">API Dispatch Checker Name</label>
                  <input
                    type="text"
                    placeholder="e.g. tiktok-like-validator"
                    required
                    value={newApiName}
                    onChange={(e) => setNewApiName(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Base Reward (NGN)</label>
                <input
                  type="number"
                  min="1"
                  placeholder="150"
                  required
                  value={newBaseReward}
                  onChange={(e) => setNewBaseReward(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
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
                  Create Type
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
