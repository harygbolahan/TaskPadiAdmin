import React, { useState } from 'react';
import { 
  Search, 
  Activity, 
  Clock, 
  ArrowUpRight, 
  ArrowDownRight,
  TrendingUp,
  User,
  Zap,
  Award
} from 'lucide-react';
import type { Worker } from '../types/admin';

interface ActivityLogsProps {
  workers: Worker[];
}

interface ActivityEvent {
  id: string;
  workerId: string;
  workerName: string;
  avatar: string;
  action: 'Level Up' | 'Claimed Reward' | 'Unlocked Badge' | 'Requested Withdrawal' | 'Joined Platform';
  details: string;
  timestamp: string;
}

export default function ActivityLogs({
  workers
}: ActivityLogsProps) {
  const [searchTerm, setSearchTerm] = useState('');

  // Mock list of live worker events
  const [activities, setActivities] = useState<ActivityEvent[]>([
    {
      id: 'ACT-902',
      workerId: 'WRK-892401',
      workerName: 'Mabrook Yusuf',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80',
      action: 'Claimed Reward',
      details: 'Completed Instagram Follow Pepsi Naija task. Earned ₦120.',
      timestamp: '2026-07-19T03:10:00Z'
    },
    {
      id: 'ACT-903',
      workerId: 'WRK-749210',
      workerName: 'Priya Sharma',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
      action: 'Level Up',
      details: 'Crossed 8000 XP requirement. Advanced from Level 3 to Level 4.',
      timestamp: '2026-07-19T02:00:00Z'
    },
    {
      id: 'ACT-904',
      workerId: 'WRK-892401',
      workerName: 'Mabrook Yusuf',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80',
      action: 'Requested Withdrawal',
      details: 'Initiated cash payout request of ₦15,000 to Kuda Bank.',
      timestamp: '2026-07-19T01:00:00Z'
    },
    {
      id: 'ACT-905',
      workerId: 'WRK-102948',
      workerName: 'John Doe',
      avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80',
      action: 'Unlocked Badge',
      details: 'Earned "First Task" achievement badge.',
      timestamp: '2026-07-18T16:15:00Z'
    },
    {
      id: 'ACT-906',
      workerId: 'WRK-384729',
      workerName: 'David Alao',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80',
      action: 'Joined Platform',
      details: 'Registered on Tasker platform from Nigeria.',
      timestamp: '2026-06-25T11:45:00Z'
    }
  ]);

  const filteredActivities = activities.filter(act => 
    act.workerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    act.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
    act.action.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionIcon = (action: ActivityEvent['action']) => {
    switch (action) {
      case 'Level Up':
        return <TrendingUp className="size-4 text-emerald-500" />;
      case 'Claimed Reward':
        return <ArrowUpRight className="size-4 text-primary" />;
      case 'Unlocked Badge':
        return <Award className="size-4 text-amber-500" />;
      case 'Requested Withdrawal':
        return <ArrowDownRight className="size-4 text-rose-500" />;
      default:
        return <User className="size-4 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Activities Timeline</h1>
          <p className="text-sm text-muted-foreground">Monitor real-time micro-tasks submissions events, levels gains, and payouts requests stream.</p>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search live event stream by worker, action type, or details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {/* Timeline Style Cards list */}
      <div className="bg-card rounded-2xl p-6 shadow-sm max-w-3xl space-y-6">
        <div className="relative border-l-2 border-border pl-6 space-y-6">
          
          {filteredActivities.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-4">No events found matching filters.</div>
          ) : (
            filteredActivities.map(act => (
              <div key={act.id} className="relative text-sm">
                
                {/* Timeline Icon Badge */}
                <div className="absolute -left-[35px] top-0 bg-card border-none p-1.5 rounded-full shadow-sm">
                  {getActionIcon(act.action)}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <img src={act.avatar} alt="" className="size-6 rounded-full" />
                    <span className="font-bold text-foreground">{act.workerName}</span>
                    <span className="text-sm text-muted-foreground font-mono">{act.workerId}</span>
                    <span className="text-sm text-muted-foreground font-mono flex items-center gap-0.5 ml-auto">
                      <Clock className="size-3" />
                      {new Date(act.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="bg-muted/15 rounded-2xl p-3 space-y-1">
                    <span className="font-semibold text-foreground block">{act.action}</span>
                    <p className="text-muted-foreground leading-relaxed font-medium">{act.details}</p>
                  </div>
                </div>

              </div>
            ))
          )}

        </div>
      </div>
    </div>
  );
}
