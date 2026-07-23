import React, { useState } from 'react';
import { 
  Users, 
  Settings, 
  Trophy, 
  Check, 
  TrendingUp, 
  UserCheck, 
  ArrowUpRight,
  GitMerge
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface ReferralProgramProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface ReferrerItem {
  rank: number;
  workerId: string;
  workerName: string;
  avatar: string;
  totalReferrals: number;
  totalEarnings: number;
}

export default function ReferralProgram({
  onAddAuditLog
}: ReferralProgramProps) {
  const [activeTab, setActiveTab] = useState<'Stats' | 'Settings'>('Stats');

  // Config rules
  const [commissionRate, setCommissionRate] = useState('8');
  const [signupBonus, setSignupBonus] = useState('200');
  const [rulesSaved, setRulesSaved] = useState(false);

  // Top referrers lists
  const [topReferrers, setTopReferrers] = useState<ReferrerItem[]>([
    { rank: 1, workerId: 'WRK-892401', workerName: 'Mabrook Yusuf', avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80', totalReferrals: 142, totalEarnings: 154000 },
    { rank: 2, workerId: 'WRK-749210', workerName: 'Priya Sharma', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80', totalReferrals: 88, totalEarnings: 84000 },
    { rank: 3, workerId: 'WRK-938210', workerName: 'Sarah Jenkins', avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=80&q=80', totalReferrals: 55, totalEarnings: 45000 }
  ]);

  const handleSaveReferralRules = (e: React.FormEvent) => {
    e.preventDefault();
    setRulesSaved(true);
    setTimeout(() => setRulesSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Save Referral Program Settings',
      details: `Updated referral rules: Commission Percentage: ${commissionRate}%, Referee Sign-up Cash: ₦${signupBonus}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Referral Program Hub</h1>
          <p className="text-sm text-muted-foreground">Monitor top referrers logs, adjust commission structures, and configure referee signup bonuses.</p>
        </div>

        <div className="flex bg-card border-none p-0.5 rounded-xl shadow-sm text-sm font-semibold">
          <button
            onClick={() => setActiveTab('Stats')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Stats' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Referrers Leaderboard
          </button>
          <button
            onClick={() => setActiveTab('Settings')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'Settings' 
                ? 'bg-primary text-primary-foreground shadow-sm' 
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Referrals Rules
          </button>
        </div>
      </div>

      {activeTab === 'Stats' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Top Referrers list (Col 8) */}
          <div className="lg:col-span-8 bg-card rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/20">
              <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Trophy className="size-4 text-amber-500" />
                Referrers Ranking
              </h3>
            </div>
            <div className="overflow-x-auto text-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <th className="p-4 w-16 text-center">Rank</th>
                    <th className="p-4">Worker ID / Name</th>
                    <th className="p-4 text-right">Total Referrals Count</th>
                    <th className="p-4 text-right pr-6">Total Commissions Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-sans font-medium text-foreground">
                  {topReferrers.map(ref => (
                    <tr key={ref.workerId} className="hover:bg-muted/10 transition-all">
                      <td className="p-4 text-center font-bold font-mono">
                        {ref.rank === 1 ? '🥇' : ref.rank === 2 ? '🥈' : '🥉'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <img src={ref.avatar} alt="" className="size-7 rounded-full" />
                          <div>
                            <span className="font-semibold block">{ref.workerName}</span>
                            <span className="text-sm text-muted-foreground font-mono">{ref.workerId}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-foreground">
                        {ref.totalReferrals.toLocaleString()} earners
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-primary pr-6">
                        ₦{ref.totalEarnings.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Network Tree Visualizer placeholder (Col 4) */}
          <div className="lg:col-span-4 bg-card rounded-2xl p-6 shadow-sm space-y-4 text-sm">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <GitMerge className="size-4 text-primary" />
              Referral Tree Insights
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Worker networks map. Displays hierarchy of referrers. Top referrer <strong>Mabrook Yusuf</strong> has a level-2 network depth of 1,240 nodes.
            </p>
            <div className="rounded-2xl p-6 bg-muted/10 font-mono text-sm text-muted-foreground space-y-2">
              <div>[Mabrook Yusuf]</div>
              <div className="pl-4">├── [John Doe] (Lvl 1)</div>
              <div className="pl-8">├── [Sarah Jenkins] (Lvl 2)</div>
              <div className="pl-4">└── [David Alao] (Lvl 1)</div>
            </div>
          </div>

        </div>
      ) : (
        <form onSubmit={handleSaveReferralRules} className="bg-card rounded-2xl p-6 shadow-sm max-w-xl space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Settings className="size-4 text-primary" />
              Referral Commission Settings
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">Calibrate network rewards, assign commission ratios, and configure signup bonuses.</p>
          </div>

          {rulesSaved && (
            <div className="text-sm text-emerald-600 font-semibold">Referral program rules saved successfully!</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-sans text-sm">
            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Commission Ratio Percentage (%)</label>
              <div className="relative">
                <span className="absolute right-3 top-2 text-muted-foreground font-mono">%</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="w-full border-none px-3 py-2 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono font-semibold"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-muted-foreground uppercase">Referee Signup Reward Bonus (NGN)</label>
              <div className="relative">
                <span className="absolute left-2.5 top-2 text-muted-foreground font-mono">₦</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={signupBonus}
                  onChange={(e) => setSignupBonus(e.target.value)}
                  className="w-full border-none pl-7 pr-3 py-2 rounded-xl bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono text-amber-500 font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="size-4" />
              Save Referral Rules
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
