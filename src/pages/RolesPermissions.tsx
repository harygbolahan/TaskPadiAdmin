import React, { useState } from 'react';
import { 
  Shield, 
  Check, 
  Settings,
  Lock,
  Plus,
  Trash2
} from 'lucide-react';
import type { AuditLog } from '../types/admin';

interface RolesPermissionsProps {
  onAddAuditLog: (log: AuditLog) => void;
}

export default function RolesPermissions({
  onAddAuditLog
}: RolesPermissionsProps) {
  const ROLES = ['Owner', 'Super Admin', 'Finance Manager', 'Support Agent'] as const;

  const PERMISSIONS = [
    { key: 'ledger', name: 'Audit platform ledger logs' },
    { key: 'moderate', name: 'Approve/Reject work submissions' },
    { key: 'withdraw', name: 'Approve cash payouts' },
    { key: 'earners', name: 'Freeze or manage worker accounts' },
    { key: 'tasks', name: 'Create/Archive campaign tasks' },
    { key: 'theme', name: 'Modify white-label CSS properties' }
  ];

  const [permissionsMatrix, setPermissionsMatrix] = useState<Record<string, Record<string, boolean>>>({
    Owner: { ledger: true, moderate: true, withdraw: true, earners: true, tasks: true, theme: true },
    'Super Admin': { ledger: true, moderate: true, withdraw: true, earners: true, tasks: true, theme: false },
    'Finance Manager': { ledger: true, moderate: false, withdraw: true, earners: false, tasks: false, theme: false },
    'Support Agent': { ledger: false, moderate: true, withdraw: false, earners: true, tasks: false, theme: false },
  });

  const [saved, setSaved] = useState(false);

  const handleMatrixToggle = (role: string, permissionKey: string) => {
    if (role === 'Owner') return; // Owner permissions cannot be modified
    setPermissionsMatrix({
      ...permissionsMatrix,
      [role]: {
        ...permissionsMatrix[role],
        [permissionKey]: !permissionsMatrix[role][permissionKey]
      }
    });
  };

  const handleSavePermissions = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);

    onAddAuditLog({
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      action: 'Update Permissions Matrix',
      details: 'Modified RBAC authorization permissions matrix for operational roles.',
      adminName: 'Super Admin',
      timestamp: new Date().toISOString(),
      status: 'Success'
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-semibold tracking-tight">Access Control Roles & Permissions</h1>
          <p className="text-sm text-muted-foreground">Configure Role-Based Access Control (RBAC) scopes, toggle system authorizations, and audit settings.</p>
        </div>
      </div>

      {/* Permissions Matrix Form */}
      <form onSubmit={handleSavePermissions} className="bg-card rounded-2xl p-6 shadow-sm max-w-4xl space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Lock className="size-4 text-primary" />
            RBAC Permissions Matrix
          </h2>
          
          <button
            type="submit"
            className="bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="size-4" />
            Save Permission Matrix
          </button>
        </div>

        {saved && (
          <div className="text-sm text-emerald-600 font-semibold font-sans">
            Permissions matrix updated and applied successfully!
          </div>
        )}

        <div className="overflow-x-auto text-sm font-sans">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-muted/40 border-none text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="p-4 w-64">Administrative Capability</th>
                {ROLES.map(role => (
                  <th key={role} className="p-4 text-center">{role}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-medium text-foreground">
              {PERMISSIONS.map(p => (
                <tr key={p.key} className="hover:bg-muted/10 transition-all">
                  <td className="p-4 font-semibold text-foreground">
                    {p.name}
                  </td>
                  {ROLES.map(role => {
                    const isAllowed = permissionsMatrix[role]?.[p.key] || false;
                    const isOwner = role === 'Owner';
                    return (
                      <td key={role} className="p-4 text-center">
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleMatrixToggle(role, p.key)}
                          className={`size-6 rounded border transition-all inline-flex items-center justify-center ${
                            isAllowed 
                              ? 'bg-primary/10 text-primary border-primary/30' 
                              : 'bg-muted text-muted-foreground'
                          } ${isOwner ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          {isAllowed && <Check className="size-3.5 stroke-[3px]" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>
    </div>
  );
}
