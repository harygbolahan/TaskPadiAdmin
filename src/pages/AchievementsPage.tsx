import React, { useEffect, useState, useMemo } from 'react';
import {
  Award,
  Plus,
  Zap,
  Loader2,
  X,
  LayoutGrid,
  List,
  Target,
  Sparkles,
  Search,
  Edit2,
  Ban
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function AchievementsPage({ onAddAuditLog }: AchievementsPageProps) {
  const [activeTab, setActiveTab] = useState<'Badges' | 'Milestones'>('Badges');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchTerm, setSearchTerm] = useState('');

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [achievementsLoading, setAchievementsLoading] = useState(true);
  const [achievementsError, setAchievementsError] = useState('');

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(true);
  const [milestonesError, setMilestonesError] = useState('');


  useEffect(() => {
    let cancelled = false;
    achievementsApi
      .list()
      .then((data) => {
        if (!cancelled) setAchievements(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setAchievementsError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setAchievementsLoading(false);
      });

    milestonesApi
      .list()
      .then((data) => {
        if (!cancelled) setMilestones(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setMilestonesError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setMilestonesLoading(false);
      });

    return () => {
      cancelled = true;
    };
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

  // Badge edit modal
  const [editingBadge, setEditingBadge] = useState<Achievement | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editThreshold, setEditThreshold] = useState('0');
  const [editXpValue, setEditXpValue] = useState('0');
  const [editBonusNaira, setEditBonusNaira] = useState('0');
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [badgeActionBusyUuid, setBadgeActionBusyUuid] = useState<string | null>(null);

  // Milestone edit modal
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const [editMilestoneTitle, setEditMilestoneTitle] = useState('');
  const [editMilestoneDesc, setEditMilestoneDesc] = useState('');
  const [editMilestoneTarget, setEditMilestoneTarget] = useState('0');
  const [editMilestoneRewardNaira, setEditMilestoneRewardNaira] = useState('0');
  const [milestoneEditError, setMilestoneEditError] = useState('');
  const [milestoneEditSaving, setMilestoneEditSaving] = useState(false);
  const [milestoneActionBusyUuid, setMilestoneActionBusyUuid] = useState<string | null>(null);

  function openEditBadge(badge: Achievement) {
    setEditingBadge(badge);
    setEditName(badge.name);
    setEditDesc(badge.description ?? '');
    setEditThreshold(String(badge.threshold));
    setEditXpValue(String(badge.xp_reward));
    setEditBonusNaira(String(badge.bonus_reward_kobo / 100));
    setEditError('');
  }

  async function handleUpdateBadge(e: React.FormEvent) {
    e.preventDefault();
    setEditError('');
    if (!editingBadge) return;

    const threshold = parseInt(editThreshold, 10);
    if (isNaN(threshold) || threshold <= 0) return setEditError('Threshold must be positive');
    const xp = parseInt(editXpValue, 10);
    if (isNaN(xp) || xp < 0) return setEditError('XP reward must be zero or positive');
    const bonusNaira = parseFloat(editBonusNaira);

    setEditSaving(true);
    try {
      await achievementsApi.update(editingBadge.uuid, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        threshold,
        xp_reward: xp,
        bonus_reward_kobo: isNaN(bonusNaira) ? 0 : Math.round(bonusNaira * 100),
      });
      setAchievements((prev) =>
        prev.map((a) =>
          a.uuid === editingBadge.uuid
            ? { ...a, name: editName.trim(), description: editDesc.trim(), threshold, xp_reward: xp, bonus_reward_kobo: isNaN(bonusNaira) ? 0 : Math.round(bonusNaira * 100) }
            : a
        )
      );
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Update Badge Achievement',
        details: `Updated badge "${editName.trim()}" (${editingBadge.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      setEditingBadge(null);
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDeactivateBadge(badge: Achievement) {
    setBadgeActionBusyUuid(badge.uuid);
    try {
      await achievementsApi.deactivate(badge.uuid);
      setAchievements((prev) => prev.map((a) => (a.uuid === badge.uuid ? { ...a, is_active: false } : a)));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Deactivate Badge Achievement',
        details: `Deactivated badge "${badge.name}" (${badge.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    } catch (err) {
      setAchievementsError(errorMessage(err));
    } finally {
      setBadgeActionBusyUuid(null);
    }
  }

  function openEditMilestone(milestone: Milestone) {
    setEditingMilestone(milestone);
    setEditMilestoneTitle(milestone.title);
    setEditMilestoneDesc(milestone.description ?? '');
    setEditMilestoneTarget(String(milestone.target_value ?? milestone.target ?? 0));
    setEditMilestoneRewardNaira(String(milestone.reward_kobo / 100));
    setMilestoneEditError('');
  }

  async function handleUpdateMilestone(e: React.FormEvent) {
    e.preventDefault();
    setMilestoneEditError('');
    if (!editingMilestone) return;

    const target = parseInt(editMilestoneTarget, 10);
    if (isNaN(target) || target <= 0) return setMilestoneEditError('Target goal must be positive');
    const rewardNaira = parseFloat(editMilestoneRewardNaira);
    if (isNaN(rewardNaira) || rewardNaira <= 0) return setMilestoneEditError('Reward amount must be positive');

    setMilestoneEditSaving(true);
    try {
      await milestonesApi.update(editingMilestone.uuid, {
        title: editMilestoneTitle.trim(),
        description: editMilestoneDesc.trim() || undefined,
        target,
        reward_kobo: Math.round(rewardNaira * 100),
      });
      setMilestones((prev) =>
        prev.map((m) =>
          m.uuid === editingMilestone.uuid
            ? { ...m, title: editMilestoneTitle.trim(), description: editMilestoneDesc.trim(), target, target_value: target, reward_kobo: Math.round(rewardNaira * 100) }
            : m
        )
      );
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Update Monthly Milestone',
        details: `Updated milestone "${editMilestoneTitle.trim()}" (${editingMilestone.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      setEditingMilestone(null);
    } catch (err) {
      setMilestoneEditError(errorMessage(err));
    } finally {
      setMilestoneEditSaving(false);
    }
  }

  async function handleDeactivateMilestone(milestone: Milestone) {
    setMilestoneActionBusyUuid(milestone.uuid);
    try {
      await milestonesApi.deactivate(milestone.uuid);
      setMilestones((prev) => prev.map((m) => (m.uuid === milestone.uuid ? { ...m, is_active: false } : m)));
      onAddAuditLog({
        id: generateAuditId(),
        action: 'Deactivate Monthly Milestone',
        details: `Deactivated milestone "${milestone.title}" (${milestone.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    } catch (err) {
      setMilestonesError(errorMessage(err));
    } finally {
      setMilestoneActionBusyUuid(null);
    }
  }

  const handleCreateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newCode.trim()) return setCreatorError('Badge code is required');
    if (!newName.trim()) return setCreatorError('Badge name is required');

    const threshold = parseInt(newThreshold, 10);
    if (isNaN(threshold) || threshold <= 0) return setCreatorError('Threshold must be positive');

    const xp = parseInt(newXpValue, 10);
    if (isNaN(xp) || xp < 0) return setCreatorError('XP Reward must be zero or positive');

    const bonusNaira = parseFloat(newBonusKobo);
    const bonusKobo = isNaN(bonusNaira) ? 0 : Math.round(bonusNaira * 100);

    setCreatorSaving(true);
    try {
      const created = await achievementsApi.create({
        code: newCode.trim(),
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        metric: newMetric,
        threshold,
        xp_reward: xp,
        bonus_reward_kobo: bonusKobo,
      });

      setAchievements((prev) => [created, ...prev]);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Create Badge Achievement',
        details: `Created badge "${created.name}" (${created.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });

      setIsCreatorOpen(false);
      setNewCode('');
      setNewName('');
      setNewDesc('');
    } catch (err) {
      setCreatorError(errorMessage(err));
    } finally {
      setCreatorSaving(false);
    }
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setMilestoneCreatorError('');

    if (!newMilestoneCode.trim()) return setMilestoneCreatorError('Milestone code is required');
    if (!newMilestoneTitle.trim()) return setMilestoneCreatorError('Milestone title is required');

    const target = parseInt(newMilestoneTarget, 10);
    if (isNaN(target) || target <= 0) return setMilestoneCreatorError('Target value must be positive');

    const rewardNaira = parseFloat(newMilestoneRewardNaira);
    if (isNaN(rewardNaira) || rewardNaira <= 0) return setMilestoneCreatorError('Reward amount in Naira must be positive');

    setMilestoneCreatorSaving(true);
    try {
      const created = await milestonesApi.create({
        code: newMilestoneCode.trim(),
        title: newMilestoneTitle.trim(),
        description: newMilestoneDesc.trim() || undefined,
        metric: newMilestoneMetric,
        target: target,
        target_value: target,
        reward_kobo: Math.round(rewardNaira * 100),
      });

      setMilestones((prev) => [created, ...prev]);
      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Create Monthly Milestone',
        details: `Created milestone "${created.title}" (${created.code})`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });

      setIsMilestoneCreatorOpen(false);
      setNewMilestoneCode('');
      setNewMilestoneTitle('');
      setNewMilestoneDesc('');
    } catch (err) {
      setMilestoneCreatorError(errorMessage(err));
    } finally {
      setMilestoneCreatorSaving(false);
    }
  };

  const filteredBadges = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return achievements.filter(
      (a) => a.name.toLowerCase().includes(term) || a.code.toLowerCase().includes(term) || a.metric.toLowerCase().includes(term)
    );
  }, [achievements, searchTerm]);

  const filteredMilestones = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return milestones.filter(
      (m) => m.title.toLowerCase().includes(term) || m.code.toLowerCase().includes(term) || m.metric.toLowerCase().includes(term)
    );
  }, [milestones, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const totalBadges = achievements.length;
    const totalMilestones = milestones.length;
    const activeBadges = achievements.filter((a) => a.is_active).length;
    const activeMilestones = milestones.filter((m) => m.is_active).length;
    return { totalBadges, totalMilestones, activeBadges, activeMilestones };
  }, [achievements, milestones]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Achievements & Monthly Milestones
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20">
              {metrics.totalBadges} Badges • {metrics.totalMilestones} Milestones
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure unlockable achievement badges, target metrics, XP rewards, and monthly milestone pools.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {activeTab === 'Badges' ? (
            <button
              onClick={() => setIsCreatorOpen(true)}
              className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
            >
              <Plus className="size-4" />
              Create Badge
            </button>
          ) : (
            <button
              onClick={() => setIsMilestoneCreatorOpen(true)}
              className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
            >
              <Plus className="size-4" />
              Create Milestone
            </button>
          )}

          {/* View Switcher */}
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Award className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Active Badges</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 leading-tight">
              {metrics.activeBadges} / {metrics.totalBadges}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Target className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Monthly Milestones</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              {metrics.activeMilestones} / {metrics.totalMilestones}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Zap className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Reward System</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              XP + Cash
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Total Rewards</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">Gamified</span>
          </div>
        </div>
      </div>

      {/* Filter and Tab Navigation Bar */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Main Tab Switcher */}
          <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('Badges')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'Badges' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Award className="size-4 text-amber-500" />
              Achievement Badges ({achievements.length})
            </button>
            <button
              onClick={() => setActiveTab('Milestones')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'Milestones' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Target className="size-4 text-blue-500" />
              Monthly Milestones ({milestones.length})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={activeTab === 'Badges' ? 'Search badges...' : 'Search milestones...'}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Directory Contents */}
      {activeTab === 'Badges' ? (
        achievementsLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="size-8 animate-spin text-primary" />
            <span className="text-sm font-medium text-muted-foreground">Loading achievement badges...</span>
          </div>
        ) : achievementsError ? (
          <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{achievementsError}</div>
        ) : viewMode === 'cards' ? (
          /* Badges Cards Grid */
          <AnimatePresence mode="popLayout">
            <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {filteredBadges.length === 0 ? (
                <div className="col-span-full py-16 text-center bg-card rounded-2xl border border-border/40 text-muted-foreground text-sm">
                  No achievement badges found.
                </div>
              ) : (
                filteredBadges.map((badge) => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    key={badge.uuid}
                    className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="size-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-base flex items-center justify-center shrink-0 border border-amber-500/20">
                            <Award className="size-5" />
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                              #{badge.code}
                            </span>
                            <h3 className="font-heading font-bold text-base text-foreground leading-snug">{badge.name}</h3>
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                            badge.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50'
                          }`}
                        >
                          {badge.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </div>

                      {badge.description && <p className="text-xs text-muted-foreground line-clamp-2">{badge.description}</p>}

                      <div className="bg-muted/20 p-3 rounded-xl space-y-1.5 text-xs font-mono">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Target Metric</span>
                          <span className="font-bold text-foreground">{badge.metric}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Threshold</span>
                          <span className="font-bold text-foreground">{badge.threshold.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">XP Reward</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">+{badge.xp_reward} XP</span>
                        </div>
                        {badge.bonus_reward_kobo > 0 && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Cash Bonus</span>
                            <span className="font-bold text-amber-600">₦{(badge.bonus_reward_kobo / 100).toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-1.5 justify-end border-t border-border/30 pt-3">
                      <button
                        onClick={() => openEditBadge(badge)}
                        className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                        title="Edit badge"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                      {badge.is_active && (
                        <button
                          onClick={() => void handleDeactivateBadge(badge)}
                          disabled={badgeActionBusyUuid === badge.uuid}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                          title="Deactivate badge"
                        >
                          {badgeActionBusyUuid === badge.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          /* Badges Table */
          <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4">Badge Name</th>
                    <th className="p-4">Code</th>
                    <th className="p-4">Metric</th>
                    <th className="p-4 text-center">Threshold</th>
                    <th className="p-4 text-center">XP Reward</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                  {filteredBadges.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-12 text-center text-muted-foreground">
                        No achievement badges found.
                      </td>
                    </tr>
                  ) : (
                    filteredBadges.map((badge) => (
                      <tr key={badge.uuid} className="hover:bg-muted/30 transition-all">
                        <td className="p-4 font-bold text-foreground">{badge.name}</td>
                        <td className="p-4 font-mono font-bold text-primary text-xs">{badge.code}</td>
                        <td className="p-4 font-mono text-muted-foreground">{badge.metric}</td>
                        <td className="p-4 text-center font-mono font-bold text-foreground">{badge.threshold.toLocaleString()}</td>
                        <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          +{badge.xp_reward} XP
                        </td>
                        <td className="p-4 text-center">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              badge.is_active
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                            }`}
                          >
                            {badge.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex gap-1 justify-center">
                            <button
                              onClick={() => openEditBadge(badge)}
                              className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                              title="Edit badge"
                            >
                              <Edit2 className="size-3.5" />
                            </button>
                            {badge.is_active && (
                              <button
                                onClick={() => void handleDeactivateBadge(badge)}
                                disabled={badgeActionBusyUuid === badge.uuid}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                                title="Deactivate badge"
                              >
                                {badgeActionBusyUuid === badge.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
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
        )
      ) : milestonesLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading monthly milestones...</span>
        </div>
      ) : milestonesError ? (
        <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl text-sm font-semibold">{milestonesError}</div>
      ) : viewMode === 'cards' ? (
        /* Milestones Cards Grid */
        <AnimatePresence mode="popLayout">
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredMilestones.length === 0 ? (
              <div className="col-span-full py-16 text-center bg-card rounded-2xl border border-border/40 text-muted-foreground text-sm">
                No monthly milestones found.
              </div>
            ) : (
              filteredMilestones.map((m) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -10 }}
                  key={m.uuid}
                  className="bg-card rounded-2xl shadow-sm hover:shadow-md transition-all border border-border/40 p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold text-base flex items-center justify-center shrink-0 border border-blue-500/20">
                          <Target className="size-5" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider block font-mono">
                            #{m.code}
                          </span>
                          <h3 className="font-heading font-bold text-base text-foreground leading-snug">{m.title}</h3>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          m.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/50'
                        }`}
                      >
                        {m.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </div>

                    {m.description && <p className="text-xs text-muted-foreground line-clamp-2">{m.description}</p>}

                    <div className="bg-muted/20 p-3 rounded-xl space-y-1.5 text-xs font-mono">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Target Metric</span>
                        <span className="font-bold text-foreground">{m.metric}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Target Goal</span>
                        <span className="font-bold text-foreground">{(m.target_value ?? m.target ?? 0).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Reward Pool</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {typeof m.reward_amount === 'object' ? m.reward_amount?.formatted : m.reward_amount ?? (m.reward_kobo ? `₦${m.reward_kobo / 100}` : '—')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5 justify-end border-t border-border/30 pt-3">
                    <button
                      onClick={() => openEditMilestone(m)}
                      className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                      title="Edit milestone"
                    >
                      <Edit2 className="size-3.5" />
                    </button>
                    {m.is_active && (
                      <button
                        onClick={() => void handleDeactivateMilestone(m)}
                        disabled={milestoneActionBusyUuid === m.uuid}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                        title="Deactivate milestone"
                      >
                        {milestoneActionBusyUuid === m.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
                      </button>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        /* Milestones Table */
        <div className="bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border/40 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4">Milestone Title</th>
                  <th className="p-4">Code</th>
                  <th className="p-4">Metric</th>
                  <th className="p-4 text-center">Target Goal</th>
                  <th className="p-4 text-center">Reward Amount</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                {filteredMilestones.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-muted-foreground">
                      No monthly milestones found.
                    </td>
                  </tr>
                ) : (
                  filteredMilestones.map((m) => (
                    <tr key={m.uuid} className="hover:bg-muted/30 transition-all">
                      <td className="p-4 font-bold text-foreground">{m.title}</td>
                      <td className="p-4 font-mono font-bold text-primary text-xs">{m.code}</td>
                      <td className="p-4 font-mono text-muted-foreground">{m.metric}</td>
                      <td className="p-4 text-center font-mono font-bold text-foreground">{(m.target_value ?? m.target ?? 0).toLocaleString()}</td>
                      <td className="p-4 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {typeof m.reward_amount === 'object' ? m.reward_amount?.formatted : m.reward_amount ?? (m.reward_kobo ? `₦${m.reward_kobo / 100}` : '—')}
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            m.is_active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                          }`}
                        >
                          {m.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex gap-1 justify-center">
                          <button
                            onClick={() => openEditMilestone(m)}
                            className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-all cursor-pointer border-none"
                            title="Edit milestone"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                          {m.is_active && (
                            <button
                              onClick={() => void handleDeactivateMilestone(m)}
                              disabled={milestoneActionBusyUuid === m.uuid}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-all cursor-pointer border-none disabled:opacity-40"
                              title="Deactivate milestone"
                            >
                              {milestoneActionBusyUuid === m.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Ban className="size-3.5" />}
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
      )}

      {/* Badge Creator Modal */}
      <AnimatePresence>
        {isCreatorOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsCreatorOpen(false)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-lg w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Create Achievement Badge</h3>
                <button
                  onClick={() => setIsCreatorOpen(false)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateBadge} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Badge Code</label>
                    <input
                      type="text"
                      placeholder="e.g. TASK_MASTER_100"
                      value={newCode}
                      onChange={(e) => setNewCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Badge Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Task Master"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Brief description of how to unlock this badge..."
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Metric Rule</label>
                  <select
                    value={newMetric}
                    onChange={(e) => setNewMetric(e.target.value as AchievementMetric)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer"
                  >
                    {METRIC_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-muted/20 p-3.5 rounded-2xl border border-border/30">
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Threshold</label>
                    <input
                      type="number"
                      value={newThreshold}
                      onChange={(e) => setNewThreshold(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">XP Reward</label>
                    <input
                      type="number"
                      value={newXpValue}
                      onChange={(e) => setNewXpValue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Cash Bonus (₦)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={newBonusKobo}
                      onChange={(e) => setNewBonusKobo(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {creatorError && <div className="text-xs font-bold text-rose-500">{creatorError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreatorOpen(false)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatorSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {creatorSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Save Badge
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Milestone Creator Modal */}
      <AnimatePresence>
        {isMilestoneCreatorOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setIsMilestoneCreatorOpen(false)}
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-lg w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Create Monthly Milestone</h3>
                <button
                  onClick={() => setIsMilestoneCreatorOpen(false)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateMilestone} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Code</label>
                    <input
                      type="text"
                      placeholder="e.g. MONTHLY_50_TASKS"
                      value={newMilestoneCode}
                      onChange={(e) => setNewMilestoneCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Monthly Task Sprint"
                      value={newMilestoneTitle}
                      onChange={(e) => setNewMilestoneTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                  <textarea
                    rows={2}
                    placeholder="Milestone instructions..."
                    value={newMilestoneDesc}
                    onChange={(e) => setNewMilestoneDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Metric</label>
                  <select
                    value={newMilestoneMetric}
                    onChange={(e) => setNewMilestoneMetric(e.target.value as MilestoneMetric)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none cursor-pointer"
                  >
                    {MILESTONE_METRIC_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-muted/20 p-3.5 rounded-2xl border border-border/30">
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Target Goal</label>
                    <input
                      type="number"
                      value={newMilestoneTarget}
                      onChange={(e) => setNewMilestoneTarget(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Reward Pool (₦)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={newMilestoneRewardNaira}
                      onChange={(e) => setNewMilestoneRewardNaira(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {milestoneCreatorError && <div className="text-xs font-bold text-rose-500">{milestoneCreatorError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsMilestoneCreatorOpen(false)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={milestoneCreatorSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {milestoneCreatorSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Save Milestone
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Badge Edit Modal */}
      <AnimatePresence>
        {editingBadge && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setEditingBadge(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-lg w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Edit Badge — {editingBadge.code}</h3>
                <button onClick={() => setEditingBadge(null)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateBadge} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Badge Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3 bg-muted/20 p-3.5 rounded-2xl border border-border/30">
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Threshold</label>
                    <input
                      type="number"
                      value={editThreshold}
                      onChange={(e) => setEditThreshold(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">XP Reward</label>
                    <input
                      type="number"
                      value={editXpValue}
                      onChange={(e) => setEditXpValue(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Cash Bonus (₦)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editBonusNaira}
                      onChange={(e) => setEditBonusNaira(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {editError && <div className="text-xs font-bold text-rose-500">{editError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingBadge(null)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {editSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Milestone Edit Modal */}
      <AnimatePresence>
        {editingMilestone && (
          <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setEditingMilestone(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-card rounded-2xl p-6 shadow-2xl max-w-lg w-full border border-border/40 space-y-4 z-10"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-base text-foreground">Edit Milestone — {editingMilestone.code}</h3>
                <button onClick={() => setEditingMilestone(null)} className="p-1 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer">
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateMilestone} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Title</label>
                  <input
                    type="text"
                    value={editMilestoneTitle}
                    onChange={(e) => setEditMilestoneTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground uppercase block mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editMilestoneDesc}
                    onChange={(e) => setEditMilestoneDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 bg-muted/20 p-3.5 rounded-2xl border border-border/30">
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Target Goal</label>
                    <input
                      type="number"
                      value={editMilestoneTarget}
                      onChange={(e) => setEditMilestoneTarget(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Reward Pool (₦)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editMilestoneRewardNaira}
                      onChange={(e) => setEditMilestoneRewardNaira(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                    />
                  </div>
                </div>

                {milestoneEditError && <div className="text-xs font-bold text-rose-500">{milestoneEditError}</div>}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingMilestone(null)}
                    className="flex-1 bg-muted hover:bg-muted/80 text-foreground text-xs font-bold py-2.5 rounded-xl border-none cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={milestoneEditSaving}
                    className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold py-2.5 rounded-xl shadow-xs border-none cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    {milestoneEditSaving && <Loader2 className="size-3.5 animate-spin" />}
                    Save Changes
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
