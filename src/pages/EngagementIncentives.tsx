import React, { useState } from 'react';
import { 
  Flame, 
  Award, 
  Sparkles,
  Percent,
  Trophy,
  UserPlus,
  Trash2
} from 'lucide-react';
import type { StreakConfig, ChallengeConfig, BadgeConfig, AuditLog } from '../types/admin';

interface EngagementIncentivesProps {
  streakConfigs: StreakConfig[];
  challenges: ChallengeConfig[];
  badges: BadgeConfig[];
  onUpdateStreakConfigs: (configs: StreakConfig[]) => void;
  onUpdateChallenges: (challenges: ChallengeConfig[]) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function EngagementIncentives({
  streakConfigs,
  challenges,
  badges,
  onUpdateStreakConfigs,
  onUpdateChallenges,
  onAddAuditLog
}: EngagementIncentivesProps) {
  const [activeSubTab, setActiveSubTab] = useState<'Streaks' | 'Challenges' | 'Badges' | 'Referral'>('Streaks');

  // Streaks configuration state
  const [editableStreaks, setEditableStreaks] = useState<StreakConfig[]>([...streakConfigs]);
  const [streaksSaved, setStreaksSaved] = useState(false);

  // Challenges state
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengeTarget, setNewChallengeTarget] = useState('10');
  const [newChallengeRewardCash, setNewChallengeRewardCash] = useState('100');
  const [newChallengeRewardXp, setNewChallengeRewardXp] = useState('50');
  const [challengeError, setChallengeError] = useState('');

  // Badges state
  const [monthlyTargetCash, setMonthlyTargetCash] = useState('150000');
  const [monthlyRewardCash, setMonthlyRewardCash] = useState('150000');
  const [milestonesSaved, setMilestonesSaved] = useState(false);

  // Referral states
  const [refCommission, setRefCommission] = useState('8'); // 8%
  const [refSignBonus, setRefSignBonus] = useState('200'); // 200 NGN
  const [refSaved, setRefSaved] = useState(false);

