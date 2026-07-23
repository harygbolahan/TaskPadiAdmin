import type { 
  Worker, 
  Task, 
  Advertiser, 
  Campaign, 
  DepositLog, 
  Submission, 
  Withdrawal, 
  AuditLog, 
  SystemJob, 
  ApiLog, 
  StreakConfig, 
  ChallengeConfig, 
  BadgeConfig,
  LedgerEntry 
} from '../types/admin';

export const initialWorkers: Worker[] = [
  {
    id: 'WRK-892401',
    name: 'Mabrook Yusuf',
    email: 'mabrook@tasker.com',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80',
    country: 'Nigeria',
    currentLevel: 3,
    xp: 4500,
    tasksCompleted: 42,
    walletBalance: 18450,
    pendingBalance: 1200,
    bankDetails: { bankName: 'Kuda Bank', accountName: 'Mabrook Yusuf', accountNumber: '2019483019', bankCode: '50211' },
    verificationStatus: { email: true, phone: true, identity: true },
    isActive: true,
    dateJoined: '2026-05-12T08:30:00Z',
    twoFactorEnabled: true,
    currentStreak: 12,
    longestStreak: 24,
    monthlyEarningsProgress: 42000,
    sessions: [
      { id: '1', device: 'Chrome on macOS', ip: '197.210.64.12', location: 'Lagos, NG', lastActive: 'Active now' },
      { id: '2', device: 'Safari on iPhone', ip: '102.89.23.45', location: 'Lagos, NG', lastActive: '2h ago' }
    ],
    badges: ['First Task', 'Week Streak', 'Verified Worker']
  },
  {
    id: 'WRK-749210',
    name: 'Priya Sharma',
    email: 'priya@tasker.com',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
    country: 'India',
    currentLevel: 4,
    xp: 8200,
    tasksCompleted: 88,
    walletBalance: 42100,
    pendingBalance: 450,
    bankDetails: { bankName: 'State Bank of India', accountName: 'Priya Sharma', accountNumber: '30492810394', bankCode: 'SBIN00012' },
    verificationStatus: { email: true, phone: true, identity: false },
    isActive: true,
    dateJoined: '2026-06-01T10:15:00Z',
    twoFactorEnabled: false,
    currentStreak: 4,
    longestStreak: 18,
    monthlyEarningsProgress: 15500,
    sessions: [
      { id: '1', device: 'Chrome on Windows 11', ip: '103.241.12.89', location: 'Mumbai, IN', lastActive: '12m ago' }
    ],
    badges: ['First Task', 'Centurion']
  },
  {
    id: 'WRK-102948',
    name: 'John Doe',
    email: 'john@tasker.com',
    avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80',
    country: 'United States',
    currentLevel: 1,
    xp: 450,
    tasksCompleted: 3,
    walletBalance: 1200,
    pendingBalance: 0,
    bankDetails: { bankName: 'Chase Bank', accountName: 'John Doe', accountNumber: '9021840192', bankCode: '021000021' },
    verificationStatus: { email: true, phone: false, identity: false },
    isActive: true,
    dateJoined: '2026-07-15T14:22:00Z',
    twoFactorEnabled: false,
    currentStreak: 1,
    longestStreak: 2,
    monthlyEarningsProgress: 1200,
    sessions: [
      { id: '1', device: 'Safari on iPhone', ip: '172.56.21.90', location: 'New York, US', lastActive: 'Yesterday' }
    ],
    badges: ['First Task']
  },
  {
    id: 'WRK-938210',
    name: 'Sarah Jenkins',
    email: 'sarah@tasker.com',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=80&q=80',
    country: 'United Kingdom',
    currentLevel: 5,
    xp: 15400,
    tasksCompleted: 142,
    walletBalance: 158900,
    pendingBalance: 4500,
    bankDetails: { bankName: 'Barclays Bank', accountName: 'Sarah Jenkins', accountNumber: '40928301', bankCode: '20-04-12' },
    verificationStatus: { email: true, phone: true, identity: true },
    isActive: true,
    dateJoined: '2026-03-20T09:12:00Z',
    twoFactorEnabled: true,
    currentStreak: 22,
    longestStreak: 45,
    monthlyEarningsProgress: 168000,
    sessions: [
      { id: '1', device: 'Edge on Windows 11', ip: '82.165.12.94', location: 'London, GB', lastActive: '1h ago' }
    ],
    badges: ['First Task', 'Week Streak', 'Verified Worker', 'Centurion', 'Top 100']
  },
  {
    id: 'WRK-384729',
    name: 'David Alao',
    email: 'david@tasker.com',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80',
    country: 'Nigeria',
    currentLevel: 2,
    xp: 1800,
    tasksCompleted: 15,
    walletBalance: 5600,
    pendingBalance: 150,
    bankDetails: { bankName: 'Zenith Bank', accountName: 'David Alao', accountNumber: '2081920394', bankCode: '057' },
    verificationStatus: { email: true, phone: true, identity: false },
    isActive: false, // Suspended
    dateJoined: '2026-06-25T11:45:00Z',
    twoFactorEnabled: false,
    currentStreak: 0,
    longestStreak: 6,
    monthlyEarningsProgress: 3100,
    sessions: [
      { id: '1', device: 'Chrome on Android', ip: '197.210.12.56', location: 'Abuja, NG', lastActive: '5d ago' }
    ],
    badges: ['First Task']
  }
];

