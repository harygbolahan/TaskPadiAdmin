import { useEffect, useState } from 'react';
import {
  Search,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Layers,
  BookOpen,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import { ApiError } from '../lib/apiClient';
import { workerApi } from '../lib/api/worker';
import { ledgerApi, type LedgerAccountItem, type LedgerEntryItem, type LedgerAccountType, type LedgerReconciliation } from '../lib/api/ledger';
import type { PageInfo } from '../lib/api/worker';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

const TYPE_LABEL: Record<LedgerAccountType, string> = {
  WORKER_PENDING: 'Pending Escrow',
  WORKER_AVAILABLE: 'Available Wallet',
  WORKER_BONUS: 'Bonus Pool',
  SYSTEM: 'System Ledger',
};

function formatKobo(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function WalletTransactions() {
  const [reconciliation, setReconciliation] = useState<LedgerReconciliation | null>(null);
  const [reconciliationError, setReconciliationError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [matchedWorkerName, setMatchedWorkerName] = useState('');
  const [typeFilter, setTypeFilter] = useState<LedgerAccountType | 'ALL'>('ALL');

  const [accounts, setAccounts] = useState<LedgerAccountItem[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState('');
  const [accountsPage, setAccountsPage] = useState(1);
  const [accountsPageInfo, setAccountsPageInfo] = useState<PageInfo | null>(null);

  const [activeAccount, setActiveAccount] = useState<LedgerAccountItem | null>(null);
  const [entries, setEntries] = useState<LedgerEntryItem[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesError, setEntriesError] = useState('');
  const [entriesPage, setEntriesPage] = useState(1);
  const [entriesPageInfo, setEntriesPageInfo] = useState<PageInfo | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setReconciliation(await ledgerApi.reconciliation());
      } catch (err) {
        setReconciliationError(errorMessage(err));
      }
    })();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    async function resolveWorkerUuid(): Promise<string | undefined> {
      if (!debouncedSearch.trim()) { if (!cancelled) setMatchedWorkerName(''); return undefined; }
      const result = await workerApi.list({ search: debouncedSearch, per_page: 5 });
      if (!cancelled) setMatchedWorkerName(result.data[0]?.full_name ?? '');
      return result.data[0]?.uuid;
    }
    async function load() {
      setAccountsLoading(true);
      setAccountsError('');
      try {
        const workerUuid = await resolveWorkerUuid();
        const result = await ledgerApi.accounts({
          type: typeFilter === 'ALL' ? undefined : typeFilter,
          worker_uuid: workerUuid,
          page: accountsPage,
          per_page: 15,
        });
        if (!cancelled) {
          setAccounts(result.data);
          setAccountsPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setAccountsError(errorMessage(err));
      } finally {
        if (!cancelled) setAccountsLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [debouncedSearch, typeFilter, accountsPage]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeAccount) { setEntries([]); setEntriesPageInfo(null); return; }
      setEntriesLoading(true);
      setEntriesError('');
      try {
        const result = await ledgerApi.entries(activeAccount.uuid, entriesPage);
        if (!cancelled) {
          setEntries(result.data);
          setEntriesPageInfo(result.pageInfo);
        }
      } catch (err) {
        if (!cancelled) setEntriesError(errorMessage(err));
      } finally {
        if (!cancelled) setEntriesLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [activeAccount, entriesPage]);

  function selectAccount(account: LedgerAccountItem) {
    setActiveAccount(account);
    setEntriesPage(1);
  }

  return (
    <div className="space-y-6 font-sans max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-foreground">Platform Ledger & Double-Entry Explorer</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Audit system-wide double-entry accounts, verify ledger reconciliation health, and inspect audit trail entries in real time.
          </p>
        </div>
      </div>

      {/* Reconciliation Status Banner */}
      {reconciliationError ? (
        <div className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 p-4 rounded-2xl text-sm font-semibold border border-rose-200">
          {reconciliationError}
        </div>
      ) : reconciliation && (
        <div
          className={`rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold border ${
            reconciliation.balanced
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400 border-emerald-200/50'
              : 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-400 border-rose-200/50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {reconciliation.balanced ? (
              <div className="p-1.5 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="size-5" />
              </div>
            ) : (
              <div className="p-1.5 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 shrink-0">
                <ShieldAlert className="size-5" />
              </div>
            )}
            <div>
              <span className="font-bold text-sm block">
                {reconciliation.balanced ? 'System Ledger Balanced' : 'Ledger Drift Warning'}
              </span>
              <span className="text-xs font-normal opacity-90 block">
                {reconciliation.balanced
                  ? 'Double-entry accounting integrity verified across all earner wallets and system escrow accounts.'
                  : `Unbalanced ledger drift detected across ${reconciliation.drift.length} account(s). Audit required.`}
              </span>
            </div>
          </div>

          <span className="text-xs font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-card shadow-xs shrink-0">
            {reconciliation.balanced ? 'Verified' : 'Drift Alert'}
          </span>
        </div>
      )}

      {/* Main 2-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Accounts Browser Column (Col 5) */}
        <div className="lg:col-span-5 bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden flex flex-col h-[540px]">
          <div className="p-4 bg-muted/20 border-b border-border/30 space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by worker name or code..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setAccountsPage(1); }}
                className="w-full pl-10 pr-3 py-2.5 border-none rounded-xl text-sm bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 shadow-xs"
              />
            </div>

            {debouncedSearch.trim() && (
              <span className="text-xs text-muted-foreground font-medium block">
                {matchedWorkerName ? `Filtering accounts for: ${matchedWorkerName}` : 'No matching worker found.'}
              </span>
            )}

            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value as LedgerAccountType | 'ALL'); setAccountsPage(1); }}
              className="w-full text-xs sm:text-sm border-none rounded-xl px-3 py-2.5 bg-card font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground cursor-pointer shadow-xs"
            >
              <option value="ALL">All Account Types</option>
              <option value="WORKER_AVAILABLE">Available Wallet</option>
              <option value="WORKER_PENDING">Pending Escrow</option>
              <option value="WORKER_BONUS">Bonus Pool</option>
              <option value="SYSTEM">System Ledger</option>
            </select>
          </div>

          {accountsError && <div className="p-4 text-xs font-bold text-rose-500 bg-rose-50">{accountsError}</div>}

          <div className="flex-1 overflow-y-auto divide-y divide-border/20 text-xs sm:text-sm">
            {accountsLoading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-xs font-medium text-muted-foreground">Loading accounts...</span>
              </div>
            ) : accounts.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">No ledger accounts found matching filters.</div>
            ) : (
              accounts.map((account) => {
                const isSelected = activeAccount?.uuid === account.uuid;
                return (
                  <div
                    key={account.uuid}
                    onClick={() => selectAccount(account)}
                    className={`p-4 hover:bg-muted/30 transition-all cursor-pointer space-y-1 ${
                      isSelected ? 'bg-primary/10 border-l-4 border-primary' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-bold text-sm text-foreground truncate">
                        {account.owner?.full_name ?? account.code ?? 'System Account'}
                      </span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0 uppercase tracking-wider">
                        {TYPE_LABEL[account.type]}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground font-mono block truncate">
                      UUID: #{account.uuid.slice(0, 8)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {accountsPageInfo && accountsPageInfo.lastPage > 1 && (
            <div className="p-3 bg-muted/20 border-t border-border/30 flex items-center justify-between text-xs font-semibold">
              <button
                disabled={accountsPage === 1}
                onClick={() => setAccountsPage((p) => p - 1)}
                className="p-1.5 rounded-lg hover:bg-card disabled:opacity-40 cursor-pointer transition-all border-none bg-transparent"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-muted-foreground font-mono">
                Page {accountsPageInfo.currentPage} of {accountsPageInfo.lastPage}
              </span>
              <button
                disabled={accountsPage === accountsPageInfo.lastPage}
                onClick={() => setAccountsPage((p) => p + 1)}
                className="p-1.5 rounded-lg hover:bg-card disabled:opacity-40 cursor-pointer transition-all border-none bg-transparent"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </div>

        {/* Entries Column (Col 7) */}
        <div className="lg:col-span-7 bg-card rounded-2xl shadow-sm border border-border/40 overflow-hidden flex flex-col h-[540px]">
          <div className="p-4 bg-muted/20 border-b border-border/30">
            <h3 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <BookOpen className="size-4 text-primary" />
              {activeAccount
                ? `Entries — ${activeAccount.owner?.full_name ?? activeAccount.code ?? activeAccount.uuid.slice(0, 8)}`
                : 'Select an account to inspect entries'}
            </h3>
          </div>

          {!activeAccount ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Layers className="size-12 text-muted-foreground/30 mx-auto" />
              <div className="text-base font-bold text-foreground">No Account Selected</div>
              <p className="text-xs text-muted-foreground max-w-sm">
                Select a ledger account from the left browser to view detailed double-entry transactions and balance audit trail.
              </p>
            </div>
          ) : entriesLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <Loader2 className="size-8 animate-spin text-primary" />
              <span className="text-sm font-medium text-muted-foreground">Loading entry audit trail...</span>
            </div>
          ) : entriesError ? (
            <div className="p-6 text-sm text-rose-500 font-semibold">{entriesError}</div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse min-w-[500px]">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/30 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider sticky top-0 bg-card z-10">
                      <th className="p-3.5">Description</th>
                      <th className="p-3.5 text-right">Amount (₦)</th>
                      <th className="p-3.5 text-right">Balance After</th>
                      <th className="p-3.5 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20 text-xs sm:text-sm">
                    {entries.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-12 text-center text-muted-foreground">
                          No transaction entries recorded for this account.
                        </td>
                      </tr>
                    ) : (
                      entries.map((entry) => (
                        <tr key={entry.uuid} className="hover:bg-muted/30 transition-all">
                          <td className="p-3.5">
                            <span className="font-semibold text-foreground block leading-snug">
                              {entry.transaction.description ?? entry.transaction.type}
                            </span>
                            <span className="text-[11px] text-muted-foreground font-mono block">
                              Type: {entry.transaction.type}
                            </span>
                          </td>
                          <td className="p-3.5 text-right font-mono font-bold">
                            <span
                              className={`inline-flex items-center gap-0.5 ${
                                entry.amount_kobo >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {entry.amount_kobo >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownLeft className="size-3.5" />}
                              {entry.amount_kobo >= 0 ? '+' : ''}{formatKobo(entry.amount_kobo)}
                            </span>
                          </td>
                          <td className="p-3.5 text-right font-mono font-semibold text-muted-foreground">
                            {entry.balance_after_kobo !== null ? formatKobo(entry.balance_after_kobo) : '—'}
                          </td>
                          <td className="p-3.5 text-right font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {entry.created_at ? new Date(entry.created_at).toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {entriesPageInfo && entriesPageInfo.lastPage > 1 && (
                <div className="p-3 bg-muted/20 border-t border-border/30 flex items-center justify-between text-xs font-semibold">
                  <button
                    disabled={entriesPage === 1}
                    onClick={() => setEntriesPage((p) => p - 1)}
                    className="p-1.5 rounded-lg hover:bg-card disabled:opacity-40 cursor-pointer transition-all border-none bg-transparent"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <span className="text-muted-foreground font-mono">
                    Page {entriesPageInfo.currentPage} of {entriesPageInfo.lastPage}
                  </span>
                  <button
                    disabled={entriesPage === entriesPageInfo.lastPage}
                    onClick={() => setEntriesPage((p) => p + 1)}
                    className="p-1.5 rounded-lg hover:bg-card disabled:opacity-40 cursor-pointer transition-all border-none bg-transparent"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
