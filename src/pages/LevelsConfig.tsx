import React, { useState } from 'react';
import { 
  Award, 
  Check, 
  TrendingUp, 
  Settings,
  ArrowUpRight
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface LevelsConfigProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface LevelSetting {
  level: number;
  xpThreshold: number;
  multiplier: number;
  perks: string;
}

export default function LevelsConfig({
  onAddAuditLog
}: LevelsConfigProps) {
  const [levels, setLevels] = useState<LevelSetting[]>([
    { level: 1, xpThreshold: 0, multiplier: 1.0, perks: 'Default beginner profile access.' },
    { level: 2, xpThreshold: 1000, multiplier: 1.05, perks: '5% bonus payout. Custom notifications.' },
    { level: 3, xpThreshold: 3000, multiplier: 1.10, perks: '10% bonus payout. Faster payouts (12h).' },
    { level: 4, xpThreshold: 7000, multiplier: 1.20, perks: '20% bonus payout. Dedicated support rep.' },
    { level: 5, xpThreshold: 15000, multiplier: 1.30, perks: '30% bonus payout. Priority automated payouts.' }
  ]);

  const [savedLevel, setSavedLevel] = useState<number | null>(null);

  const handleUpdateLevel = (index: number, field: keyof LevelSetting, value: any) => {
    const updated = [...levels];
    updated[index] = {
      ...updated[index],
      [field]: value
    };
    setLevels(updated);
  };

  const handleSaveLevels = (levelNum: number) => {
    setSavedLevel(levelNum);
    setTimeout(() => setSavedLevel(null), 2000);

    const lvl = levels.find(l => l.level === levelNum);
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Level Threshold',
      details: `Saved XP tier overrides for Level ${levelNum}: Threshold ${lvl?.xpThreshold} XP, Multiplier ${lvl?.multiplier}x`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">XP Level Thresholds Setup</h1>
          <p className="text-sm text-muted-foreground">Adjust XP tier limits, map multiplier increments, and assign custom profile privileges.</p>
        </div>
      </div>

      {/* Levels Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-24">Level Tier</th>
                <th className="p-4">XP Requirement Threshold</th>
                <th className="p-4">Payout multiplier</th>
                <th className="p-4">Unlocked Perks Description</th>
                <th className="p-4 text-center">Save Settings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {levels.map((lvl, idx) => (
                <tr key={lvl.level} className="hover:bg-muted/10 transition-all font-sans">
                  <td className="p-4">
                    <span className="bg-primary/10 text-primary border border-primary/20 font-bold px-2 py-0.5 rounded">
                      Lvl {lvl.level}
                    </span>
                  </td>
                  <td className="p-4 font-mono">
                    <input
                      type="number"
                      value={lvl.xpThreshold}
                      disabled={lvl.level === 1}
                      onChange={(e) => handleUpdateLevel(idx, 'xpThreshold', parseInt(e.target.value))}
                      className="border-none rounded px-2 py-1 bg-muted/40 text-foreground w-28 text-center focus:outline-none focus:ring-2 focus:ring-primary/45 disabled:opacity-40"
                    />
                  </td>
                  <td className="p-4 font-mono">
                    <input
                      type="number"
                      step="0.05"
                      min="1.0"
                      value={lvl.multiplier}
                      onChange={(e) => handleUpdateLevel(idx, 'multiplier', parseFloat(e.target.value))}
                      className="border-none rounded px-2 py-1 bg-muted/40 text-foreground w-20 text-center focus:outline-none focus:ring-2 focus:ring-primary/45 font-semibold text-primary"
                    />
                  </td>
                  <td className="p-4">
                    <input
                      type="text"
                      value={lvl.perks}
                      onChange={(e) => handleUpdateLevel(idx, 'perks', e.target.value)}
                      className="border-none rounded px-2 py-1 bg-muted/40 text-foreground w-full focus:outline-none focus:ring-2 focus:ring-primary/45"
                    />
                  </td>
                  <td className="p-4 text-center">
                    <button
                      onClick={() => handleSaveLevels(lvl.level)}
                      className="bg-secondary hover:bg-muted border-none text-foreground text-sm font-semibold px-2.5 py-1.5 rounded transition-all cursor-pointer inline-flex items-center gap-1"
                    >
                      {savedLevel === lvl.level ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          Saved
                        </>
                      ) : (
                        'Save'
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
