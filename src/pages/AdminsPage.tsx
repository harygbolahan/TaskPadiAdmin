import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  Trash2, 
  Sliders, 
  UserX, 
  UserCheck, 
  Plus, 
  X,
  ShieldAlert
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface AdminsPageProps {
  onAddAuditLog: (log: AuditLog) => void;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'Super Admin' | 'Finance Manager' | 'Support Agent';
  status: 'Active' | 'Suspended';
  dateCreated: string;
}

export default function AdminsPage({
  onAddAuditLog
}: AdminsPageProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreatorOpen, setIsCreatorOpen] = useState(false);
  
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'Super Admin' | 'Finance Manager' | 'Support Agent'>('Support Agent');
  const [creatorError, setCreatorError] = useState('');

  // Admin list state
  const [admins, setAdmins] = useState<AdminUser[]>([
    { id: 'ADM-101', name: 'Ops Manager', email: 'ops@tasker.com', role: 'Super Admin', status: 'Active', dateCreated: '2026-01-10T09:00:00Z' },
    { id: 'ADM-102', name: 'Finance Lead', email: 'finance@tasker.com', role: 'Finance Manager', status: 'Active', dateCreated: '2026-03-12T10:15:00Z' },
    { id: 'ADM-103', name: 'Support Rep', email: 'support@tasker.com', role: 'Support Agent', status: 'Active', dateCreated: '2026-05-20T14:30:00Z' }
  ]);

  const handleCreateAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorError('');

    if (!newName.trim() || !newEmail.trim()) {
      setCreatorError('Fill in all admin user inputs');
      return;
    }

    if (admins.find(a => a.email === newEmail.trim())) {
      setCreatorError('Email address already associated with an admin account');
      return;
    }

    const newAdmin: AdminUser = {
      id: `ADM-${Math.floor(100 + Math.random() * 900)}`,
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      status: 'Active',
      dateCreated: new Date().toISOString()
    };

    setAdmins([...admins, newAdmin]);
    setIsCreatorOpen(false);
    
    // reset
    setNewName('');
    setNewEmail('');
    setNewRole('Support Agent');

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Create Admin User',
      details: `Created new administrative account for: ${newAdmin.name} (${newAdmin.email}) under role: ${newAdmin.role}`,
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  const handleToggleStatus = (id: string) => {
    const updated = admins.map(a => {
      if (a.id === id) {
        const nextState = a.status === 'Active' ? 'Suspended' as const : 'Active' as const;
        onAddAuditLog({
          id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
          action: nextState === 'Suspended' ? 'Suspend Admin User' : 'Reactivate Admin User',
          details: `${nextState === 'Suspended' ? 'Suspended' : 'Reactivated'} administrative account for ${a.name} (${a.email})`,
          adminName: 'Super Admin',
          timestamp: new Date().toISOString(),
          status: 'Success'
        });
        return { ...a, status: nextState };
      }
      return a;
    });
    setAdmins(updated);
  };

  const filteredAdmins = admins.filter(a => 
    a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">System Administrators Directory</h1>
          <p className="text-sm text-muted-foreground">Manage internal administrative access tokens, audit active logins, and suspend/activate accounts.</p>
        </div>
        <button
          onClick={() => setIsCreatorOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-4" />
          Add Administrator
        </button>
      </div>

      {/* Filter */}
      <div className="bg-card rounded-2xl p-6 shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search admins by name or email signature..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border-none rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm overflow-hidden max-w-4xl">
        <div className="overflow-x-auto text-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Admin ID</th>
                <th className="p-4">Full Name / Email</th>
                <th className="p-4">Authorization Role</th>
                <th className="p-4">Created Date</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-sans font-medium text-foreground">
              {filteredAdmins.map(a => (
                <tr key={a.id} className="hover:bg-muted/10 transition-all">
                  <td className="p-4 font-mono text-muted-foreground">{a.id}</td>
                  <td className="p-4">
                    <div>
                      <span className="font-semibold block">{a.name}</span>
                      <span className="text-sm text-muted-foreground font-mono">{a.email}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="bg-secondary text-primary border-none px-2 py-0.5 rounded text-xs font-semibold">
                      {a.role}
                    </span>
                  </td>
                  <td className="p-4 text-muted-foreground">{new Date(a.dateCreated).toLocaleDateString()}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                      a.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-1.5 justify-center">
                      <button
                        onClick={() => handleToggleStatus(a.id)}
                        className={`text-sm font-bold px-2 py-1 rounded transition-all cursor-pointer ${
                          a.status === 'Active' 
                            ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 dark:bg-rose-950/20' 
                            : 'bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/20'
                        }`}
                      >
                        {a.status === 'Active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Creator modal */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsCreatorOpen(false)} />
          
          <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
            <h3 className="text-base font-heading font-semibold text-foreground flex items-center gap-2 mb-2">
              <ShieldAlert className="size-5 text-primary" />
              Add Administrator User
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Provision administrative access permissions for operations team members.
            </p>

            <form onSubmit={handleCreateAdmin} className="space-y-4 font-sans text-sm">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Yusuf Mabrook"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Corporate Email</label>
                <input
                  type="email"
                  placeholder="e.g. yusuf@tasker.com"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">Authorization Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full border-none p-2.5 rounded-xl text-sm bg-muted/40 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/45 font-medium"
                >
                  <option value="Super Admin">Super Admin (All scopes minus themes)</option>
                  <option value="Finance Manager">Finance Manager (Ledgers, Payouts queue)</option>
                  <option value="Support Agent">Support Agent (KYC, Support tickets inbox)</option>
                </select>
              </div>

              {creatorError && (
                <div className="text-sm text-rose-500 font-semibold">{creatorError}</div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatorOpen(false)}
                  className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Provision User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
