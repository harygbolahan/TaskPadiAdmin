export interface BankDetails {
  bankName: string;
  accountName: string;
  accountNumber: string;
  bankCode: string;
}

export interface SessionLog {
  id: string;
  device: string;
  ip: string;
  location: string;
  lastActive: string;
}

export interface Worker {
  id: string;
  name: string;
  email: string;
  avatar: string;
  country: string;
  currentLevel: number;
  xp: number;
  tasksCompleted: number;
  walletBalance: number;
  pendingBalance: number;
  bankDetails: BankDetails;
  verificationStatus: {
    email: boolean;
    phone: boolean;
    identity: boolean; // KYC
  };
  isActive: boolean;
  dateJoined: string;
  twoFactorEnabled: boolean;
  sessions: SessionLog[];
  badges: string[];
  currentStreak: number;
  longestStreak: number;
  monthlyEarningsProgress: number; // monthly milestones progress, target is 150000
}

export interface Task {
  id: string;
  title: string;
  description: string;
  instructions: string[];
  platform: 'Instagram' | 'Twitter/X' | 'Facebook' | 'YouTube' | 'Telegram' | 'Website' | 'App Store' | 'Play Store';
  category: 'Follow' | 'Like' | 'Comment' | 'Share' | 'Subscribe' | 'Download' | 'Visit' | 'Vote';
  reward: number; // in NGN (₦)
  slotsAssigned: number;
  slotsCompleted: number;
  slotsTotal: number;
  verificationType: 'Manual' | 'Automated';
  status: 'Active' | 'Paused' | 'Draft' | 'Completed' | 'Archived';
  targetLink: string;
  countryTargeting: 'Global' | 'Nigeria' | 'India' | 'United States' | 'United Kingdom';
  maxExecutionTime: number; // in minutes
  requiredProofs: {
    screenshot: boolean;
    profileHandle: boolean;
    exactUrl: boolean;
    textDetail?: string;
  };
  advertiserId: string;
  advertiserName: string;
}

export interface Advertiser {
  id: string;
  name: string;
  email: string;
  avatar: string;
  balance: number;
  activeCampaignsCount: number;
  totalSpent: number;
  status: 'Active' | 'Suspended';
}

export interface Campaign {
  id: string;
  title: string;
  advertiserId: string;
  advertiserName: string;
  platform: Task['platform'];
  category: Task['category'];
  reward: number;
  slotsTotal: number;
  targetLink: string;
  status: 'Pending Verification' | 'Approved' | 'Rejected';
  submittedAt: string;
  rejectionReason?: string;
}

export interface DepositLog {
  id: string;
  advertiserId: string;
  advertiserName: string;
  amount: number;
  paymentMethod: string;
  status: 'Completed' | 'Pending' | 'Failed';
  invoiceNumber: string;
  timestamp: string;
}

export interface SubmissionProof {
  screenshotUrl?: string;
  profileHandle?: string;
  exactUrl?: string;
  textInput?: string;
}

export interface Submission {
  id: string;
  workerId: string;
  workerName: string;
  workerAvatar: string;
  taskId: string;
  taskTitle: string;
  advertiserId: string;
  advertiserName: string;
  proof: SubmissionProof;
  submittedTime: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Resubmission Requested';
  rejectionReason?: string;
  resubmissionInstructions?: string;
  automatedVerificationLog?: {
    checkedAt: string;
    passed: boolean;
    details: string;
  }[];
}

export interface Withdrawal {
  id: string;
  workerId: string;
  workerName: string;
  bankDetails: BankDetails;
  amount: number;
  fee: number;
  netPayout: number;
  status: 'Pending' | 'Approved' | 'Rejected' | 'On Hold';
  dateRequested: string;
  dateProcessed?: string;
  failureReason?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  details: string;
  adminName: string;
  timestamp: string;
  status: 'Success' | 'Failed' | 'Warning';
}

export interface SystemJob {
  id: string;
  name: string;
  queue: string;
  status: 'Running' | 'Pending' | 'Failed' | 'Completed';
  failedReason?: string;
  stackTrace?: string;
  runtimeMs?: number;
  createdAt: string;
}

export interface ApiLog {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  statusCode: number;
  latencyMs: number;
  clientIp: string;
  timestamp: string;
}

export interface StreakConfig {
  dayNumber: number;
  multiplier: number;
  xpBonus: number;
  cashBonus: number;
}

export interface ChallengeConfig {
  id: string;
  title: string;
  targetCount: number;
  rewardCash: number;
  rewardXp: number;
  isActive: boolean;
}

export interface BadgeConfig {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon name
  xpValue: number;
  unlockRule: string;
}

export interface LedgerEntry {
  id: string;
  workerId: string;
  workerName: string;
  type: 'Earning' | 'Bonus' | 'Withdrawal' | 'Referral Commission';
  amount: number;
  timestamp: string;
  status: 'Completed' | 'Pending' | 'Failed';
}