export const initialAdvertisers: Advertiser[] = [
  { id: 'ADV-401', name: 'Pepsi Nigeria', email: 'ads@pepsi.com.ng', avatar: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=80&q=80', balance: 485000, activeCampaignsCount: 2, totalSpent: 1250000, status: 'Active' },
  { id: 'ADV-102', name: 'Binance Africa', email: 'marketing@binance.com', avatar: 'https://images.unsplash.com/photo-1621761191319-c6fb62004040?auto=format&fit=crop&w=80&q=80', balance: 920000, activeCampaignsCount: 1, totalSpent: 3450000, status: 'Active' },
  { id: 'ADV-931', name: 'Palmpay App', email: 'promo@palmpay.com', avatar: 'https://images.unsplash.com/photo-1614741118887-7a4ee193a5fa?auto=format&fit=crop&w=80&q=80', balance: 120000, activeCampaignsCount: 0, totalSpent: 850000, status: 'Suspended' }
];

export const initialCampaigns: Campaign[] = [
  { id: 'CMP-749', title: 'Follow Pepsi Africa on Twitter/X', advertiserId: 'ADV-401', advertiserName: 'Pepsi Nigeria', platform: 'Twitter/X', category: 'Follow', reward: 150, slotsTotal: 1000, targetLink: 'https://x.com/Pepsi_Naija', status: 'Pending Verification', submittedAt: '2026-07-19T02:10:00Z' },
  { id: 'CMP-104', title: 'Join Binance Nigeria Telegram Channel', advertiserId: 'ADV-102', advertiserName: 'Binance Africa', platform: 'Telegram', category: 'Subscribe', reward: 250, slotsTotal: 800, targetLink: 'https://t.me/BinanceNigeria', status: 'Pending Verification', submittedAt: '2026-07-18T18:40:00Z' }
];

export const initialDepositLogs: DepositLog[] = [
  { id: 'DEP-892', advertiserId: 'ADV-401', advertiserName: 'Pepsi Nigeria', amount: 250000, paymentMethod: 'Paystack Card Gateway', status: 'Completed', invoiceNumber: 'INV-401092', timestamp: '2026-07-18T14:20:00Z' },
  { id: 'DEP-710', advertiserId: 'ADV-102', advertiserName: 'Binance Africa', amount: 1500000, paymentMethod: 'Manual Wire Settlement', status: 'Completed', invoiceNumber: 'INV-102049', timestamp: '2026-07-17T09:15:00Z' },
  { id: 'DEP-904', advertiserId: 'ADV-931', advertiserName: 'Palmpay App', amount: 80000, paymentMethod: 'Flutterwave Web Node', status: 'Failed', invoiceNumber: 'INV-931084', timestamp: '2026-07-16T11:30:00Z' }
];

export const initialTasks: Task[] = [
  {
    id: 'TSK-90218',
    title: 'Follow Pepsi Naija on Instagram',
    description: 'Go to Instagram page of Pepsi Nigeria and follow. Must remain followed for at least 7 days to avoid XP penalties.',
    instructions: ['Click on target link below', 'Follow @pepsinho_naija page', 'Upload screenshot showing your profile handle as proof'],
    platform: 'Instagram',
    category: 'Follow',
    reward: 120,
    slotsAssigned: 420,
    slotsCompleted: 350,
    slotsTotal: 1000,
    verificationType: 'Manual',
    status: 'Active',
    targetLink: 'https://instagram.com/pepsi_naija',
    countryTargeting: 'Nigeria',
    maxExecutionTime: 45,
    requiredProofs: { screenshot: true, profileHandle: true, exactUrl: false, textDetail: 'Instagram username handle must match profile.' },
    advertiserId: 'ADV-401',
    advertiserName: 'Pepsi Nigeria'
  },
  {
    id: 'TSK-40892',
    title: 'Retweet Binance Africa Launch post',
    description: 'Retweet the pinned post on Binance Africa Twitter handle and paste your profile link for automated bot check.',
    instructions: ['Click on target X post', 'Retweet / Repost', 'Copy your X profile URL and input in proof field'],
    platform: 'Twitter/X',
    category: 'Share',
    reward: 180,
    slotsAssigned: 890,
    slotsCompleted: 850,
    slotsTotal: 1500,
    verificationType: 'Automated',
    status: 'Active',
    targetLink: 'https://x.com/BinanceAfrica/status/1029481920',
    countryTargeting: 'Global',
    maxExecutionTime: 30,
    requiredProofs: { screenshot: false, profileHandle: false, exactUrl: true },
    advertiserId: 'ADV-102',
    advertiserName: 'Binance Africa'
  },
  {
    id: 'TSK-30948',
    title: 'Download and signup on Kuda App',
    description: 'Download the Kuda bank application, complete level 1 KYC signup, and post a screenshot of your home screen dashboard.',
    instructions: ['Click play store/app store target link', 'Install app and register', 'Upload screenshot showing your dashboard name'],
    platform: 'Play Store',
    category: 'Download',
    reward: 850,
    slotsAssigned: 120,
    slotsCompleted: 98,
    slotsTotal: 200,
    verificationType: 'Manual',
    status: 'Paused',
    targetLink: 'https://kuda.onelink.me/download',
    countryTargeting: 'Nigeria',
    maxExecutionTime: 120,
    requiredProofs: { screenshot: true, profileHandle: false, exactUrl: false, textDetail: 'KYC registration name must match verification ID.' },
    advertiserId: 'ADV-401',
    advertiserName: 'Pepsi Nigeria'
  }
];

export const initialSubmissions: Submission[] = [
  {
    id: 'SUB-294801',
    workerId: 'WRK-892401',
    workerName: 'Mabrook Yusuf',
    workerAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80',
    taskId: 'TSK-90218',
    taskTitle: 'Follow Pepsi Naija on Instagram',
    advertiserId: 'ADV-401',
    advertiserName: 'Pepsi Nigeria',
    proof: {
      screenshotUrl: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=600&q=80',
      profileHandle: 'mabrook_yusuf'
    },
    submittedTime: '2026-07-19T01:45:00Z',
    status: 'Pending',
    automatedVerificationLog: [
      { checkedAt: '2026-07-19T01:46:00Z', passed: true, details: 'Telegram bot join check skipped (Platform: Instagram).' }
    ]
  },
  {
    id: 'SUB-194032',
    workerId: 'WRK-749210',
    workerName: 'Priya Sharma',
    workerAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
    taskId: 'TSK-40892',
    taskTitle: 'Retweet Binance Africa Launch post',
    advertiserId: 'ADV-102',
    advertiserName: 'Binance Africa',
    proof: {
      exactUrl: 'https://x.com/priya_sharma/status/4920194832'
    },
    submittedTime: '2026-07-19T02:00:00Z',
    status: 'Pending',
    automatedVerificationLog: [
      { checkedAt: '2026-07-19T02:01:00Z', passed: true, details: 'Twitter API Check: Verified user retweeted post status 1029481920.' }
    ]
  },
  {
    id: 'SUB-104928',
    workerId: 'WRK-102948',
    workerName: 'John Doe',
    workerAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80',
    taskId: 'TSK-90218',
    taskTitle: 'Follow Pepsi Naija on Instagram',
    advertiserId: 'ADV-401',
    advertiserName: 'Pepsi Nigeria',
    proof: {
      screenshotUrl: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=600&q=80',
      profileHandle: 'johndoe_test'
    },
    submittedTime: '2026-07-18T16:15:00Z',
    status: 'Approved'
  }
];

export const initialWithdrawals: Withdrawal[] = [
  { id: 'WTH-40192', workerId: 'WRK-892401', workerName: 'Mabrook Yusuf', bankDetails: { bankName: 'Kuda Bank', accountName: 'Mabrook Yusuf', accountNumber: '2019483019', bankCode: '50211' }, amount: 15000, fee: 150, netPayout: 14850, status: 'Pending', dateRequested: '2026-07-19T01:00:00Z' },
  { id: 'WTH-90284', workerId: 'WRK-938210', workerName: 'Sarah Jenkins', bankDetails: { bankName: 'Barclays Bank', accountName: 'Sarah Jenkins', accountNumber: '40928301', bankCode: '20-04-12' }, amount: 85000, fee: 150, netPayout: 84850, status: 'Approved', dateRequested: '2026-07-18T09:30:00Z', dateProcessed: '2026-07-18T10:15:00Z' }
];

export const initialLedgerLogs: LedgerEntry[] = [
  { id: 'TXN-902184', workerId: 'WRK-892401', workerName: 'Mabrook Yusuf', type: 'Earning', amount: 120, timestamp: '2026-07-19T01:46:00Z', status: 'Completed' },
  { id: 'TXN-309482', workerId: 'WRK-938210', workerName: 'Sarah Jenkins', type: 'Bonus', amount: 5000, timestamp: '2026-07-18T20:10:00Z', status: 'Completed' },
  { id: 'TXN-102948', workerId: 'WRK-892401', workerName: 'Mabrook Yusuf', type: 'Withdrawal', amount: 15000, timestamp: '2026-07-19T01:00:00Z', status: 'Pending' }
];

export const initialAuditLogs: AuditLog[] = [
  { id: 'AUD-9021', action: 'Admin Login', details: 'IP: 102.89.44.12 verified with TOTP secure node.', adminName: 'Super Admin', timestamp: '2026-07-19T01:00:00Z', status: 'Success' },
  { id: 'AUD-3029', action: 'Edit Supported Banks', details: 'Added bank routing: Moniepoint (Code: 50515).', adminName: 'Super Admin', timestamp: '2026-07-18T18:00:00Z', status: 'Success' },
  { id: 'AUD-8820', action: 'Create Custom Task', details: 'Created campaign listing "Retweet Binance Africa Launch post".', adminName: 'Super Admin', timestamp: '2026-07-18T16:00:00Z', status: 'Success' }
];

export const initialSystemJobs: SystemJob[] = [
  { id: 'JOB-9024', name: 'referral-commission-dispense', queue: 'IncentivesQueue', status: 'Completed', runtimeMs: 124, createdAt: '2026-07-19T02:00:00Z' },
  { id: 'JOB-1029', name: 'automated-api-task-checker', queue: 'CheckersQueue', status: 'Completed', runtimeMs: 84, createdAt: '2026-07-19T02:10:00Z' },
  { id: 'JOB-3849', name: 'opay-payout-gateway-dispatcher', queue: 'PayoutsQueue', status: 'Failed', failedReason: 'OPay API Gateway timeout (HTTP 504 Gateway Timeout)', stackTrace: 'Error: OPay API Gateway timeout\n  at PayoutDispatcher.dispatch (/var/task/jobs/payout.js:42:15)\n  at processTicksAndRejections (node:internal/process/task_queues:95:5)', createdAt: '2026-07-19T01:05:00Z' }
];

export const initialApiLogs: ApiLog[] = [
  { id: 'REQ-102', method: 'GET', url: '/api/v1/workers/profile', statusCode: 200, latencyMs: 18, clientIp: '102.89.23.45', timestamp: '2026-07-19T02:30:00Z' },
  { id: 'REQ-940', method: 'POST', url: '/api/v1/tasks/submissions', statusCode: 200, latencyMs: 45, clientIp: '197.210.64.12', timestamp: '2026-07-19T02:35:00Z' },
  { id: 'REQ-384', method: 'POST', url: '/api/v1/withdrawals/request', statusCode: 200, latencyMs: 120, clientIp: '102.89.44.12', timestamp: '2026-07-19T01:00:00Z' }
];

export const initialStreakConfigs: StreakConfig[] = [
  { dayNumber: 1, multiplier: 1.0, xpBonus: 10, cashBonus: 0 },
  { dayNumber: 2, multiplier: 1.1, xpBonus: 20, cashBonus: 0 },
  { dayNumber: 3, multiplier: 1.2, xpBonus: 30, cashBonus: 0 },
  { dayNumber: 4, multiplier: 1.3, xpBonus: 40, cashBonus: 0 },
  { dayNumber: 5, multiplier: 1.4, xpBonus: 50, cashBonus: 50 },
  { dayNumber: 6, multiplier: 1.5, xpBonus: 60, cashBonus: 100 },
  { dayNumber: 7, multiplier: 2.0, xpBonus: 100, cashBonus: 250 }
];

export const initialChallenges: ChallengeConfig[] = [
  { id: 'CHL-101', title: 'Complete 10 Instagram Follow tasks today', targetCount: 10, rewardCash: 250, rewardXp: 100, isActive: true },
  { id: 'CHL-902', title: 'Submit 3 Manual verification reviews', targetCount: 3, rewardCash: 150, rewardXp: 50, isActive: true }
];

export const initialBadges: BadgeConfig[] = [
  { id: 'BDG-1', name: 'First Task', description: 'Unlock this by completing your first micro-task successfully.', icon: 'Award', xpValue: 100, unlockRule: 'tasksCompleted >= 1' },
  { id: 'BDG-2', name: 'Week Streak', description: 'Unlock this by logging in 7 consecutive days in a row.', icon: 'Flame', xpValue: 250, unlockRule: 'currentStreak >= 7' },
  { id: 'BDG-3', name: 'Verified Earner', description: 'Unlock this by completing Level 2 KYC identity document check.', icon: 'ShieldCheck', xpValue: 500, unlockRule: 'verificationStatus.identity === true' },
  { id: 'BDG-4', name: 'Centurion', description: 'Unlock this by completing 100 tasks on the platform.', icon: 'Award', xpValue: 1000, unlockRule: 'tasksCompleted >= 100' }
];
