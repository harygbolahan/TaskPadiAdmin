import React, { useState } from 'react';
import { 
  Flame, 
  Sparkles, 
  Trash2, 
  Plus, 
  Check, 
  ToggleLeft,
  ToggleRight,
  TrendingUp,
  Settings
} from 'lucide-react';
import type { StreakConfig, ChallengeConfig, AuditLog } from '../types/admin';

interface BonusesProps {
  streakConfigs: StreakConfig[];
  challenges: ChallengeConfig[];
  onUpdateStreakConfigs: (configs: StreakConfig[]) => void;
  onUpdateChallenges: (challenges: ChallengeConfig[]) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function Bonuses({
  streakConfigs,
  challenges,
  onUpdateStreakConfigs,
  onUpdateChallenges,
  onAddAuditLog
}: BonusesProps) {
  const [activeTab, setActiveTab] = useState<'Streaks' | 'Challenges'>('Streaks');

  // Streak form state
  const [editableStreaks, setEditableStreaks] = useState<StreakConfig[]>([...streakConfigs]);
  const [streaksSaved, setStreaksSaved] = useState(false);

  // Challenge form state
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengeTarget, setNewChallengeTarget] = useState('10');
  const [newChallengeRewardCash, setNewChallengeRewardCash] = useState('100');
  const [newChallengeRewardXp, setNewChallengeRewardXp] = useState('50');
  const [challengeError, setChallengeError] = useState('');

