import React, { useState } from 'react';
import { 
  Trophy, 
  Search, 
  TrendingUp, 
  Award,
  Zap,
  Calendar
} from 'lucide-react';
import type { Worker } from '../types/admin';

interface LeaderboardsProps {
  workers: Worker[];
}

export default function Leaderboards({
  workers
}: LeaderboardsProps) {
  const [metricTab, setMetricTab] = useState<'Earners' | 'XP' | 'Active'>('Earners');
  const [timeTab, setTimeTab] = useState<'Daily' | 'Weekly' | 'Monthly' | 'Lifetime'>('Lifetime');

  // Derive and sort workers based on active metrics
  const getLeaderboardData = () => {
    let sorted = [...workers];
    
    if (metricTab === 'Earners') {
      sorted.sort((a, b) => b.walletBalance - a.walletBalance);
    } else if (metricTab === 'XP') {
      sorted.sort((a, b) => b.xp - a.xp);
    } else if (metricTab === 'Active') {
      sorted.sort((a, b) => b.tasksCompleted - a.tasksCompleted);
    }

    return sorted.map((w, idx) => ({
      rank: idx + 1,
      ...w
    }));
  };

  const rankData = getLeaderboardData();

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Gamified Leaderboards & Rankings</h1>
          <p className="text-sm text-muted-foreground">Monitor top earning performers, audit tasks volumes lists, and track cumulative XP leaders.</p>
        </div>
      </div>

      {/* Control Tabs Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center bg-card border-none p-4 rounded-xl shadow-sm">
        
        {/* Metric Selector */}
        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
          <button
            onClick={() => setMetricTab('Earners')}
            className={`px-4 py-1.5 rounded-md transition-all flex items-center gap-1 whitespace-nowrap ${
              metricTab === 'Earners' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trophy className="size-3.5 text-amber-500" />
            Top Earners
          </button>
          <button
            onClick={() => setMetricTab('XP')}
            className={`px-4 py-1.5 rounded-md transition-all flex items-center gap-1 whitespace-nowrap ${
              metricTab === 'XP' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Award className="size-3.5 text-primary" />
            Highest XP
          </button>
          <button
            onClick={() => setMetricTab('Active')}
            className={`px-4 py-1.5 rounded-md transition-all flex items-center gap-1 whitespace-nowrap ${
              metricTab === 'Active' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Zap className="size-3.5 text-blue-500" />
            Most Active
          </button>
        </div>

        {/* Time Selector */}
        <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold overflow-x-auto max-w-full">
          {(['Daily', 'Weekly', 'Monthly', 'Lifetime'] as const).map(time => (
            <button
              key={time}
              onClick={() => setTimeTab(time)}
              className={`px-3 py-1.5 rounded-md transition-all whitespace-nowrap ${
                timeTab === time ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {time}
            </button>
          ))}
        </div>

      </div>

      {/* Leaderboard Rankings List */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-16 text-center">Rank</th>
                <th className="p-4">Worker ID / Name</th>
                <th className="p-4">Location</th>
                <th className="p-4 text-center">Level Tier</th>
                <th className="p-4 text-right">Tasks Completed</th>
                <th className="p-4 text-right">XP Points</th>
                <th className="p-4 text-right pr-6">Wallet Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {rankData.map(w => (
                <tr key={w.id} className="hover:bg-muted/10 transition-all font-sans">
                  <td className="p-4 text-center font-bold font-mono">
                    {w.rank === 1 ? (
                      <span className="bg-amber-100 text-amber-800 rounded-full size-6 inline-flex items-center justify-center border border-amber-200">🥇</span>
                    ) : w.rank === 2 ? (
                      <span className="bg-slate-100 text-slate-800 rounded-full size-6 inline-flex items-center justify-center border border-slate-200">🥈</span>
                    ) : w.rank === 3 ? (
                      <span className="bg-orange-100 text-orange-800 rounded-full size-6 inline-flex items-center justify-center border border-orange-200">🥉</span>
                    ) : (
                      <span className="text-muted-foreground">#{w.rank}</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2.5">
                      <img src={w.avatar} alt="" className="size-7 rounded-full" />
                      <div>
                        <span className="font-semibold text-foreground block">{w.name}</span>
                        <span className="text-sm text-muted-foreground font-mono">{w.id}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-muted-foreground">
                    {w.country}
                  </td>
                  <td className="p-4 text-center">
                    <span className="bg-secondary text-primary font-bold px-1.5 py-0.5 rounded text-xs">
                      Lvl {w.currentLevel}
                    </span>
                  </td>
                  <td className="p-4 text-right font-semibold font-mono text-foreground">
                    {w.tasksCompleted.toLocaleString()}
                  </td>
                  <td className="p-4 text-right font-semibold font-mono text-foreground">
                    {w.xp.toLocaleString()} XP
                  </td>
                  <td className="p-4 text-right font-bold font-mono text-primary pr-6">
                    ₦{w.walletBalance.toLocaleString()}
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
