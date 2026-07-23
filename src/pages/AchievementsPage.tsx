import React, { useEffect, useState } from 'react';
import {
  Award,
  Plus,
  Ban,
  Check,
  Zap,
  Sliders,
  Loader2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { achievementsApi, type Achievement, type AchievementMetric } from '../lib/api/achievements';
import { milestonesApi, type Milestone, type MilestoneMetric } from '../lib/api/milestones';
import { ApiError } from '../lib/apiClient';

interface AchievementsPageProps {
  onAddAuditLog: (log: AuditLog) => void;
}

const METRIC_OPTIONS: { value: AchievementMetric; label: string }[] = [
  { value: 'TASKS_COMPLETED', label: 'Tasks completed (lifetime)' },
  { value: 'REFERRALS_QUALIFIED', label: 'Referrals qualified' },
  { value: 'STREAK_DAYS', label: 'Current streak (days)' },
  { value: 'LIFETIME_EARNED_KOBO', label: 'Lifetime earnings (kobo)' },
  { value: 'APPROVAL_RATE', label: 'Approval rate (%)' },
  { value: 'LEADERBOARD_RANK', label: 'Leaderboard rank (lower is better)' },
  { value: 'TASKS_PER_DAY', label: 'Tasks completed in a single day' },
  { value: 'IDENTITY_VERIFIED', label: 'Identity verified (KYC)' },
];

const MILESTONE_METRIC_OPTIONS: { value: MilestoneMetric; label: string }[] = [
  { value: 'TASKS_COMPLETED_MONTH', label: 'Tasks completed this month' },
  { value: 'EARNINGS_KOBO_MONTH', label: 'Earnings this month (kobo)' },
  { value: 'REFERRALS_MONTH', label: 'Referrals qualified this month' },
];

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

export default function AchievementsPage({ onAddAuditLog }: AchievementsPageProps) {
  const [activeTab, setActiveTab] = useState<'Badges' | 'Milestones'>('Badges');

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [achievementsLoading, setAchievementsLoading] = useState(true);
  const [achievementsError, setAchievementsError] = useState('');

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(true);
  const [milestonesError, setMilestonesError] = useState('');

  useEffect(() => {
    achievementsApi
      .list()
      .then(setAchievements)
      .catch((err: unknown) => setAchievementsError(errorMessage(err)))
      .finally(() => setAchievementsLoading(false));
    milestonesApi
      .list()
      .then(setMilestones)
      .catch((err: unknown) => setMilestonesError(errorMessage(err)))
      .finally(() => setMilestonesLoading(false));
  }, []);

  // Badge creator modal
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMetric, setNewMetric] = useState<AchievementMetric>('TASKS_COMPLETED');
  const [newThreshold, setNewThreshold] = useState('10');
  const [newXpValue, setNewXpValue] = useState('200');
  const [newBonusKobo, setNewBonusKobo] = useState('0');
  const [creatorError, setCreatorError] = useState('');
  const [creatorSaving, setCreatorSaving] = useState(false);

  // Milestone creator modal
  const [isMilestoneCreatorOpen, setIsMilestoneCreatorOpen] = useState(false);
  const [newMilestoneCode, setNewMilestoneCode] = useState('');
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDesc, setNewMilestoneDesc] = useState('');
  const [newMilestoneMetric, setNewMilestoneMetric] = useState<MilestoneMetric>('TASKS_COMPLETED_MONTH');
  const [newMilestoneTarget, setNewMilestoneTarget] = useState('50');
  const [newMilestoneRewardNaira, setNewMilestoneRewardNaira] = useState('7500');
  const [milestoneCreatorError, setMilestoneCreatorError] = useState('');
  const [milestoneCreatorSaving, setMilestoneCreatorSaving] = useState(false);

  const handleCreateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newCode.trim()) { setCreatorError('Badge code is required'); return; }
    if (!newName.trim()) { setCreatorError('Badge name is required'); return; }

    const threshold = parseInt(newThreshold, 10);
    if (isNaN(threshold) || threshold <= 0) { setCreatorError('Threshold must be positive'); return; }

    const xp = parseInt(newXpValue, 10);
    if (isNaN(xp) || xp < 0) { setCreatorError('XP Reward must be zero or positive'); return; }

    setCreatorSaving(true);
    try {
      await achievementsApi.create({
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        description: newDesc.trim(),
        metric: newMetric,
        threshold,
        comparison: newMetric === 'LEADERBOARD_RANK' ? 'lte' : 'gte',
        xp_reward: xp,
        bonus_reward_kobo: parseInt(newBonusKobo, 10) || 0,
      });

      const refreshed = await achievementsApi.list();
      setAchievements(refreshed);
      setIsCreatorOpen(false);
      setNewCode('');
      setNewName('');
      setNewDesc('');
      setNewMetric('TASKS_COMPLETED');
      setNewThreshold('10');
      setNewXpValue('200');
      setNewBonusKobo('0');

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Create Badge Achievement',
        details: `Created new achievement "${newName.trim()}" (${newMetric} >= ${threshold})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorSaving(false);
    }
  };

  const handleDeactivateBadge = async (achievement: Achievement) => {
    try {
      await achievementsApi.deactivate(achievement.uuid);
      setAchievements((prev) => prev.map((a) => (a.uuid === achievement.uuid ? { ...a, is_active: false } : a)));

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Deactivate Badge Achievement',
        details: `Deactivated achievement "${achievement.name}" (${achievement.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } catch (err) {
      setAchievementsError(errorMessage(err));
    }
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setMilestoneCreatorError('');

    if (!newMilestoneCode.trim()) { setMilestoneCreatorError('Milestone code is required'); return; }
    if (!newMilestoneTitle.trim()) { setMilestoneCreatorError('Milestone title is required'); return; }

    const target = parseInt(newMilestoneTarget, 10);
    if (isNaN(target) || target <= 0) { setMilestoneCreatorError('Target must be positive'); return; }

    const rewardNaira = parseFloat(newMilestoneRewardNaira);
    if (isNaN(rewardNaira) || rewardNaira < 0) { setMilestoneCreatorError('Reward must be zero or positive'); return; }

    setMilestoneCreatorSaving(true);
    try {
      await milestonesApi.create({
        code: newMilestoneCode.trim().toUpperCase(),
        title: newMilestoneTitle.trim(),
        description: newMilestoneDesc.trim(),
        metric: newMilestoneMetric,
        target: newMilestoneMetric === 'EARNINGS_KOBO_MONTH' ? target * 100 : target,
        reward_kobo: Math.round(rewardNaira * 100),
      });

      const refreshed = await milestonesApi.list();
      setMilestones(refreshed);
      setIsMilestoneCreatorOpen(false);
      setNewMilestoneCode('');
      setNewMilestoneTitle('');
      setNewMilestoneDesc('');
      setNewMilestoneMetric('TASKS_COMPLETED_MONTH');
      setNewMilestoneTarget('50');
      setNewMilestoneRewardNaira('7500');

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Create Monthly Milestone',
        details: `Created milestone "${newMilestoneTitle.trim()}" (${newMilestoneMetric} target ${target})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setMilestoneCreatorError(errorMessage(err));
    } finally {
      setMilestoneCreatorSaving(false);
    }
  };

  const handleDeactivateMilestone = async (milestone: Milestone) => {
    try {
      await milestonesApi.deactivate(milestone.uuid);
      setMilestones((prev) => prev.map((m) => (m.uuid === milestone.uuid ? { ...m, is_active: false } : m)));

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Deactivate Monthly Milestone',
        details: `Deactivated milestone "${milestone.title}" (${milestone.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning'
      });
    } catch (err) {
      setMilestonesError(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Gamified Achievements & Milestones</h1>
          <p className="text-sm text-muted-foreground">Define unlock rules for worker badges, manage milestone payouts, and customize achievements.</p>
        </div>

        <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm text-sm font-semibold">
          <button
            onClick={() => setActiveTab('Badges')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Badges'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Badges Config
          </button>
          <button
            onClick={() => setActiveTab('Milestones')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Milestones'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            }`}
          >
            Monthly Milestones
          </button>
        </div>
      </div>

      {activeTab === 'Badges' ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-card rounded-2xl p-6 shadow-sm">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Unlockable Badges ({achievements.length})</span>
            <button
              onClick={() => setIsCreatorOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="size-4" />
              Create Badge
            </button>
          </div>

          {achievementsError && <div className="text-sm text-rose-500 font-semibold">{achievementsError}</div>}

          {achievementsLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {achievements.map((a) => (
                <div key={a.uuid} className={`bg-card rounded-2xl p-6 shadow-sm flex justify-between items-start hover:border-primary/45 transition-all gap-4 ${!a.is_active ? 'opacity-50' : ''}`}>
                  <div className="flex gap-3">
                    <div className="p-3 rounded-xl bg-secondary text-primary shrink-0">
                      <Award className="size-6" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-heading font-bold text-base text-foreground">{a.name} <span className="text-xs font-mono text-muted-foreground">({a.code})</span></h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{a.description}</p>

                      <div className="text-sm text-muted-foreground pt-1.5 space-y-0.5 font-mono">
                        <div>Rule: <span className="text-foreground bg-muted px-1.5 py-0.5 rounded">{a.metric} {a.comparison === 'lte' ? '<=' : '>='} {a.threshold}</span></div>
                        <div className="pt-0.5">Reward: <strong className="text-foreground">+{a.xp_reward} XP</strong>{a.bonus_reward_kobo > 0 && <> + <strong className="text-foreground">₦{(a.bonus_reward_kobo / 100).toLocaleString()}</strong></>}</div>
                        <div className="pt-0.5">Unlocked by <strong className="text-foreground">{a.unlocked_count}</strong> worker{a.unlocked_count === 1 ? '' : 's'}</div>
                      </div>
                    </div>
                  </div>

                  {a.is_active && (
                    <button
                      onClick={() => void handleDeactivateBadge(a)}
                      className="p-1 hover:bg-rose-50 text-rose-500 rounded border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                      title="Deactivate badge"
                    >
                      <Ban className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-card rounded-2xl p-6 shadow-sm">
            <span className="text-xs font-semibold text-muted-foreground uppercase">Monthly Milestones ({milestones.length})</span>
            <button
              onClick={() => setIsMilestoneCreatorOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="size-4" />
              Create Milestone
            </button>
          </div>

          {milestonesError && <div className="text-sm text-rose-500 font-semibold">{milestonesError}</div>}

          {milestonesLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-primary" /></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {milestones.map((m) => (
                <div key={m.uuid} className={`bg-card rounded-2xl p-6 shadow-sm flex justify-between items-start hover:border-primary/45 transition-all gap-4 ${!m.is_active ? 'opacity-50' : ''}`}>
                  <div className="flex gap-3">
                    <div className="p-3 rounded-xl bg-amber-50 text-amber-500 shrink-0">
                      <Zap className="size-6 fill-amber-500" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-heading font-bold text-base text-foreground">{m.title} <span className="text-xs font-mono text-muted-foreground">({m.code})</span></h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{m.description}</p>

                      <div className="text-sm text-muted-foreground pt-1.5 space-y-0.5 font-mono">
                        <div>Rule: <span className="text-foreground bg-muted px-1.5 py-0.5 rounded">{m.metric} &gt;= {m.target}</span></div>
                        <div className="pt-0.5">Reward: <strong className="text-amber-500">+₦{(m.reward_kobo / 100).toLocaleString()}</strong></div>
                        <div className="pt-0.5">Completed by <strong className="text-foreground">{m.completed_count}</strong> time{m.completed_count === 1 ? '' : 's'}</div>
                      </div>
                    </div>
                  </div>

                  {m.is_active && (
                    <button
                      onClick={() => void handleDeactivateMilestone(m)}
                      className="p-1 hover:bg-rose-50 text-rose-500 rounded border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                      title="Deactivate milestone"
                    >
                      <Ban className="size-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Badge creator modal */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreatorOpen(false)} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Sliders className="size-5 text-primary" />
              Create Achievement Badge
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Configure a real unlock rule backed by a live worker metric.
            </p>

            <form onSubmit={(e) => void handleCreateBadge(e)} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Code</label>
                <input
                  type="text"
                  placeholder="e.g. BRONZE_CHAMPION"
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Badge Name</label>
                <input
                  type="text"
                  placeholder="e.g. Bronze Champion"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Description</label>
                <textarea
                  placeholder="e.g. Earned by completing 10 verified micro-tasks."
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Unlock Metric</label>
                <select
                  value={newMetric}
                  onChange={(e) => setNewMetric(e.target.value as AchievementMetric)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  {METRIC_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    {newMetric === 'LEADERBOARD_RANK' ? 'Rank threshold (top N)' : 'Threshold'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newThreshold}
                    onChange={(e) => setNewThreshold(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">XP Reward</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newXpValue}
                    onChange={(e) => setNewXpValue(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Cash Bonus (kobo, optional)</label>
                <input
                  type="number"
                  min="0"
                  value={newBonusKobo}
                  onChange={(e) => setNewBonusKobo(e.target.value)}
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
                  disabled={creatorSaving}
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {creatorSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Create Badge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Milestone creator modal */}
      {isMilestoneCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsMilestoneCreatorOpen(false)} />

          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <Zap className="size-5 text-amber-500 fill-amber-500" />
              Create Monthly Milestone
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Define a period-scoped goal. Workers who cross the threshold within the current calendar month receive a flat cash bonus.
            </p>

            <form onSubmit={(e) => void handleCreateMilestone(e)} className="space-y-4 font-sans">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Code</label>
                <input
                  type="text"
                  placeholder="e.g. MONTHLY_100_TASKS"
                  required
                  value={newMilestoneCode}
                  onChange={(e) => setNewMilestoneCode(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Title</label>
                <input
                  type="text"
                  placeholder="e.g. Complete 100 tasks this month"
                  required
                  value={newMilestoneTitle}
                  onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Description</label>
                <textarea
                  rows={2}
                  value={newMilestoneDesc}
                  onChange={(e) => setNewMilestoneDesc(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Metric</label>
                <select
                  value={newMilestoneMetric}
                  onChange={(e) => setNewMilestoneMetric(e.target.value as MilestoneMetric)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  {MILESTONE_METRIC_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-sm">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    {newMilestoneMetric === 'EARNINGS_KOBO_MONTH' ? 'Target (NGN)' : 'Target (count)'}
                  </label>
                  <input
                    type="number"
                    required
                    value={newMilestoneTarget}
                    onChange={(e) => setNewMilestoneTarget(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">Reward Cash Payout (NGN)</label>
                  <input
                    type="number"
                    required
                    value={newMilestoneRewardNaira}
                    onChange={(e) => setNewMilestoneRewardNaira(e.target.value)}
                    className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono text-amber-500 font-bold"
                  />
                </div>
              </div>

              {milestoneCreatorError && (
                <div className="text-sm text-rose-500 font-semibold">{milestoneCreatorError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsMilestoneCreatorOpen(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={milestoneCreatorSaving}
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
                >
                  {milestoneCreatorSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Create Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
