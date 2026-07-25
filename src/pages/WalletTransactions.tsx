import { useEffect, useState } from 'react';
import {
  Search,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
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
  WORKER_PENDING: 'Pending',
  WORKER_AVAILABLE: 'Available',
  WORKER_BONUS: 'Bonus',
  SYSTEM: 'System',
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-tight">Ledger Explorer</h1>
        <p className="text-sm text-muted-foreground">Browse chart-of-accounts entries and verify system-wide balance integrity.</p>
      </div>

      {reconciliationError ? (
        <div className="text-sm text-rose-500 font-semibold">{reconciliationError}</div>
      ) : reconciliation && (
        <div className={`rounded-2xl p-4 shadow-sm flex items-center gap-2.5 text-sm font-semibold ${reconciliation.balanced ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'}`}>
          {reconciliation.balanced ? <ShieldCheck className="size-4.5" /> : <ShieldAlert className="size-4.5" />}
          {reconciliation.balanced ? 'Ledger is balanced — no drift detected.' : `Ledger drift detected across ${reconciliation.drift.length} account(s).`}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Accounts browser */}
        <div className="lg:col-span-5 bg-card rounded-2xl shadow-sm overflow-hidden flex flex-col h-130">
          <div className="p-4 bg-muted/20 space-y-3">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by worker name..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setAccountsPage(1); }}
                className="w-full pl-8 pr-3 py-2 border-none rounded-xl text-sm bg-muted/40 focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
              />
            </div>
            {debouncedSearch.trim() && (
              <span className="text-xs text-muted-foreground font-medium block">
                {matchedWorkerName ? `Filtering to accounts for: ${matchedWorkerName}` : 'No matching worker found.'}
              </span>
            )}
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value as LedgerAccountType | 'ALL'); setAccountsPage(1); }}
              className="w-full text-sm border-none rounded-xl px-2.5 py-2 bg-muted/40 font-medium focus:outline-none focus:ring-2 focus:ring-primary/45 text-foreground"
            >
              <option value="ALL">All Account Types</option>
              <option value="WORKER_AVAILABLE">Available</option>
              <option value="WORKER_PENDING">Pending</option>
              <option value="WORKER_BONUS">Bonus</option>
              <option value="SYSTEM">System</option>
            </select>
          </div>

          {accountsError && <div className="px-4 py-2 text-sm text-rose-500 font-semibold">{accountsError}</div>}

          <div className="flex-1 overflow-y-auto divide-y divide-border text-sm">
            {accountsLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-primary" /></div>
            ) : accounts.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No ledger accounts found.</div>
            ) : accounts.map(account => (
              <div
                key={account.uuid}
                onClick={() => selectAccount(account)}
                className={`p-4 hover:bg-muted/10 transition-all cursor-pointer ${activeAccount?.uuid === account.uuid ? 'bg-primary/5' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">{account.owner?.full_name ?? account.code ?? 'System Account'}</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{TYPE_LABEL[account.type]}</span>
                </div>
                <span className="text-sm text-muted-foreground font-mono block truncate">{account.uuid}</span>
              </div>
            ))}
          </div>

          {accountsPageInfo && accountsPageInfo.lastPage > 1 && (
            <div className="p-3 bg-muted/10 flex items-center justify-between text-sm">
              <button disabled={accountsPage === 1} onClick={() => setAccountsPage(p => p - 1)} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-40 cursor-pointer"><ChevronLeft className="size-4" /></button>
              <span className="text-muted-foreground text-xs">Page {accountsPageInfo.currentPage} / {accountsPageInfo.lastPage}</span>
              <button disabled={accountsPage === accountsPageInfo.lastPage} onClick={() => setAccountsPage(p => p + 1)} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-40 cursor-pointer"><ChevronRight className="size-4" /></button>
            </div>
          )}
        </div>

        {/* Entries */}
        <div className="lg:col-span-7 bg-card rounded-2xl shadow-sm overflow-hidden flex flex-col h-130">
          <div className="p-4 bg-muted/20">
            <h3 className="font-heading font-semibold text-xs text-muted-foreground uppercase tracking-wider">
              {activeAccount ? `Entries — ${activeAccount.owner?.full_name ?? activeAccount.code ?? activeAccount.uuid}` : 'Select an account to view its entries'}
            </h3>
          </div>

          {!activeAccount ? (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Choose an account on the left.</div>
          ) : entriesLoading ? (
            <div className="flex-1 flex items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
          ) : entriesError ? (
            <div className="p-6 text-sm text-rose-500 font-semibold">{entriesError}</div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider sticky top-0">
                      <th className="p-3">Description</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3 text-right">Balance After</th>
                      <th className="p-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {entries.length === 0 ? (
                      <tr><td colSpan={4} className="p-8 text-center text-sm text-muted-foreground">No entries recorded for this account.</td></tr>
                    ) : entries.map(entry => (
                      <tr key={entry.uuid} className="hover:bg-muted/10 transition-all">
                        <td className="p-3">
                          <span className="font-semibold text-foreground block">{entry.transaction.description ?? entry.transaction.type}</span>
                          <span className="text-xs text-muted-foreground">{entry.transaction.type}</span>
                        </td>
                        <td className={`p-3 text-right font-mono font-semibold ${entry.amount_kobo >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {entry.amount_kobo >= 0 ? '+' : ''}{formatKobo(entry.amount_kobo)}
                        </td>
                        <td className="p-3 text-right font-mono text-muted-foreground">{entry.balance_after_kobo !== null ? formatKobo(entry.balance_after_kobo) : '—'}</td>
                        <td className="p-3 text-muted-foreground">{entry.created_at ? new Date(entry.created_at).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {entriesPageInfo && entriesPageInfo.lastPage > 1 && (
                <div className="p-3 bg-muted/10 flex items-center justify-between text-sm">
                  <button disabled={entriesPage === 1} onClick={() => setEntriesPage(p => p - 1)} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-40 cursor-pointer"><ChevronLeft className="size-4" /></button>
                  <span className="text-muted-foreground text-xs">Page {entriesPageInfo.currentPage} / {entriesPageInfo.lastPage}</span>
                  <button disabled={entriesPage === entriesPageInfo.lastPage} onClick={() => setEntriesPage(p => p + 1)} className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-40 cursor-pointer"><ChevronRight className="size-4" /></button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