  // Save streak configs
  const handleSaveStreaks = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStreakConfigs(editableStreaks);
    setStreaksSaved(true);
    setTimeout(() => setStreaksSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Streak Rules',
      details: 'Updated Day 1-7 login streak multipliers, XP, and cash payouts.',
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

  // Challenge actions
  const handleAddChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    setChallengeError('');

    if (!newChallengeTitle.trim()) { setChallengeError('Challenge title is required'); return; }
    
    const target = parseInt(newChallengeTarget);
    const cash = parseFloat(newChallengeRewardCash);
    const xp = parseInt(newChallengeRewardXp);

    if (isNaN(target) || target <= 0) { setChallengeError('Invalid target counts'); return; }
    if (isNaN(cash) || cash < 0) { setChallengeError('Invalid cash reward'); return; }
    if (isNaN(xp) || xp < 0) { setChallengeError('Invalid XP reward'); return; }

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

  // Milestones
  const handleSaveMilestones = (e: React.FormEvent) => {
    e.preventDefault();
    setMilestonesSaved(true);
    setTimeout(() => setMilestonesSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Save Monthly Milestones',
      details: `Saved monthly reward milestone: Target ₦${parseFloat(monthlyTargetCash).toLocaleString()} to earn ₦${parseFloat(monthlyRewardCash).toLocaleString()}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  // Referral Commission Settings
  const handleSaveReferral = (e: React.FormEvent) => {
    e.preventDefault();
    setRefSaved(true);
    setTimeout(() => setRefSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Save Referral Program Settings',
      details: `Updated referral rules: Commission Percentage: ${refCommission}%, Referee Sign-up Cash: ₦${refSignBonus}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header and Sub tabs */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-heading font-semibold tracking-tight">Gamification & Earn Rules</h1>
          <p className="text-sm text-muted-foreground">Adjust login streak multipliers, configure daily tasks challenges, milestone badges, and referral earnings.</p>
        </div>
        <div className="flex gap-1.5 bg-card border border-border p-0.5 rounded-lg shadow-xs self-stretch md:self-auto">
          <button
            onClick={() => setActiveSubTab('Streaks')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Streaks' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Streaks
          </button>
          <button
            onClick={() => setActiveSubTab('Challenges')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Challenges' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Daily Challenges
          </button>
          <button
            onClick={() => setActiveSubTab('Badges')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Badges' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Badges & Milestones
          </button>
          <button
            onClick={() => setActiveSubTab('Referral')}
            className={`flex-1 md:flex-none px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeSubTab === 'Referral' 
                ? 'bg-primary text-primary-foreground shadow-xs' 
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Referrals Config
          </button>
        </div>
      </div>

      {/* Content views */}
      {activeSubTab === 'Streaks' && (
        <form onSubmit={handleSaveStreaks} className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Flame className="size-4 text-amber-500 fill-amber-500 animate-pulse" />
                Login Streak Incentives
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">Consecutive daily login earnings multipliers and milestone bonuses.</p>
            </div>
            
            <button
              type="submit"
              className="bg-primary hover:bg-primary/80 text-primary-foreground text-xs font-bold px-4 py-2 rounded-lg shadow-xs transition-all cursor-pointer"
            >
              Commit Streak Changes
            </button>
          </div>

          {streaksSaved && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-xs font-semibold">
              Daily login streak multipliers successfully saved.
            </div>
          )}

          {/* Day 1 - 7 rewards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {editableStreaks.map((config, idx) => (
              <div key={config.dayNumber} className="bg-card border border-border rounded-xl p-4 shadow-xs space-y-3 hover:border-amber-500/50 transition-all font-sans text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-border/80">
                  <span className="font-heading font-semibold text-foreground text-sm">Day {config.dayNumber}</span>
                  <span className="bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400 text-[10px] font-bold px-1.5 py-0.5 rounded">
                    x{config.multiplier} multiplier
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase">Cash Bonus (₦)</label>
                    <input
                      type="number"
                      value={config.cashBonus}
                      onChange={(e) => handleStreakChange(idx, 'cashBonus', parseFloat(e.target.value) || 0)}
                      className="w-full border border-border px-2 py-1 rounded bg-background text-foreground font-mono text-[11px]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase">XP Reward</label>
                    <input
                      type="number"
                      value={config.xpBonus}
                      onChange={(e) => handleStreakChange(idx, 'xpBonus', parseInt(e.target.value) || 0)}
                      className="w-full border border-border px-2 py-1 rounded bg-background text-foreground font-mono text-[11px]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase">Rate Multiplier override</label>
                  <input
                    type="number"
                    step="0.1"
                    value={config.multiplier}
                    onChange={(e) => handleStreakChange(idx, 'multiplier', parseFloat(e.target.value) || 1)}
                    className="w-full border border-border px-2 py-1 rounded bg-background text-foreground font-mono text-[11px]"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {activeSubTab === 'Challenges' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Create daily challenge */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Sparkles className="size-4 text-primary" />
              Configure Daily Challenge
            </h2>

            <form onSubmit={handleAddChallenge} className="space-y-4 font-sans text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Challenge Action Title</label>
                <input
                  type="text"
                  placeholder="e.g. Complete 5 YouTube Subscriptions"
                  value={newChallengeTitle}
                  onChange={(e) => setNewChallengeTitle(e.target.value)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1 col-span-1">
                  <label className="font-semibold text-muted-foreground uppercase">Goal Count</label>
                  <input
                    type="number"
                    value={newChallengeTarget}
                    onChange={(e) => setNewChallengeTarget(e.target.value)}
                    className="w-full border border-border px-2.5 py-2 rounded-lg bg-background text-foreground font-mono"
                  />
                </div>
                <div className="space-y-1 col-span-1">
                  <label className="font-semibold text-muted-foreground uppercase">Bonus (₦)</label>
                  <input
                    type="number"
                    value={newChallengeRewardCash}
                    onChange={(e) => setNewChallengeRewardCash(e.target.value)}
                    className="w-full border border-border px-2.5 py-2 rounded-lg bg-background text-foreground font-mono"
                  />
                </div>
                <div className="space-y-1 col-span-1">
                  <label className="font-semibold text-muted-foreground uppercase">Bonus XP</label>
                  <input
                    type="number"
                    value={newChallengeRewardXp}
                    onChange={(e) => setNewChallengeRewardXp(e.target.value)}
                    className="w-full border border-border px-2.5 py-2 rounded-lg bg-background text-foreground font-mono"
                  />
                </div>
              </div>

              {challengeError && <div className="text-[10px] text-rose-500 font-semibold">{challengeError}</div>}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/80 text-primary-foreground py-2 text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
              >
                Create Daily challenge
              </button>
            </form>
          </div>

          {/* Active list */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-foreground">Active Daily Challenges</h2>
            
            <div className="border border-border rounded-lg bg-card divide-y divide-border overflow-hidden text-xs">
              {challenges.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">No challenges configured. Add one.</div>
              ) : (
                challenges.map(chal => (
                  <div key={chal.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-muted/10 transition-all">
                    <div>
                      <span className="font-semibold text-foreground text-sm block">{chal.title}</span>
                      <span className="text-[10px] text-muted-foreground font-mono block mt-0.5">
                        Target: Complete {chal.targetCount} tasks • Reward: ₦{chal.rewardCash} • XP: +{chal.rewardXp}
                      </span>
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleToggleChallenge(chal.id)}
                        className={`text-xs font-semibold px-2.5 py-1 rounded border transition-all ${
                          chal.isActive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100'
                            : 'bg-slate-100 border-border text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        {chal.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        onClick={() => handleDeleteChallenge(chal.id)}
                        className="p-1.5 text-muted-foreground hover:text-rose-500 rounded hover:bg-muted transition-all"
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

      {activeSubTab === 'Badges' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Monthly Milestones rules */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Trophy className="size-4 text-amber-500" />
              Monthly Milestones
            </h2>
            <p className="text-xs text-muted-foreground">Define cash earnings targets that trigger monthly cash bonuses.</p>

            <form onSubmit={handleSaveMilestones} className="space-y-4 font-sans text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Target NGN Earned (₦)</label>
                <input
                  type="number"
                  value={monthlyTargetCash}
                  onChange={(e) => setMonthlyTargetCash(e.target.value)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-muted-foreground uppercase">Bonus Cash Reward (₦)</label>
                <input
                  type="number"
                  value={monthlyRewardCash}
                  onChange={(e) => setMonthlyRewardCash(e.target.value)}
                  className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground font-mono text-sm"
                />
              </div>

              {milestonesSaved && (
                <div className="text-emerald-600 font-semibold">Monthly milestone rules updated.</div>
              )}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary/80 text-primary-foreground py-2 text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
              >
                Save Milestone Rule
              </button>
            </form>
          </div>

          {/* Badges system directory */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-xs lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Award className="size-4 text-primary" />
              Achievements Badges Directory
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {badges.map(badge => (
                <div key={badge.id} className="border border-border rounded-xl p-4 bg-muted/10 space-y-2 flex gap-3">
                  <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl h-fit border border-amber-500/20">
                    <Award className="size-5" />
                  </div>
                  <div className="space-y-1 text-xs">
                    <span className="font-heading font-bold text-foreground block">{badge.name}</span>
                    <p className="text-muted-foreground text-[11px] leading-relaxed">{badge.description}</p>
                    <div className="flex gap-2 pt-1 font-mono text-[10px] text-muted-foreground">
                      <span>Reward: <strong className="text-foreground">+{badge.xpValue} XP</strong></span>
                      <span>•</span>
                      <span className="truncate" title={badge.unlockRule}>{badge.unlockRule}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'Referral' && (
        <div className="bg-card border border-border rounded-xl p-6 shadow-xs max-w-lg space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <UserPlus className="size-4 text-primary" />
              Global Referral Program
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">Configure percent commission rewards and referee welcome signup cash credits.</p>
          </div>

          <form onSubmit={handleSaveReferral} className="space-y-4 font-sans text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-muted-foreground uppercase flex items-center gap-1">
                <Percent className="size-3 text-muted-foreground" />
                Referrer Commission Percentage (%)
              </label>
              <input
                type="number"
                value={refCommission}
                onChange={(e) => setRefCommission(e.target.value)}
                className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground font-mono text-sm"
              />
              <span className="text-[10px] text-muted-foreground block mt-1">
                The percentage referrer receives of all target earnings completed by the referee.
              </span>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-muted-foreground uppercase">Referee Welcome Bonus Cash (₦)</label>
              <input
                type="number"
                value={refSignBonus}
                onChange={(e) => setRefSignBonus(e.target.value)}
                className="w-full border border-border px-3 py-2 rounded-lg bg-background text-foreground font-mono text-sm"
              />
              <span className="text-[10px] text-muted-foreground block mt-1">
                Sign-up welcome balance bonus given to new workers joining via referee invite links.
              </span>
            </div>

            {refSaved && (
              <div className="text-emerald-600 font-semibold">Referral program adjustments saved.</div>
            )}

            <button
              type="submit"
              className="bg-primary hover:bg-primary/80 text-primary-foreground font-bold px-5 py-2 text-xs rounded-lg shadow-xs transition-all cursor-pointer"
            >
              Save Referral Rules
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
