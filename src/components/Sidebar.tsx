import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Compass, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  Activity, 
  Users, 
  Shield, 
  Sliders, 
  CheckSquare, 
  FolderOpen, 
  Clock, 
  ClipboardList, 
  Eye, 
  CreditCard, 
  TrendingUp, 
  ArrowDownRight, 
  Flame, 
  Award, 
  Zap, 
  Trophy, 
  GitMerge, 
  MessageSquare,
  FileText, 
  Terminal, 
  Lock, 
  UserCheck, 
  Settings, 
  Server,
  Cpu,
  Globe,
  LogOut,
  X,
  LineChart,
  UserPlus
} from 'lucide-react';
import type { Submission } from '../types/admin';
import { useAuth } from '@/context/AuthContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  submissions: Submission[];
  pendingWithdrawalsCount: number;
  supportTickets: { status: string }[];
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  submissions,
  pendingWithdrawalsCount,
  supportTickets,
  isMobile = false,
  onCloseMobile
}: SidebarProps) {
  const { user, logout } = useAuth();
  const displayName = user ? `${user.first_name} ${user.last_name}`.trim() : 'Admin';
  const displayEmail = user?.email ?? '';
  const initials = user ? `${user.first_name[0] ?? ''}${user.last_name[0] ?? ''}`.toUpperCase() || 'A' : 'A';
  // Sidebar collapsed state for desktop
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (isMobile) return false; // Mobile drawer is always full width
    const saved = localStorage.getItem('tasker-admin-sidebar-collapsed');
    return saved === 'true';
  });

  // Save collapse preference
  useEffect(() => {
    if (!isMobile) {
      localStorage.setItem('tasker-admin-sidebar-collapsed', String(isCollapsed));
    }
  }, [isCollapsed, isMobile]);

  // Accordion open/close state for categories
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('tasker-admin-sidebar-categories');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      'Core Operations': true,
      'Analytics & Insights': true,
      'Campaigns & Tasks': true,
      'Financials & Wallets': false,
      'Incentives & Gamification': false,
      'Communications': false,
      'System Administration': false,
    };
  });

  // Save categories state
  useEffect(() => {
    localStorage.setItem('tasker-admin-sidebar-categories', JSON.stringify(expandedCategories));
  }, [expandedCategories]);

  const toggleCategory = (catName: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [catName]: !prev[catName]
    }));
  };

  // Categories definition
  const categories = [
    {
      name: 'Core Operations',
      items: [
        { name: 'Dashboard', tabName: 'Dashboard', icon: Activity },
        { name: 'Workers', tabName: 'Workers', icon: Users },
        { name: 'Worker Verification', tabName: 'Worker Verification', icon: Shield },
        { name: 'Worker Groups', tabName: 'Worker Groups', icon: Sliders },
      ]
    },
    {
      name: 'Analytics & Insights',
      items: [
        { name: 'Revenue & Profit', tabName: 'Revenue Analytics', icon: LineChart },
        { name: 'User Growth', tabName: 'User Growth', icon: UserPlus },
      ]
    },
    {
      name: 'Campaigns & Tasks',
      items: [
        { name: 'Tasks', tabName: 'Tasks', icon: CheckSquare },
        { name: 'Task Categories', tabName: 'Task Categories', icon: FolderOpen },
        { name: 'Task Types', tabName: 'Task Types', icon: Sliders },
        { name: 'Task Assignments', tabName: 'Task Assignments', icon: Clock },
        { 
          name: 'Task Submissions', 
          tabName: 'Task Submissions', 
          icon: ClipboardList, 
          badge: (subs: Submission[]) => subs.filter(s => s.status === 'Pending').length 
        },
        { name: 'Submission Review', tabName: 'Submission Review', icon: Eye },
      ]
    },
    {
      name: 'Financials & Wallets',
      items: [
        { name: 'Wallet', tabName: 'Wallet', icon: CreditCard },
        { name: 'Wallet Transactions', tabName: 'Wallet Transactions', icon: TrendingUp },
        {
          name: 'Withdrawals',
          tabName: 'Withdrawals',
          icon: ArrowDownRight,
        },
      ]
    },
    {
      name: 'Incentives & Gamification',
      items: [
        { name: 'Bonuses & Streaks', tabName: 'Bonuses', icon: Flame },
        { name: 'Achievements (Badges)', tabName: 'Achievements', icon: Award },
        { name: 'Levels Configuration', tabName: 'Levels', icon: Zap },
        { name: 'Leaderboards', tabName: 'Leaderboards', icon: Trophy },
        { name: 'Referral Program', tabName: 'Referral Program', icon: GitMerge },
      ]
    },
    {
      name: 'Communications',
      items: [
        { name: 'Announcements Banners', tabName: 'Announcements', icon: Zap },
        { 
          name: 'Support Tickets', 
          tabName: 'Support Tickets', 
          icon: MessageSquare, 
          badge: (tickets: any[]) => tickets.filter(t => t.status === 'Open').length 
        },
      ]
    },
    {
      name: 'System Administration',
      items: [
        { name: 'Reports Suite', tabName: 'Reports', icon: FileText },
        { name: 'Audit Logs', tabName: 'Audit Logs', icon: Terminal },
        { name: 'Activity Logs', tabName: 'Activity Logs', icon: Activity },
        { name: 'Roles & Permissions', tabName: 'Roles & Permissions', icon: Lock },
        { name: 'Admins', tabName: 'Admins', icon: UserCheck },
        { name: 'Settings', tabName: 'Settings', icon: Settings },
        { name: 'System Health', tabName: 'System Health', icon: Server },
        { name: 'API Logs', tabName: 'API Logs', icon: Terminal },
        { name: 'Queues', tabName: 'Queues', icon: Cpu },
        { name: 'Integrations', tabName: 'Integrations', icon: Globe },
      ]
    }
  ];

  // Helper to fetch badge count based on item tabName
  const getBadgeCount = (item: typeof categories[0]['items'][0]) => {
    if (item.tabName === 'Withdrawals') return pendingWithdrawalsCount;
    if ('badge' in item && typeof item.badge === 'function') {
      if (item.tabName === 'Task Submissions') return item.badge(submissions);
      if (item.tabName === 'Support Tickets') return item.badge(supportTickets);
    }
    return 0;
  };

  return (
    <aside
      className={`relative z-20 bg-sidebar shrink-0 flex flex-col justify-between transition-all duration-300 h-full shadow-[4px_0_24px_-8px_rgba(15,23,42,0.08)] dark:shadow-[4px_0_24px_-8px_rgba(0,0,0,0.4)] ${
        isMobile ? 'w-64' : isCollapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      {/* Collapse Toggle Button (Desktop Only) */}
      {!isMobile && (
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute top-5 -right-3.5 z-40 bg-card border border-sidebar-border text-muted-foreground hover:text-foreground size-7 rounded-full flex items-center justify-center shadow-md cursor-pointer hover:scale-105 active:scale-95 transition-all"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        </button>
      )}

      {/* Top Section */}
      <div className="flex-1 flex flex-col overflow-y-auto px-3 py-6 scrollbar-thin">
        
        {/* Brand/Logo Area */}
        <div className={`flex items-center justify-between mb-8 px-2 min-h-[40px]`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-primary text-primary-foreground shrink-0 shadow-sm hover:rotate-12 transition-transform duration-300">
              <Compass className="size-5" />
            </div>
            {(!isCollapsed || isMobile) && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="min-w-0"
              >
                <span className="font-heading font-extrabold text-base tracking-tight text-foreground block truncate">
                  Tasker Admin
                </span>
                <span className="text-[10px] text-muted-foreground block font-mono">
                  v1.2.0 (Vercel Node)
                </span>
              </motion.div>
            )}
          </div>

          {/* Close button for mobile menu drawer */}
          {isMobile && onCloseMobile && (
            <button 
              onClick={onCloseMobile}
              className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg transition-all"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Navigation Categories */}
        <div className="space-y-6">
          {categories.map((cat, catIdx) => {
            const isExpanded = expandedCategories[cat.name] || false;
            
            return (
              <div key={cat.name} className="space-y-1.5">
                {/* Category Header */}
                {(!isCollapsed || isMobile) ? (
                  <button
                    onClick={() => toggleCategory(cat.name)}
                    className="w-full flex items-center justify-between text-[11px] font-bold text-muted-foreground hover:text-foreground uppercase tracking-wider px-2 py-1.5 rounded-lg hover:bg-muted/30 transition-all cursor-pointer"
                  >
                    <span>{cat.name}</span>
                    <motion.div
                      animate={{ rotate: isExpanded ? 0 : -90 }}
                      transition={{ duration: 0.15 }}
                    >
                      <ChevronDown className="size-3.5" />
                    </motion.div>
                  </button>
                ) : (
                  // Compact divider
                  catIdx > 0 && <div className="h-[1px] bg-sidebar-border/60 my-2 mx-1" />
                )}

                {/* Accordion Content or Collapsed List */}
                <AnimatePresence initial={false}>
                  {((isExpanded || isCollapsed) && !isMobile) || isMobile ? (
                    <motion.div
                      initial={!isMobile && !isCollapsed ? { height: 0, opacity: 0 } : undefined}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={!isMobile && !isCollapsed ? { height: 0, opacity: 0 } : undefined}
                      transition={{ duration: 0.2, ease: 'easeInOut' }}
                      className="overflow-hidden space-y-1.5"
                    >
                      {cat.items.map(item => {
                        const isActive = activeTab === item.tabName;
                        const badgeCount = getBadgeCount(item);
                        
                        return (
                          <button
                            key={item.name}
                            onClick={() => {
                              setActiveTab(item.tabName);
                              if (isMobile && onCloseMobile) {
                                onCloseMobile();
                              }
                            }}
                            className={`group relative w-full flex items-center rounded-xl transition-all cursor-pointer ${
                              isCollapsed && !isMobile
                                ? 'justify-center p-2.5'
                                : 'justify-between px-3 py-2.5'
                            } ${
                              isActive
                                ? 'text-sidebar-accent-foreground font-semibold font-sans'
                                : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground font-sans'
                            }`}
                          >
                            {/* Active Tab Framer-Motion Highlight background */}
                            {isActive && (
                              <motion.div
                                layoutId={isMobile ? "activeTabHighlightMobile" : "activeTabHighlightDesktop"}
                                className="absolute inset-0 bg-sidebar-accent rounded-xl"
                                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                              />
                            )}

                            {/* Left Side: Icon & Title */}
                            <span className="flex items-center gap-3 min-w-0 relative z-10">
                              <item.icon className={`size-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`} />
                              {(!isCollapsed || isMobile) && (
                                <span className="text-sm truncate">{item.name}</span>
                              )}
                            </span>

                            {/* Badge Count (Expanded Mode) */}
                            {(!isCollapsed || isMobile) && badgeCount > 0 && (
                              <span className={`relative z-10 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                                item.tabName === 'Task Submissions' 
                                  ? 'bg-rose-500 text-white' 
                                  : item.tabName === 'Withdrawals' 
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-primary text-white animate-pulse'
                              }`}>
                                {badgeCount}
                              </span>
                            )}

                            {/* Badge Dot (Compact Mode) */}
                            {isCollapsed && !isMobile && badgeCount > 0 && (
                              <span className={`absolute top-1.5 right-1.5 size-2 rounded-full border border-sidebar shrink-0 ${
                                item.tabName === 'Task Submissions' 
                                  ? 'bg-rose-500' 
                                  : item.tabName === 'Withdrawals' 
                                    ? 'bg-amber-500'
                                    : 'bg-primary animate-pulse'
                              }`} />
                            )}

                            {/* Tooltip (Compact Mode Only) */}
                            {isCollapsed && !isMobile && (
                              <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-semibold rounded-lg opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all pointer-events-none z-50 shadow-lg whitespace-nowrap flex items-center gap-2">
                                <span>{item.name}</span>
                                {badgeCount > 0 && (
                                  <span className={`font-mono text-[9px] font-bold px-1 rounded ${
                                    item.tabName === 'Task Submissions' ? 'bg-rose-600' : item.tabName === 'Withdrawals' ? 'bg-amber-600' : 'bg-primary'
                                  }`}>
                                    {badgeCount}
                                  </span>
                                )}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

      </div>

      {/* Footer Area */}
      {(!isCollapsed || isMobile) ? (
        <div className="p-3 m-3 mt-0 rounded-2xl border border-sidebar-border bg-muted/40 flex items-center justify-between transition-all duration-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-full bg-slate-900 border border-slate-700 text-white font-bold flex items-center justify-center text-xs shrink-0 select-none">
              {initials}
            </div>
            <div className="min-w-0">
              <span className="font-semibold text-sm text-foreground block truncate">{displayName}</span>
              <span className="text-xs text-muted-foreground block truncate max-w-[120px]">{displayEmail}</span>
            </div>
          </div>
          <button
            onClick={() => void logout()}
            className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg transition-all shrink-0 cursor-pointer"
            title="Logout session"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      ) : (
        <div className="p-4 border-t border-sidebar-border bg-muted/20 flex flex-col items-center gap-4 transition-all duration-200">
          <div className="group relative cursor-pointer">
            <div className="size-8 rounded-full bg-slate-900 border border-slate-700 text-white font-bold flex items-center justify-center text-xs select-none">
              {initials}
            </div>
            <span className="absolute left-full bottom-2 ml-3 px-2.5 py-1.5 bg-slate-900 dark:bg-slate-800 text-white text-[11px] rounded-lg opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all pointer-events-none z-50 shadow-lg flex flex-col whitespace-nowrap">
              <span className="font-bold">{displayName}</span>
              <span className="text-[9px] text-slate-400">{displayEmail}</span>
            </span>
          </div>
          <button
            onClick={() => void logout()}
            className="p-2 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg transition-all cursor-pointer"
            title="Logout session"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
