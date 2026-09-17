import { useEffect, useState, useMemo } from 'react';
import {
  Settings as SettingsIcon,
  Check,
  Loader2,
  CreditCard,
  CheckCircle2,
  Globe,
  Lock,
  Power,
  KeyRound,
  Layers,
  Bolt,
  Sparkles
} from 'lucide-react';
import type { AuditLog } from '../types/admin';
import { settingsApi, type SettingEntry, type KillSwitch } from '@/lib/api/settings';
import { ApiError } from '@/lib/apiClient';

interface SettingsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

function generateAuditId(): string {
  return `AUD-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function Settings({ onAddAuditLog }: SettingsProps) {
  const [settings, setSettings] = useState<Record<string, SettingEntry>>({});
  const [killSwitches, setKillSwitches] = useState<KillSwitch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'General' | 'Payouts' | 'KillSwitches' | 'AiApproval'>('General');

  // Form states
  const [minWithdrawal, setMinWithdrawal] = useState('1000');
  const [maxWithdrawal, setMaxWithdrawal] = useState('500000');

  // PocketFi credentials — inputs always start blank; typing a value + Save
  // replaces it. The stored secret is never round-tripped to the browser.
  const [pocketfiSecretKeyInput, setPocketfiSecretKeyInput] = useState('');
  const [pocketfiWebhookSecretInput, setPocketfiWebhookSecretInput] = useState('');

  // Withdrawal fee tiers — fixed 3-tier flat schedule (₦ amounts, editable).
  const [feeTierBelow5k, setFeeTierBelow5k] = useState('50');
  const [feeTier5kTo10k, setFeeTier5kTo10k] = useState('50');
  const [feeTierAbove10k, setFeeTierAbove10k] = useState('50');

  // AI Automated Task Approval Engine.
  const [aiConfidenceThreshold, setAiConfidenceThreshold] = useState('90');
  const [aiMaxRewardNaira, setAiMaxRewardNaira] = useState('0');
  const [aiRejectConfidenceThreshold, setAiRejectConfidenceThreshold] = useState('95');
  const [aiEvaluationDelayMinutes, setAiEvaluationDelayMinutes] = useState('0');

  // Shared Groq/Gemini provider keys — used by both the Support chat bot and
  // the AI Task Approval Engine. Same blank-input-until-typed pattern as the
  // PocketFi credentials above.
  const [groqApiKeyInput, setGroqApiKeyInput] = useState('');
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState('');

  useEffect(() => {
    Promise.all([
      settingsApi.getRewardsConfig(),
      settingsApi.getReferralCommissionSettings(),
      settingsApi.getKillSwitches(),
      settingsApi.getPayoutSettings(),
      settingsApi.getAiApprovalSettings(),
      settingsApi.getAiProviderKeys(),
    ])
      .then(([rewards, referral, switches, payouts, aiApproval, aiProviderKeys]) => {
        const rows = [...rewards, ...referral, ...payouts, ...aiApproval, ...aiProviderKeys];
        const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
        setSettings(byKey);
        setKillSwitches(switches);
        if (byKey['withdrawal.min_amount_kobo']) setMinWithdrawal(String(Number(byKey['withdrawal.min_amount_kobo'].value) / 100));
        if (byKey['withdrawal.max_amount_kobo']) setMaxWithdrawal(String(Number(byKey['withdrawal.max_amount_kobo'].value) / 100));
        if (byKey['ai_approval.confidence_threshold']) setAiConfidenceThreshold(String(byKey['ai_approval.confidence_threshold'].value));
        if (byKey['ai_approval.max_reward_kobo']) setAiMaxRewardNaira(String(Number(byKey['ai_approval.max_reward_kobo'].value) / 100));
        if (byKey['ai_approval.reject_confidence_threshold']) setAiRejectConfidenceThreshold(String(byKey['ai_approval.reject_confidence_threshold'].value));
        if (byKey['ai_approval.evaluation_delay_minutes']) setAiEvaluationDelayMinutes(String(byKey['ai_approval.evaluation_delay_minutes'].value));

        const tiers = byKey['withdrawal.fee_tiers']?.value as { max_amount_kobo: number | null; fee_kobo: number }[] | undefined;
        if (tiers && tiers.length === 3) {
          setFeeTierBelow5k(String(tiers[0].fee_kobo / 100));
          setFeeTier5kTo10k(String(tiers[1].fee_kobo / 100));
          setFeeTierAbove10k(String(tiers[2].fee_kobo / 100));
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load system settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleKillSwitch = async (killSwitch: KillSwitch) => {
    setSavingKey(killSwitch.key);
    setError(null);
    try {
      const updated = await settingsApi.updateSetting(killSwitch.key, !killSwitch.value, killSwitch.updated_at);
      setKillSwitches((prev) => prev.map((k) => (k.key === updated.key ? updated : k)));

      onAddAuditLog({
        id: generateAuditId(),
        action: 'Toggle Kill Switch',
        details: `Set ${killSwitch.key} to ${updated.value ? 'ON' : 'OFF'}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Warning',
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to update ${killSwitch.key}`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSetting = async (key: string, value: unknown, type: SettingEntry['value_type']): Promise<boolean> => {
    setSavingKey(key);
    setError(null);
    try {
      const updated = await settingsApi.updateSetting(key, value as import('@/lib/api/settings').SettingValue, settings[key]?.updated_at, type);
      setSettings((prev) => ({ ...prev, [updated.key]: updated }));

      setSavedKey(key);
      setTimeout(() => setSavedKey(null), 3000);

      onAddAuditLog({
        id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
        action: 'Update System Setting',
        details: `Updated ${key} to ${JSON.stringify(value)}`,
        adminName: 'Super Admin',
        timestamp: new Date().toISOString(),
        status: 'Success',
      });
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to update ${key}`);
      return false;
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePayoutLimits = async () => {
    const minOk = await handleSaveSetting('withdrawal.min_amount_kobo', Math.round(parseFloat(minWithdrawal) * 100), 'integer');
    if (!minOk) return;
    await handleSaveSetting('withdrawal.max_amount_kobo', Math.round(parseFloat(maxWithdrawal) * 100), 'integer');
  };

  const handleSaveSecret = async (
    key: 'pocketfi.secret_key' | 'pocketfi.webhook_secret' | 'ai.groq_api_key' | 'ai.gemini_api_key',
    value: string,
    clearInput: () => void
  ) => {
    if (value.trim() === '') return;
    const saved = await handleSaveSetting(key, value.trim(), 'encrypted');
    if (saved) clearInput();
  };

  const handleSaveAiApprovalLimits = async () => {
    const threshold = Math.max(0, Math.min(100, parseInt(aiConfidenceThreshold || '0', 10)));
    const ok = await handleSaveSetting('ai_approval.confidence_threshold', threshold, 'integer');
    if (!ok) return;
    await handleSaveSetting('ai_approval.max_reward_kobo', Math.round(parseFloat(aiMaxRewardNaira || '0') * 100), 'integer');
  };

  const handleSaveAiRejectThreshold = async () => {
    const threshold = Math.max(0, Math.min(100, parseInt(aiRejectConfidenceThreshold || '0', 10)));
    await handleSaveSetting('ai_approval.reject_confidence_threshold', threshold, 'integer');
  };

  const handleSaveAiEvaluationDelay = async () => {
    const minutes = Math.max(0, parseInt(aiEvaluationDelayMinutes || '0', 10));
    await handleSaveSetting('ai_approval.evaluation_delay_minutes', minutes, 'integer');
  };

  const handleSaveFeeTiers = async () => {
    const tiers = [
      { max_amount_kobo: 500_000, fee_kobo: Math.round(parseFloat(feeTierBelow5k || '0') * 100) },
      { max_amount_kobo: 1_000_000, fee_kobo: Math.round(parseFloat(feeTier5kTo10k || '0') * 100) },
      { max_amount_kobo: null, fee_kobo: Math.round(parseFloat(feeTierAbove10k || '0') * 100) },
    ];
    await handleSaveSetting('withdrawal.fee_tiers', tiers, 'array');
  };

  const metrics = useMemo(() => {
    const count = Object.keys(settings).length;
    return { count };
  }, [settings]);

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">
              Global System Settings
            </h1>
            <span className="bg-primary/10 text-primary text-xs font-bold px-2.5 py-1 rounded-full border border-primary/20 flex items-center gap-1">
              <SettingsIcon className="size-3 text-primary" /> {metrics.count} Config Entries
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Calibrate global platform settings, payout thresholds, security verification parameters, and task limits.
          </p>
        </div>
      </div>

      {/* KPI Metric Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Globe className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Environment</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-foreground leading-tight">Production</span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CreditCard className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Min Payout</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 leading-tight">
              ₦{minWithdrawal}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 flex items-center gap-3.5 transition-all hover:shadow-md">
          <div className="size-11 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Lock className="size-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">Security Policy</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight">
              Enforced
            </span>
          </div>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="bg-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border/40 space-y-4">
        <div className="flex bg-muted/40 p-1 rounded-xl text-xs sm:text-sm font-semibold gap-1 overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('General')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'General' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe className="size-4 text-primary" />
            General & Platform
          </button>
          <button
            onClick={() => setActiveTab('Payouts')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'Payouts' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <CreditCard className="size-4 text-emerald-500" />
            Payouts & Gateways
          </button>
          <button
            onClick={() => setActiveTab('KillSwitches')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'KillSwitches' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Power className="size-4 text-rose-500" />
            Kill Switches
          </button>
          <button
            onClick={() => setActiveTab('AiApproval')}
            className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'AiApproval' ? 'bg-card text-foreground shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Sparkles className="size-4 text-violet-500" />
            AI Approval
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200 dark:border-rose-800/40">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-card rounded-2xl border border-border/40 p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-primary" />
          <span className="text-sm font-medium text-muted-foreground">Loading system settings...</span>
        </div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="size-5 text-emerald-500" /> Payout & Withdrawal Limits
                </h2>
                {(savedKey === 'withdrawal.min_amount_kobo' || savedKey === 'withdrawal.max_amount_kobo') && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Minimum Payout Amount (₦)</label>
                  <input
                    type="number"
                    value={minWithdrawal}
                    onChange={(e) => setMinWithdrawal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Minimum amount an earner can request for withdrawal.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Maximum Single Withdrawal (₦)</label>
                  <input
                    type="number"
                    value={maxWithdrawal}
                    onChange={(e) => setMaxWithdrawal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Maximum single payout transaction limit.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'withdrawal.min_amount_kobo' || savingKey === 'withdrawal.max_amount_kobo'}
                  onClick={() => void handleSavePayoutLimits()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {(savingKey === 'withdrawal.min_amount_kobo' || savingKey === 'withdrawal.max_amount_kobo') ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Payout Limits
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <KeyRound className="size-5 text-blue-500" /> PocketFi API Credentials
                </h2>
                {(savedKey === 'pocketfi.secret_key' || savedKey === 'pocketfi.webhook_secret') && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Secret Key</label>
                  <input
                    type="password"
                    value={pocketfiSecretKeyInput}
                    onChange={(e) => setPocketfiSecretKeyInput(e.target.value)}
                    placeholder={settings['pocketfi.secret_key']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    From your PocketFi Developer Portal. Type a new value to replace it — the stored key is never shown here.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Webhook Secret</label>
                  <input
                    type="password"
                    value={pocketfiWebhookSecretInput}
                    onChange={(e) => setPocketfiWebhookSecretInput(e.target.value)}
                    placeholder={settings['pocketfi.webhook_secret']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    PocketFi signs webhooks with your Secret Key — this should normally be the same value as above.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingKey === 'pocketfi.webhook_secret' || pocketfiWebhookSecretInput.trim() === ''}
                  onClick={() => void handleSaveSecret('pocketfi.webhook_secret', pocketfiWebhookSecretInput, () => setPocketfiWebhookSecretInput(''))}
                  className="bg-muted hover:bg-muted/70 text-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'pocketfi.webhook_secret' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Webhook Secret
                </button>
                <button
                  type="button"
                  disabled={savingKey === 'pocketfi.secret_key' || pocketfiSecretKeyInput.trim() === ''}
                  onClick={() => void handleSaveSecret('pocketfi.secret_key', pocketfiSecretKeyInput, () => setPocketfiSecretKeyInput(''))}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'pocketfi.secret_key' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Secret Key
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Layers className="size-5 text-emerald-500" /> Withdrawal Fee Tiers
                </h2>
                {savedKey === 'withdrawal.fee_tiers' && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Flat fee charged per withdrawal, by amount range.</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Below ₦5,000</label>
                  <input
                    type="number"
                    value={feeTierBelow5k}
                    onChange={(e) => setFeeTierBelow5k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">₦5,000 – ₦10,000</label>
                  <input
                    type="number"
                    value={feeTier5kTo10k}
                    onChange={(e) => setFeeTier5kTo10k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Above ₦10,000</label>
                  <input
                    type="number"
                    value={feeTierAbove10k}
                    onChange={(e) => setFeeTierAbove10k(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'withdrawal.fee_tiers'}
                  onClick={() => void handleSaveFeeTiers()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'withdrawal.fee_tiers' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Fee Tiers
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Payouts' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-4">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Bolt className="size-5 text-amber-500" /> Auto-Disburse
                </h2>
              </div>

              <div className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                <div className="min-w-0">
                  <span className="font-bold text-sm text-foreground block">Automatically approve & pay out every withdrawal request</span>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    When off (default), every withdrawal waits for manual admin approval before any money moves. When on, requests
                    are sent to PocketFi immediately with no human review.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSetting('withdrawal.auto_disburse', !(settings['withdrawal.auto_disburse']?.value ?? false), 'boolean')
                  }
                  disabled={savingKey === 'withdrawal.auto_disburse'}
                  className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                    settings['withdrawal.auto_disburse']?.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                  }`}
                  title={settings['withdrawal.auto_disburse']?.value ? 'On — click to turn off' : 'Off — click to turn on'}
                >
                  {savingKey === 'withdrawal.auto_disburse' ? (
                    <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                  ) : (
                    <span
                      className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${
                        settings['withdrawal.auto_disburse']?.value ? 'left-6' : 'left-1'
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'AiApproval' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <KeyRound className="size-5 text-blue-500" /> AI Provider API Keys
                </h2>
                {(savedKey === 'ai.groq_api_key' || savedKey === 'ai.gemini_api_key') && (
                  <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 border border-emerald-200">
                    <CheckCircle2 className="size-3.5" /> Saved
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Shared by the Support chat bot and the AI Task Approval Engine below — set once, used by both.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Groq API Key</label>
                  <input
                    type="password"
                    value={groqApiKeyInput}
                    onChange={(e) => setGroqApiKeyInput(e.target.value)}
                    placeholder={settings['ai.groq_api_key']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">From your Groq console. Type a new value to replace it — the stored key is never shown here.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Gemini API Key</label>
                  <input
                    type="password"
                    value={geminiApiKeyInput}
                    onChange={(e) => setGeminiApiKeyInput(e.target.value)}
                    placeholder={settings['ai.gemini_api_key']?.has_value ? '•••••••••••••••• (configured)' : 'Not set'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">From Google AI Studio. Used as the vision-capable fallback/primary for screenshot proofs.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingKey === 'ai.gemini_api_key' || geminiApiKeyInput.trim() === ''}
                  onClick={() => void handleSaveSecret('ai.gemini_api_key', geminiApiKeyInput, () => setGeminiApiKeyInput(''))}
                  className="bg-muted hover:bg-muted/70 text-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'ai.gemini_api_key' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Gemini Key
                </button>
                <button
                  type="button"
                  disabled={savingKey === 'ai.groq_api_key' || groqApiKeyInput.trim() === ''}
                  onClick={() => void handleSaveSecret('ai.groq_api_key', groqApiKeyInput, () => setGroqApiKeyInput(''))}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'ai.groq_api_key' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save Groq Key
                </button>
              </div>
            </div>
          )}

          {activeTab === 'AiApproval' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="size-5 text-violet-500" /> AI Automated Task Approval Engine
                </h2>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase block">Review Delay Before AI Acts (minutes)</label>
                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                  <input
                    type="number"
                    min={0}
                    value={aiEvaluationDelayMinutes}
                    onChange={(e) => setAiEvaluationDelayMinutes(e.target.value)}
                    className="w-full sm:w-40 px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <button
                    type="button"
                    disabled={savingKey === 'ai_approval.evaluation_delay_minutes'}
                    onClick={() => void handleSaveAiEvaluationDelay()}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40 shrink-0"
                  >
                    {savingKey === 'ai_approval.evaluation_delay_minutes' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                    Save Delay
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Set to 0 (default) for the AI to evaluate a submission immediately on submit. Above 0, both
                  auto-approve and auto-reject wait this many minutes first, giving a human reviewer a chance to act
                  before the AI does — whichever gets there first wins.
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                <div className="min-w-0">
                  <span className="font-bold text-sm text-foreground block">Let AI auto-approve qualifying submissions</span>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    When off (default), every submission waits for a human reviewer. When on, submissions that meet the
                    confidence threshold and reward cap below are approved — and paid — automatically, without a human
                    reviewer. Anything the AI isn't confident about still goes to manual review.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSetting('ai_approval.enabled', !(settings['ai_approval.enabled']?.value ?? false), 'boolean')
                  }
                  disabled={savingKey === 'ai_approval.enabled'}
                  className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                    settings['ai_approval.enabled']?.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                  }`}
                  title={settings['ai_approval.enabled']?.value ? 'On — click to turn off' : 'Off — click to turn on'}
                >
                  {savingKey === 'ai_approval.enabled' ? (
                    <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                  ) : (
                    <span
                      className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${
                        settings['ai_approval.enabled']?.value ? 'left-6' : 'left-1'
                      }`}
                    />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Minimum Confidence to Auto-Approve (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={aiConfidenceThreshold}
                    onChange={(e) => setAiConfidenceThreshold(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Below this confidence, the submission is left for a human reviewer.</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Maximum Task Reward Eligible (₦)</label>
                  <input
                    type="number"
                    value={aiMaxRewardNaira}
                    onChange={(e) => setAiMaxRewardNaira(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Submissions for tasks paying above this are always sent to a human reviewer. Set to 0 for no cap.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'ai_approval.confidence_threshold' || savingKey === 'ai_approval.max_reward_kobo'}
                  onClick={() => void handleSaveAiApprovalLimits()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {(savingKey === 'ai_approval.confidence_threshold' || savingKey === 'ai_approval.max_reward_kobo') ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save AI Approval Limits
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                <div className="min-w-0">
                  <span className="font-bold text-sm text-foreground block">Let AI auto-reject clearly invalid submissions</span>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    Off by default. When on, submissions the AI is highly confident should be rejected are rejected
                    automatically, without a human reviewer — using its own confidence threshold below, separate from
                    the approve one, since a wrongful auto-reject denies a worker pay they may have earned.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleSaveSetting(
                      'ai_approval.auto_reject_enabled',
                      !(settings['ai_approval.auto_reject_enabled']?.value ?? false),
                      'boolean'
                    )
                  }
                  disabled={savingKey === 'ai_approval.auto_reject_enabled'}
                  className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                    settings['ai_approval.auto_reject_enabled']?.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                  }`}
                  title={settings['ai_approval.auto_reject_enabled']?.value ? 'On — click to turn off' : 'Off — click to turn on'}
                >
                  {savingKey === 'ai_approval.auto_reject_enabled' ? (
                    <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                  ) : (
                    <span
                      className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${
                        settings['ai_approval.auto_reject_enabled']?.value ? 'left-6' : 'left-1'
                      }`}
                    />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted-foreground uppercase block">Minimum Confidence to Auto-Reject (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={aiRejectConfidenceThreshold}
                    onChange={(e) => setAiRejectConfidenceThreshold(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-muted/40 text-foreground border-none font-mono font-bold"
                  />
                  <p className="text-[11px] text-muted-foreground">Below this confidence, the submission is left for a human reviewer. The reward cap above also applies.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={savingKey === 'ai_approval.reject_confidence_threshold'}
                  onClick={() => void handleSaveAiRejectThreshold()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs sm:text-sm font-bold px-6 py-2.5 rounded-xl shadow-xs transition-all cursor-pointer border-none flex items-center gap-2 disabled:opacity-40"
                >
                  {savingKey === 'ai_approval.reject_confidence_threshold' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Save AI Reject Threshold
                </button>
              </div>
            </div>
          )}

          {activeTab === 'KillSwitches' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Power className="size-5 text-rose-500" /> Emergency Kill Switches
                </h2>
              </div>
              <p className="text-xs bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 rounded-xl p-3">
                These flip platform-wide behavior immediately — no confirmation dialog. Double-check before toggling.
              </p>

              {killSwitches.length === 0 ? (
                <p className="text-sm text-muted-foreground">No kill switches are configured.</p>
              ) : (
                <div className="space-y-3">
                  {killSwitches.map((ks) => (
                    <div key={ks.key} className="flex items-center justify-between gap-4 bg-muted/20 p-4 rounded-2xl border border-border/30">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-sm text-foreground block">{ks.key}</span>
                        {ks.description && <span className="text-xs text-muted-foreground block mt-0.5">{ks.description}</span>}
                        {ks.updated_at && (
                          <span className="text-[11px] text-muted-foreground/70 block mt-1">
                            Last changed {new Date(ks.updated_at).toLocaleString()}{ks.updated_by ? ` by ${ks.updated_by}` : ''}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleKillSwitch(ks)}
                        disabled={savingKey === ks.key}
                        className={`shrink-0 relative w-12 h-7 rounded-full transition-all cursor-pointer border-none disabled:opacity-50 ${
                          ks.value ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                        }`}
                        title={ks.value ? 'On — click to turn off' : 'Off — click to turn on'}
                      >
                        {savingKey === ks.key ? (
                          <Loader2 className="size-4 animate-spin text-white absolute top-1.5 left-1/2 -translate-x-1/2" />
                        ) : (
                          <span
                            className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${ks.value ? 'left-6' : 'left-1'}`}
                          />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'General' && (
            <div className="bg-card rounded-2xl p-6 sm:p-7 shadow-sm border border-border/40 space-y-6">
              <div className="flex items-center justify-between border-b border-border/30 pb-4">
                <h2 className="text-base font-heading font-bold text-foreground flex items-center gap-2">
                  <Globe className="size-5 text-primary" /> System Environment Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Platform API Version</span>
                  <span className="font-mono font-bold text-sm text-foreground block">v1.4.2-prod</span>
                </div>
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Database Engine</span>
                  <span className="font-mono font-bold text-sm text-foreground block">PostgreSQL 16 Cluster</span>
                </div>
                <div className="bg-muted/20 p-4 rounded-2xl border border-border/30 space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Active Payout Gateway</span>
                  <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 block">PocketFi</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
