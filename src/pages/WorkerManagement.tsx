import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  MoreVertical, 
  Shield, 
  ShieldAlert, 
  CheckCircle2, 
  UserX, 
  UserCheck, 
  Download, 
  CreditCard,
  X,
  Smartphone,
  Plus,
  Minus,
  Lock,
  Unlock,
  Award,
  AlertCircle,
  LayoutGrid,
  List
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Worker, AuditLog } from '../types/admin';

interface WorkerManagementProps {
  workers: Worker[];
  onUpdateWorker: (worker: Worker) => void;
  onAddAuditLog: (log: AuditLog) => void;
}

export default function WorkerManagement({
  workers,
  onUpdateWorker,
  onAddAuditLog
}: WorkerManagementProps) {
  // Directory state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('All');
  const [selectedLevel, setSelectedLevel] = useState('All');
  const [selected2FA, setSelected2FA] = useState('All');
  const [selectedVerification, setSelectedVerification] = useState('All');
  const [selectedWorkers, setSelectedWorkers] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Selected worker details drawer
  const [activeDrawerWorker, setActiveDrawerWorker] = useState<Worker | null>(null);

  // Manual ledger adjustment form
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerType, setLedgerType] = useState<'Credit' | 'Debit'>('Credit');
  const [ledgerReason, setLedgerReason] = useState('');
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerSuccess, setLedgerSuccess] = useState('');

  // Bulk actions status
  const [bulkActionSuccess, setBulkActionSuccess] = useState('');

  // Filter computation
  const filteredWorkers = workers.filter(worker => {
    const matchesSearch = 
      worker.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      worker.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
      worker.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCountry = selectedCountry === 'All' || worker.country === selectedCountry;
    const matchesLevel = selectedLevel === 'All' || worker.currentLevel.toString() === selectedLevel;
    
    const matches2FA = 
      selected2FA === 'All' || 
      (selected2FA === 'Enabled' && worker.twoFactorEnabled) || 
      (selected2FA === 'Disabled' && !worker.twoFactorEnabled);

    const matchesVerification = 
      selectedVerification === 'All' || 
      (selectedVerification === 'KYC Verified' && worker.verificationStatus.identity) || 
      (selectedVerification === 'Email & Phone' && worker.verificationStatus.email && worker.verificationStatus.phone && !worker.verificationStatus.identity) || 
      (selectedVerification === 'Unverified' && !worker.verificationStatus.email && !worker.verificationStatus.phone);

    return matchesSearch && matchesCountry && matchesLevel && matches2FA && matchesVerification;
  });

  // Pagination
  const totalPages = Math.ceil(filteredWorkers.length / itemsPerPage);
  const paginatedWorkers = filteredWorkers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedWorkers(paginatedWorkers.map(w => w.id));
    } else {
      setSelectedWorkers([]);
    }
  };

  const handleSelectWorker = (workerId: string, checked: boolean) => {
    if (checked) {
      setSelectedWorkers([...selectedWorkers, workerId]);
    } else {
      setSelectedWorkers(selectedWorkers.filter(id => id !== workerId));
    }
  };

  // Bulk operations
  const handleBulkAction = (action: 'Suspend' | 'Activate' | 'Reset Password') => {
    if (selectedWorkers.length === 0) return;
    
    selectedWorkers.forEach(id => {
      const worker = workers.find(w => w.id === id);
      if (worker) {
        let updated: Worker = { ...worker };
        if (action === 'Suspend') updated.isActive = false;
        if (action === 'Activate') updated.isActive = true;
        
        onUpdateWorker(updated);
      }
    });

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: `Bulk ${action}`,
      details: `${action} applied to workers: ${selectedWorkers.join(', ')}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setBulkActionSuccess(`Successfully applied: ${action} for ${selectedWorkers.length} workers.`);
    setSelectedWorkers([]);
    setTimeout(() => setBulkActionSuccess(''), 3000);
  };

  // Single Actions inside Drawer
  const handleToggleFreeze = (worker: Worker) => {
    const updated = { ...worker, isActive: !worker.isActive };
    onUpdateWorker(updated);
    setActiveDrawerWorker(updated);
    
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: updated.isActive ? 'Activate Worker' : 'Freeze Worker',
      details: `${updated.isActive ? 'Activated' : 'Freezed/Suspended'} worker account: ${worker.name} (${worker.id})`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleToggle2FA = (worker: Worker) => {
    const updated = { ...worker, twoFactorEnabled: !worker.twoFactorEnabled };
    onUpdateWorker(updated);
    setActiveDrawerWorker(updated);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Toggle Worker 2FA Requirement',
      details: `Modified 2FA override for: ${worker.name}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleLedgerAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDrawerWorker) return;
    
    const amt = parseFloat(ledgerAmount);
    if (isNaN(amt) || amt <= 0) {
      setLedgerError('Please enter a valid positive number');
      return;
    }

    if (!ledgerReason.trim()) {
      setLedgerError('Ledger description/reason is required');
      return;
    }

    const multiplier = ledgerType === 'Credit' ? 1 : -1;
    const adjustment = amt * multiplier;
    
    if (ledgerType === 'Debit' && activeDrawerWorker.walletBalance + adjustment < 0) {
      setLedgerError('Insufficient balance to debit this amount');
      return;
    }

    const updatedWorker = {
      ...activeDrawerWorker,
      walletBalance: activeDrawerWorker.walletBalance + adjustment
    };

    onUpdateWorker(updatedWorker);
    setActiveDrawerWorker(updatedWorker);
    
    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: `Manual Ledger ${ledgerType}`,
      details: `Manual ${ledgerType} of ₦${amt.toLocaleString()} to ${activeDrawerWorker.name}. Reason: ${ledgerReason}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });

    setLedgerSuccess(`Wallet balance ${ledgerType === 'Credit' ? 'credited' : 'debited'} successfully.`);
    setLedgerAmount('');
    setLedgerReason('');
    setLedgerError('');
    
    setTimeout(() => setLedgerSuccess(''), 3000);
  };

  const exportWorkersCSV = () => {
    // Simulated CSV trigger
    const link = document.createElement('a');
    link.href = 'data:text/csv;charset=utf-8,WorkerID,Name,Email,Country,Level,XP,WalletBalance,VerificationStatus,Status\n' +
      workers.map(w => `"${w.id}","${w.name}","${w.email}","${w.country}",${w.currentLevel},${w.xp},${w.walletBalance},"${w.verificationStatus.identity ? 'KYC Verified' : 'Email/Phone'}",${w.isActive ? 'Active' : 'Suspended'}`).join('\n');
    link.setAttribute('download', 'tasker_workers_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 relative font-sans">
      {/* Header and Quick Stats */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Worker Directory</h1>
          <p className="text-sm text-muted-foreground">Manage active earners, KYC documentation, 2FA security override, and ledger adjustments.</p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Card/Table toggle */}
          <div className="flex bg-muted p-0.5 rounded-xl text-sm font-semibold gap-1 shrink-0">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'cards' 
                  ? 'bg-card text-foreground shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="size-3.5" />
              Cards
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'table' 
                  ? 'bg-card text-foreground shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="size-3.5" />
              Table
            </button>
          </div>

          <button
            onClick={exportWorkersCSV}
            className="bg-card hover:bg-muted text-foreground rounded-xl px-4 py-2 text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-all border-none"
          >
            <Download className="size-4" />
            Export directory (.CSV)
          </button>
        </div>
      </div>

      {/* Directory Filters Area */}
      <div className="bg-card rounded-2xl p-6 shadow-md space-y-4 border-none">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by worker name, ID, or email..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 placeholder-muted-foreground/60 transition-all border-none"
            />
          </div>
          
          <div className="grid grid-cols-2 md:flex md:items-center gap-3">
            {/* Country filter */}
            <div className="flex items-center gap-2 bg-muted/40 px-3 py-1.5 rounded-xl">
              <Filter className="size-3.5 text-muted-foreground shrink-0" />
              <select
                value={selectedCountry}
                onChange={(e) => { setSelectedCountry(e.target.value); setCurrentPage(1); }}
                className="text-sm bg-transparent font-semibold focus:outline-none text-foreground border-none cursor-pointer"
              >
                <option value="All">All Countries</option>
                <option value="Nigeria">Nigeria 🇳🇬</option>
                <option value="India">India 🇮🇳</option>
                <option value="United States">United States 🇺🇸</option>
                <option value="United Kingdom">United Kingdom 🇬🇧</option>
              </select>
            </div>

            {/* Level filter */}
            <select
              value={selectedLevel}
              onChange={(e) => { setSelectedLevel(e.target.value); setCurrentPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">All Levels</option>
              <option value="1">Level 1</option>
              <option value="2">Level 2</option>
              <option value="3">Level 3</option>
              <option value="4">Level 4</option>
              <option value="5">Level 5</option>
            </select>

            {/* 2FA filter */}
            <select
              value={selected2FA}
              onChange={(e) => { setSelected2FA(e.target.value); setCurrentPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">2FA - All</option>
              <option value="Enabled">2FA Enabled</option>
              <option value="Disabled">2FA Disabled</option>
            </select>

            {/* Verification Level filter */}
            <select
              value={selectedVerification}
              onChange={(e) => { setSelectedVerification(e.target.value); setCurrentPage(1); }}
              className="text-sm bg-muted/40 rounded-xl px-3 py-2.5 font-semibold focus:outline-none text-foreground border-none cursor-pointer"
            >
              <option value="All">All Verifications</option>
              <option value="KYC Verified">KYC Verified</option>
              <option value="Email & Phone">Email & Phone</option>
              <option value="Unverified">Unverified</option>
            </select>
          </div>
        </div>

        {/* Bulk Action Controls */}
        {selectedWorkers.length > 0 && (
          <div className="bg-secondary/40 text-secondary-foreground rounded-2xl px-5 py-3.5 flex items-center justify-between animate-fade-in border-none shadow-sm">
            <span className="text-sm font-semibold">
              {selectedWorkers.length} worker{selectedWorkers.length > 1 ? 's' : ''} selected
            </span>
            <div className="flex gap-2">
              <button 
                onClick={() => handleBulkAction('Suspend')}
                className="bg-card rounded-xl px-3 py-1.5 text-sm text-rose-500 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-950/40 transition-all font-semibold flex items-center gap-1 border-none shadow-sm cursor-pointer"
              >
                <UserX className="size-3.5" />
                Suspend
              </button>
              <button 
                onClick={() => handleBulkAction('Activate')}
                className="bg-card rounded-xl px-3 py-1.5 text-sm text-emerald-500 hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-950/40 transition-all font-semibold flex items-center gap-1 border-none shadow-sm cursor-pointer"
              >
                <UserCheck className="size-3.5" />
                Activate
              </button>
            </div>
          </div>
        )}

        {bulkActionSuccess && (
          <div className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-400 rounded-xl p-3 text-sm font-semibold">
            {bulkActionSuccess}
          </div>
        )}
      </div>

      {/* Directory Contents */}
      {viewMode === 'cards' ? (
        <AnimatePresence mode="popLayout">
          <motion.div 
            layout
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {paginatedWorkers.length === 0 ? (
              <div className="col-span-full py-16 text-center text-sm text-muted-foreground bg-card rounded-2xl shadow-md border-none">
                No matching earners found. Adjust your search keywords or filters.
              </div>
            ) : (
              paginatedWorkers.map(worker => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -15 }}
                  whileHover={{ y: -4, scale: 1.01 }}
                  transition={{ duration: 0.25 }}
                  key={worker.id}
                  className="bg-card rounded-2xl shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden flex flex-col justify-between cursor-pointer border-none"
                  onClick={() => setActiveDrawerWorker(worker)}
                >
                  {/* Top content */}
                  <div className="p-5 space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <img 
                            src={worker.avatar} 
                            alt={worker.name} 
                            className="size-11 rounded-full object-cover bg-slate-200" 
                          />
                          <span className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-card ${worker.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-heading font-bold text-base text-foreground leading-tight hover:text-primary transition-colors truncate">{worker.name}</h3>
                          <span className="text-sm text-muted-foreground block font-mono mt-0.5 truncate">{worker.id}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-sm text-muted-foreground bg-muted/20 px-3 py-1.5 rounded-xl">
                      <span>Location</span>
                      <span className="font-semibold text-foreground">{worker.country}</span>
                    </div>

                    {/* Level Progress */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-sm">
                        <span className="bg-primary/10 text-primary border-none rounded px-1.5 py-0.5 font-bold uppercase tracking-wider">
                          Level {worker.currentLevel}
                        </span>
                        <span className="font-mono text-muted-foreground font-bold">{worker.xp.toLocaleString()} XP</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, (worker.xp % 1000) / 10)}%` }}
                          transition={{ duration: 0.6, delay: 0.1 }}
                          className="bg-primary h-full rounded-full" 
                        />
                      </div>
                    </div>

                    {/* Verification Indicators */}
                    <div className="flex gap-1.5 pt-1">
                      <span 
                        title={worker.verificationStatus.email ? 'Email Verified' : 'Email Unverified'}
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          worker.verificationStatus.email 
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' 
                            : 'bg-muted text-muted-foreground/60'
                        }`}
                      >
                        @ Email
                      </span>
                      <span 
                        title={worker.verificationStatus.phone ? 'Phone Verified' : 'Phone Unverified'}
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          worker.verificationStatus.phone 
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' 
                            : 'bg-muted text-muted-foreground/60'
                        }`}
                      >
                        # Phone
                      </span>
                      <span 
                        title={worker.verificationStatus.identity ? 'Identity KYC Verified' : 'Identity KYC Unverified'}
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          worker.verificationStatus.identity 
                            ? 'bg-purple-50 text-purple-600 dark:bg-purple-950/20 dark:text-purple-400' 
                            : 'bg-muted text-muted-foreground/60'
                        }`}
                      >
                        ID KYC
                      </span>
                    </div>
                  </div>

                  {/* Financial & Quick actions footer */}
                  <div className="mt-auto">
                    <div className="px-5 py-3.5 flex items-center justify-between bg-muted/10">
                      <div>
                        <span className="text-xs text-muted-foreground block font-semibold uppercase tracking-wider">Available</span>
                        <span className="text-sm font-bold font-mono text-foreground">₦{worker.walletBalance.toLocaleString()}</span>
                      </div>
                      {worker.pendingBalance > 0 && (
                        <div className="text-right">
                          <span className="text-xs text-amber-500 block font-semibold uppercase tracking-wider">Pending</span>
                          <span className="text-sm font-bold font-mono text-amber-500">₦{worker.pendingBalance.toLocaleString()}</span>
                        </div>
                      )}
                    </div>

                    <div className="px-5 py-3 flex gap-2 justify-between bg-muted/30 rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedWorkers.includes(worker.id)}
                          onChange={(e) => handleSelectWorker(worker.id, e.target.checked)}
                          className="rounded border-none bg-muted focus:ring-primary size-4"
                        />
                        <span className="text-sm ml-1.5 text-muted-foreground font-semibold">Select</span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setActiveDrawerWorker(worker)}
                          className="bg-card text-foreground hover:bg-muted font-bold rounded-lg text-sm px-2.5 py-1.5 shadow-sm transition-all border-none cursor-pointer"
                        >
                          Manage
                        </button>
                        <button
                          onClick={() => handleToggleFreeze(worker)}
                          className={`text-sm font-bold px-2.5 py-1.5 rounded-lg transition-all border-none cursor-pointer ${
                            worker.isActive 
                              ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400' 
                              : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400'
                          }`}
                        >
                          {worker.isActive ? 'Freeze' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        </AnimatePresence>
      ) : (
        <div className="bg-card rounded-2xl shadow-md overflow-hidden border-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 w-10">
                    <input
                      type="checkbox"
                      checked={selectedWorkers.length === paginatedWorkers.length && paginatedWorkers.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-none bg-muted focus:ring-primary size-4"
                    />
                  </th>
                  <th className="p-4">Worker ID / Earner</th>
                  <th className="p-4">Location</th>
                  <th className="p-4 text-center">Progress (Lvl/XP)</th>
                  <th className="p-4 text-right">Wallet Balance</th>
                  <th className="p-4">Verification</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-muted/10">
                {paginatedWorkers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-sm text-muted-foreground border-none">
                      No matching earners found. Adjust your search keywords or filters.
                    </td>
                  </tr>
                ) : (
                  paginatedWorkers.map(worker => (
                    <tr 
                      key={worker.id} 
                      className="hover:bg-muted/30 group transition-all cursor-pointer border-none"
                      onClick={() => setActiveDrawerWorker(worker)}
                    >
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedWorkers.includes(worker.id)}
                          onChange={(e) => handleSelectWorker(worker.id, e.target.checked)}
                          className="rounded border-none bg-muted focus:ring-primary size-4"
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img 
                            src={worker.avatar} 
                            alt={worker.name} 
                            className="size-8 rounded-full bg-slate-200 object-cover group-hover:scale-105 transition-transform" 
                          />
                          <div>
                            <span className="font-semibold text-sm text-foreground block">{worker.name}</span>
                            <span className="text-sm text-muted-foreground block font-mono">{worker.id}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground">
                        {worker.country}
                      </td>
                      <td className="p-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className="bg-primary/10 text-primary border-none rounded text-sm px-1.5 font-bold">
                            Lvl {worker.currentLevel}
                          </span>
                          <span className="text-sm text-muted-foreground mt-1 font-mono">{worker.xp.toLocaleString()} XP</span>
                        </div>
                      </td>
                      <td className="p-4 text-right font-semibold text-sm font-mono">
                        <div>
                          <span>₦{worker.walletBalance.toLocaleString()}</span>
                          {worker.pendingBalance > 0 && (
                            <span className="text-sm text-amber-500 block font-normal">
                              (₦{worker.pendingBalance.toLocaleString()} pending)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex gap-1.5">
                          <span 
                            title="Email Verification"
                            className={`size-5 rounded-full flex items-center justify-center text-xs font-bold ${
                              worker.verificationStatus.email 
                                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' 
                                : 'bg-muted text-muted-foreground/60'
                            }`}
                          >
                            @
                          </span>
                          <span 
                            title="Phone Verification"
                            className={`size-5 rounded-full flex items-center justify-center text-xs font-bold ${
                              worker.verificationStatus.phone 
                                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/20 dark:text-emerald-400' 
                                : 'bg-muted text-muted-foreground/60'
                            }`}
                          >
                            #
                          </span>
                          <span 
                            title="KYC Verification"
                            className={`size-5 rounded-full flex items-center justify-center text-xs font-bold ${
                              worker.verificationStatus.identity 
                                ? 'bg-purple-50 text-purple-600 dark:bg-purple-950/20 dark:text-purple-400' 
                                : 'bg-muted text-muted-foreground/60'
                            }`}
                          >
                            ID
                          </span>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                          worker.isActive 
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' 
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400'
                        }`}>
                          <span className={`size-1.5 rounded-full ${worker.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          {worker.isActive ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => setActiveDrawerWorker(worker)}
                          className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg transition-all border-none"
                        >
                          <MoreVertical className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-card rounded-2xl shadow-md px-5 py-4 flex items-center justify-between text-sm border-none">
          <span className="text-muted-foreground">
            Showing <strong className="text-foreground">{(currentPage - 1) * itemsPerPage + 1}</strong> to <strong className="text-foreground">{Math.min(currentPage * itemsPerPage, filteredWorkers.length)}</strong> of <strong className="text-foreground">{filteredWorkers.length}</strong> earners
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(currentPage - 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 disabled:hover:bg-muted font-semibold transition-all border-none cursor-pointer"
            >
              Previous
            </button>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(currentPage + 1)}
              className="bg-muted hover:bg-muted/80 text-foreground rounded-xl px-4 py-2 disabled:opacity-40 disabled:hover:bg-muted font-semibold transition-all border-none cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Slide-out details drawer / overlay */}
      {activeDrawerWorker && (
        <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
          <div className="absolute inset-0 overflow-hidden">
            {/* Overlay backdrop */}
            <div 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" 
              onClick={() => setActiveDrawerWorker(null)}
            />

            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-full max-w-lg transform transition-all duration-300 ease-in-out bg-card shadow-2xl flex flex-col justify-between rounded-l-3xl border-none">
                
                {/* Drawer Header */}
                <div className="px-6 py-5 bg-muted/20 flex items-center justify-between border-none">
                  <div className="flex items-center gap-3">
                    <img 
                      src={activeDrawerWorker.avatar} 
                      alt={activeDrawerWorker.name} 
                      className="size-10 rounded-full bg-slate-200" 
                    />
                    <div>
                      <h2 className="text-lg font-heading font-semibold text-foreground">{activeDrawerWorker.name}</h2>
                      <span className="text-sm text-muted-foreground font-mono">{activeDrawerWorker.id}</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setActiveDrawerWorker(null)}
                    className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-all border-none"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {/* Drawer Contents */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
                  {/* Account Status Flags */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl p-3 bg-muted/20 space-y-1.5 border-none">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">Security Status</span>
                      <div className="flex items-center gap-1.5 text-sm text-foreground font-medium">
                        {activeDrawerWorker.twoFactorEnabled ? (
                          <>
                            <Shield className="size-4 text-emerald-500" />
                            <span>2FA Enforced</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="size-4 text-amber-500" />
                            <span>2FA Bypass Active</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="rounded-2xl p-3 bg-muted/20 space-y-1.5 border-none">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">KYC Verification</span>
                      <div className="flex items-center gap-1.5 text-sm text-foreground font-medium">
                        {activeDrawerWorker.verificationStatus.identity ? (
                          <>
                            <CheckCircle2 className="size-4 text-purple-600" />
                            <span>Level 2 Verified</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="size-4 text-amber-500" />
                            <span>Level 1 Basic</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Financial Wallets Info */}
                  <div className="rounded-2xl p-4 bg-muted/10 space-y-4 border-none">
                    <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Balances & Bank Transfer Details</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-sm text-muted-foreground">Available balance</span>
                        <div className="text-xl font-bold font-mono text-foreground mt-0.5">
                          ₦{activeDrawerWorker.walletBalance.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <span className="text-sm text-muted-foreground">Escrow (Pending check)</span>
                        <div className="text-xl font-bold font-mono text-amber-500 mt-0.5">
                          ₦{activeDrawerWorker.pendingBalance.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-muted/10 pt-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Settlement Bank</span>
                        <span className="font-semibold">{activeDrawerWorker.bankDetails.bankName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Account Name</span>
                        <span className="font-semibold">{activeDrawerWorker.bankDetails.accountName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Account Number</span>
                        <span className="font-semibold font-mono">{activeDrawerWorker.bankDetails.accountNumber}</span>
                      </div>
                    </div>
                  </div>

                  {/* Incentives, Streak stats */}
                  <div className="rounded-2xl p-4 bg-muted/10 space-y-4 border-none">
                    <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">Daily Streaks & Engagement</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="space-y-1">
                        <span className="text-muted-foreground block text-sm">Current Daily Streak</span>
                        <div className="text-base font-bold text-foreground font-mono">
                          🔥 {activeDrawerWorker.currentStreak} Days
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-muted-foreground block text-sm">Longest Ever Streak</span>
                        <div className="text-base font-bold text-muted-foreground font-mono">
                          🏆 {activeDrawerWorker.longestStreak} Days
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-sm text-muted-foreground font-medium block">Unlock Badges</span>
                      <div className="flex flex-wrap gap-2">
                        {activeDrawerWorker.badges.map((badge, idx) => (
                          <span 
                            key={idx}
                            className="bg-card text-sm font-semibold text-foreground px-2.5 py-1 rounded-xl flex items-center gap-1 shadow-sm border-none"
                          >
                            <Award className="size-3 text-amber-500" />
                            {badge}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Manual Wallet Adjustments */}
                  <form onSubmit={handleLedgerAdjustment} className="rounded-2xl p-4 bg-muted/10 space-y-3 border-none">
                    <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <CreditCard className="size-3.5" />
                      Manual Wallet Adjustment
                    </h3>
                    
                    <div className="flex gap-2">
                      <button 
                        type="button"
                        onClick={() => setLedgerType('Credit')}
                        className={`flex-1 py-2 text-sm font-semibold rounded-xl border-none transition-all cursor-pointer ${
                          ledgerType === 'Credit' 
                            ? 'bg-primary/15 text-primary' 
                            : 'bg-card text-muted-foreground'
                        }`}
                      >
                        <Plus className="inline size-3 mr-1" />
                        Credit
                      </button>
                      <button 
                        type="button"
                        onClick={() => setLedgerType('Debit')}
                        className={`flex-1 py-2 text-sm font-semibold rounded-xl border-none transition-all cursor-pointer ${
                          ledgerType === 'Debit' 
                            ? 'bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400' 
                            : 'bg-card text-muted-foreground'
                        }`}
                      >
                        <Minus className="inline size-3 mr-1" />
                        Debit
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-sm text-muted-foreground font-mono">₦</span>
                        <input
                          type="number"
                          placeholder="Amount in NGN"
                          value={ledgerAmount}
                          onChange={(e) => setLedgerAmount(e.target.value)}
                          className="w-full pl-7 pr-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Reason description..."
                        value={ledgerReason}
                        onChange={(e) => setLedgerReason(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 border-none"
                      />
                    </div>

                    {ledgerError && (
                      <div className="text-sm text-rose-500 font-semibold">{ledgerError}</div>
                    )}
                    {ledgerSuccess && (
                      <div className="text-sm text-emerald-600 font-semibold">{ledgerSuccess}</div>
                    )}

                    <button 
                      type="submit"
                      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-sm py-2 rounded-xl transition-all border-none cursor-pointer"
                    >
                      Post Ledger Entry
                    </button>
                  </form>

                  {/* Device session logs */}
                  <div className="space-y-3">
                    <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      <Smartphone className="size-3.5" />
                      Session & Devices
                    </h3>
                    <div className="divide-y divide-muted/10 rounded-2xl bg-muted/10 overflow-hidden border-none">
                      {activeDrawerWorker.sessions.map((sess) => (
                        <div key={sess.id} className="p-3 text-sm flex justify-between items-center hover:bg-muted/20 border-none">
                          <div>
                            <span className="font-medium text-foreground block">{sess.device}</span>
                            <span className="text-sm text-muted-foreground block font-mono mt-0.5">{sess.ip} • {sess.location}</span>
                          </div>
                          <span className="text-sm text-muted-foreground font-mono">{sess.lastActive}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Drawer Footer Actions */}
                <div className="px-6 py-5 bg-muted/20 flex gap-3 border-none">
                  <button
                    onClick={() => handleToggleFreeze(activeDrawerWorker)}
                    className={`flex-1 text-center py-2.5 text-sm font-bold rounded-xl border-none transition-all cursor-pointer ${
                      activeDrawerWorker.isActive 
                        ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/20 dark:text-rose-400' 
                        : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400'
                    }`}
                  >
                    {activeDrawerWorker.isActive ? 'Freeze Account' : 'Re-Activate Account'}
                  </button>
                  <button
                    onClick={() => handleToggle2FA(activeDrawerWorker)}
                    className="flex-1 bg-card hover:bg-muted text-foreground text-center py-2.5 text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 border-none cursor-pointer shadow-sm"
                  >
                    {activeDrawerWorker.twoFactorEnabled ? (
                      <>
                        <Unlock className="size-3.5" />
                        Bypass 2FA
                      </>
                    ) : (
                      <>
                        <Lock className="size-3.5" />
                        Enforce 2FA
                      </>
                    )}
                  </button>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