  const handleSaveStreaks = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStreakConfigs(editableStreaks);
    setStreaksSaved(true);
    setTimeout(() => setStreaksSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Streak Rules',
      details: 'Updated Day 1 to 7 consecutive login reward multipliers and cash payouts configurations.',
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleStreakChange = (index: number, field: keyof StreakConfig, value: number) => {
    const updated = [...editableStreaks];
    updated[index] = {
      ...updated[index],
      [field]: value
    };
    setEditableStreaks(updated);
  };

  const handleAddChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    setChallengeError('');

    if (!newChallengeTitle.trim()) { setChallengeError('Challenge title is required'); return; }

    const target = parseInt(newChallengeTarget);
    const cash = parseFloat(newChallengeRewardCash);
    const xp = parseInt(newChallengeRewardXp);

    if (isNaN(target) || target <= 0) { setChallengeError('Enter a positive target tasks count'); return; }
    if (isNaN(cash) || cash < 0) { setChallengeError('Enter a valid cash reward'); return; }
    if (isNaN(xp) || xp < 0) { setChallengeError('Enter a valid XP reward'); return; }

    const newChallenge: ChallengeConfig = {
      id: `CHL-${Math.floor(1000 + Math.random() * 9000)}`,
      title: newChallengeTitle.trim(),
      targetCount: target,
      rewardCash: cash,
      rewardXp: xp,
      isActive: true
    };

    onUpdateChallenges([...challenges, newChallenge]);
    setNewChallengeTitle('');
    setNewChallengeTarget('10');
    setNewChallengeRewardCash('100');
    setNewChallengeRewardXp('50');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Daily Challenge',
      details: `Added daily challenge: "${newChallenge.title}". Reward: ₦${newChallenge.rewardCash}, Target: ${newChallenge.targetCount} tasks.`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleToggleChallenge = (challengeId: string) => {
    const updated = challenges.map(c => {
      if (c.id === challengeId) {
        const nextState = !c.isActive;
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: nextState ? 'Enable Challenge' : 'Disable Challenge',
          details: `${nextState ? 'Enabled' : 'Disabled'} daily challenge: "${c.title}"`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
        return { ...c, isActive: nextState };
      }
      return c;
    });
    onUpdateChallenges(updated);
  };

  const handleDeleteChallenge = (challengeId: string) => {
    const chal = challenges.find(c => c.id === challengeId);
    onUpdateChallenges(challenges.filter(c => c.id !== challengeId));

    if (chal) {
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Delete Daily Challenge',
        details: `Deleted daily challenge "${chal.title}"`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Bonus Configurations & Streaks</h1>
          <p className="text-sm text-muted-foreground">Calibrate worker streaks rewards, adjust cash payouts bonuses, and configure daily tasks challenges.</p>
        </div>

        <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm text-sm font-semibold">
          <button
            onClick={() => setActiveTab('Streaks')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Streaks' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Streaks Configuration
          </button>
          <button
            onClick={() => setActiveTab('Challenges')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Challenges' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Daily Challenges
          </button>
        </div>
      </div>

      {activeTab === 'Streaks' ? (
        <form onSubmit={handleSaveStreaks} className="bg-card rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Flame className="size-4 text-amber-500 fill-amber-500" />
                Streak Multipliers Setup
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">Consecutive login incentives for days 1 to 7.</p>
            </div>
            
            <button
              type="submit"
              className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1 cursor-pointer"
            >
              <Check className="size-4" />
              Save Streak Configuration
            </button>
          </div>

          {streaksSaved && (
            <div className="text-sm text-emerald-600 font-semibold">Streak multipliers saved successfully!</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {editableStreaks.map((day, idx) => (
              <div key={day.dayNumber} className="rounded-2xl p-3 bg-muted/5 flex flex-col justify-between gap-3 text-sm">
                <div className="font-bold text-foreground text-center pb-2 border-b border-border/50 text-sm">
                  Day {day.dayNumber}
                </div>
                
                <div className="space-y-2">
                  <div>
                    <label className="text-xs text-muted-foreground uppercase font-bold">Multiplier</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1.0"
                      value={day.multiplier}
                      onChange={(e) => handleStreakChange(idx, 'multiplier', parseFloat(e.target.value))}
                      className="w-full border-none px-2 py-1 rounded bg-muted/40 text-foreground text-center font-semibold font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground uppercase font-bold">XP Value</label>
                    <input
                      type="number"
                      min="0"
                      value={day.xpBonus}
                      onChange={(e) => handleStreakChange(idx, 'xpBonus', parseInt(e.target.value))}
                      className="w-full border-none px-2 py-1 rounded bg-muted/40 text-foreground text-center font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground uppercase font-bold">Cash Bonus (₦)</label>
                    <input
                      type="number"
                      min="0"
                      value={day.cashBonus}
                      onChange={(e) => handleStreakChange(idx, 'cashBonus', parseFloat(e.target.value))}
                      className="w-full border-none px-2 py-1 rounded bg-muted/40 text-foreground text-center font-mono text-amber-500 font-semibold"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Creator Form (Col 5) */}
          <div className="lg:col-span-5 bg-card rounded-2xl p-6 shadow-sm">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Sparkles className="size-4 text-primary" />
              Add Daily Challenge
            </h3>
            <form onSubmit={handleAddChallenge} className="space-y-4 text-sm font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Challenge Title</label>
                <input
                  type="text"
                  placeholder="e.g. Complete 5 Website click visits"
                  required
                  value={newChallengeTitle}
                  onChange={(e) => setNewChallengeTitle(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Task Target</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newChallengeTarget}
                    onChange={(e) => setNewChallengeTarget(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Reward Cash (₦)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newChallengeRewardCash}
                    onChange={(e) => setNewChallengeRewardCash(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono text-amber-500 font-semibold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Reward XP</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newChallengeRewardXp}
                    onChange={(e) => setNewChallengeRewardXp(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
              </div>

              {challengeError && (
                <div className="text-sm text-rose-500 font-semibold">{challengeError}</div>
              )}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/95 text-primary-foreground font-bold text-sm py-2.5 rounded-xl shadow-sm transition-all cursor-pointer"
              >
                Launch Challenge
              </button>
            </form>
          </div>

          {/* Active Challenges List (Col 7) */}
          <div className="lg:col-span-7 bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Active Challenges</h3>
            </div>
            <div className="divide-y divide-border text-sm">
              {challenges.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No daily challenges running.</div>
              ) : (
                challenges.map(c => (
                  <div key={c.id} className="p-4 flex items-center justify-between hover:bg-muted/10 transition-all gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold bg-secondary text-primary border border-primary/25 rounded px-1">
                          {c.id}
                        </span>
                        <h4 className="font-bold text-foreground font-sans">{c.title}</h4>
                      </div>
                      <div className="text-sm text-muted-foreground font-mono flex gap-3">
                        <span>Target: <strong className="text-foreground">{c.targetCount} verified tasks</strong></span>
                        <span>Payout: <strong className="text-amber-500">₦{c.rewardCash}</strong></span>
                        <span>XP: <strong className="text-foreground">+{c.rewardXp} XP</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => handleToggleChallenge(c.id)}
                        className="text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                        title={c.isActive ? 'Disable Challenge' : 'Enable Challenge'}
                      >
                        {c.isActive ? (
                          <ToggleRight className="size-6 text-emerald-500" />
                        ) : (
                          <ToggleLeft className="size-6" />
                        )}
                      </button>
                      
                      <button
                        onClick={() => handleDeleteChallenge(c.id)}
                        className="p-1 hover:bg-rose-50 text-rose-500 rounded border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                        title="Delete challenge"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
