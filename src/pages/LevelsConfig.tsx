import React, { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  Loader2,
  Zap
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface LevelsConfigProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function LevelsConfig({
  onAddAuditLog
}: LevelsConfigProps) {
  const [rewardSettings, setRewardSettings] = useState<Record<string, SettingEntry>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // XP Level Thresholds (reward.level_thresholds) — thresholds[i] is the xp_total needed to reach level i+1.
  const [thresholds, setThresholds] = useState<number[]>([]);
  const [thresholdsSaving, setThresholdsSaving] = useState(false);
  const [thresholdsSaved, setThresholdsSaved] = useState(false);
  const [thresholdsError, setThresholdsError] = useState<string | null>(null);

  // XP earning rules (reward.xp_per_task_base / reward.xp_per_reward_divisor_kobo / reward.admin_xp_grant_max)
  const [xpPerTaskBase, setXpPerTaskBase] = useState('10');
  const [nairaPerBonusXp, setNairaPerBonusXp] = useState('100');
  const [adminXpGrantMax, setAdminXpGrantMax] = useState('1000');
  const [rulesSaving, setRulesSaving] = useState(false);
  const [rulesSaved, setRulesSaved] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);

  useEffect(() => {
    settingsApi
      .getRewardsConfig()
      .then((rows) => {
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setRewardSettings(byKey);

        const rawThresholds = byKey['reward.level_thresholds']?.value;
        setThresholds(Array.isArray(rawThresholds) ? rawThresholds.map(Number) : [0]);
        setXpPerTaskBase(String(byKey['reward.xp_per_task_base']?.value ?? 10));
        setNairaPerBonusXp(String(Number(byKey['reward.xp_per_reward_divisor_kobo']?.value ?? 10_000) / 100));
        setAdminXpGrantMax(String(byKey['reward.admin_xp_grant_max']?.value ?? 1000));
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Failed to load reward configuration.'))
      .finally(() => setLoading(false));
  }, []);

  const handleThresholdChange = (index: number, value: number) => {
    const updated = [...thresholds];
    updated[index] = value;
    setThresholds(updated);
  };

  const handleAddLevel = () => {
    const last = thresholds[thresholds.length - 1] ?? 0;
    setThresholds([...thresholds, last + 1000]);
  };

  const handleRemoveLevel = (index: number) => {
    if (thresholds.length <= 1) return;
    setThresholds(thresholds.filter((_, i) => i !== index));
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    setThresholdsError(null);

    const sorted = [...thresholds].every((t, i) => i === 0 || t > thresholds[i - 1]);
    if (!sorted) {
      setThresholdsError('Each level\'s XP threshold must be strictly greater than the previous level\'s.');
      return;
    }

    setThresholdsSaving(true);
    try {
      const updated = await settingsApi.updateSetting(
        'reward.level_thresholds',
        thresholds,
        rewardSettings['reward.level_thresholds']?.updated_at,
        'array'
      );
      setRewardSettings((prev) => ({ ...prev, [updated.key]: updated }));
      setThresholdsSaved(true);
      setTimeout(() => setThresholdsSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update Level Thresholds',
        details: `Set reward.level_thresholds to [${thresholds.join(', ')}]`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setThresholdsError(err instanceof ApiError ? err.message : 'Failed to update level thresholds.');
    } finally {
      setThresholdsSaving(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setRulesError(null);
    setRulesSaving(true);

    try {
      const updates: Array<[string, number]> = [
        ['reward.xp_per_task_base', Math.max(0, parseInt(xpPerTaskBase || '0', 10))],
        ['reward.xp_per_reward_divisor_kobo', Math.max(1, Math.round(parseFloat(nairaPerBonusXp || '0') * 100))],
        ['reward.admin_xp_grant_max', Math.max(1, parseInt(adminXpGrantMax || '0', 10))],
      ];

      const results = await Promise.all(
        updates.map(([key, value]) =>
          settingsApi.updateSetting(key, value, rewardSettings[key]?.updated_at, 'integer')
        )
      );

      setRewardSettings((prev) => {
        const next = { ...prev };
        results.forEach((row) => {
          next[row.key] = row;
        });
        return next;
      });

      setRulesSaved(true);
      setTimeout(() => setRulesSaved(false), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update XP Earning Rules',
        details: `xp_per_task_base=${xpPerTaskBase}, naira_per_bonus_xp=${nairaPerBonusXp}, admin_xp_grant_max=${adminXpGrantMax}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success'
      });
    } catch (err) {
      setRulesError(err instanceof ApiError ? err.message : 'Failed to update XP earning rules.');
    } finally {
      setRulesSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">XP Level Thresholds Setup</h1>
          <p className="text-sm text-muted-foreground">Adjust the XP required to reach each level and tune how workers earn XP. Levels have no per-tier payout multiplier or unlockable perks — leveling only changes the XP boundary itself.</p>
        </div>
      </div>

      {loading ? (
        <div className="bg-card rounded-2xl shadow-sm p-8 flex items-center justify-center text-muted-foreground gap-2">
          <Loader2 className="size-4 animate-spin" /> Loading reward configuration…
        </div>
      ) : loadError ? (
        <div className="bg-card rounded-2xl shadow-sm p-8 text-sm text-rose-500 font-semibold">{loadError}</div>
      ) : (
        <>
          {/* Levels Table */}
          <form onSubmit={handleSaveThresholds} className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-3xl">
            <div className="p-4 flex justify-between items-center bg-muted/20">
              <h2 className="text-sm font-semibold text-foreground">Level XP Thresholds</h2>
              <button
                type="submit"
                disabled={thresholdsSaving}
                className="bg-primary hover:bg-primary/95 disabled:opacity-60 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {thresholdsSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Save Thresholds
              </button>
            </div>

            {thresholdsSaved && (
              <div className="px-4 pt-3 text-sm text-emerald-600 font-semibold">Level thresholds saved successfully!</div>
            )}
            {thresholdsError && (
              <div className="px-4 pt-3 text-sm text-rose-500 font-semibold">{thresholdsError}</div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4 w-24">Level Tier</th>
                    <th className="p-4">XP Requirement Threshold</th>
                    <th className="p-4 text-center w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {thresholds.map((threshold, idx) => (
                    <tr key={idx} className="hover:bg-muted/10 transition-all font-sans">
                      <td className="p-4">
                        <span className="bg-primary/10 text-primary border border-primary/20 font-bold px-2 py-0.5 rounded">
                          Lvl {idx + 1}
                        </span>
                      </td>
                      <td className="p-4 font-mono">
                        <input
                          type="number"
                          value={threshold}
                          onChange={(e) => handleThresholdChange(idx, parseInt(e.target.value || '0', 10))}
                          className="border-none rounded px-2 py-1 bg-muted/40 text-foreground w-32 text-center focus:outline-none focus:ring-2 focus:ring-primary/45"
                        />
                        <span className="ml-2 text-xs text-muted-foreground">XP</span>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLevel(idx)}
                          disabled={thresholds.length <= 1}
                          className="text-muted-foreground hover:text-rose-500 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                          title="Remove level"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 bg-muted/10">
              <button
                type="button"
                onClick={handleAddLevel}
                className="text-sm font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus className="size-4" /> Add Level
              </button>
            </div>
          </form>

          {/* XP earning rules */}
          <form onSubmit={handleSaveRules} className="bg-card rounded-2xl p-6 shadow-sm max-w-3xl space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Zap className="size-4 text-amber-500 fill-amber-500" />
                XP Earning Rules
              </h2>
              <button
                type="submit"
                disabled={rulesSaving}
                className="bg-primary hover:bg-primary/95 disabled:opacity-60 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {rulesSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Save Rules
              </button>
            </div>

            {rulesSaved && (
              <div className="text-sm text-emerald-600 font-semibold">XP earning rules saved successfully!</div>
            )}
            {rulesError && (
              <div className="text-sm text-rose-500 font-semibold">{rulesError}</div>
            )}

            <p className="text-sm text-muted-foreground">
              A worker earns <code className="bg-muted/40 px-1 rounded font-mono">base XP + floor(reward ÷ naira-per-bonus-XP)</code> for each approved task submission.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Base XP per task</label>
                <input
                  type="number"
                  min="0"
                  value={xpPerTaskBase}
                  onChange={(e) => setXpPerTaskBase(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">₦ per +1 bonus XP</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={nairaPerBonusXp}
                  onChange={(e) => setNairaPerBonusXp(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Max XP per manual grant</label>
                <input
                  type="number"
                  min="1"
                  value={adminXpGrantMax}
                  onChange={(e) => setAdminXpGrantMax(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
