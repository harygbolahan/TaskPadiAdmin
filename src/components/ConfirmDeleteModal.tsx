import { useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { ApiError } from '@/lib/apiClient';
import { toast } from '@/lib/ToastManager';

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Please try again.';
}

interface ConfirmDeleteModalProps {
  title: string;
  itemName: string;
  description?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
  onDeleted: () => void;
}

export function ConfirmDeleteModal({ title, itemName, description, onConfirm, onClose, onDeleted }: ConfirmDeleteModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onDeleted();
    } catch (err) {
      const msg = errorMessage(err);
      setError(msg);
      toast.error(`Failed to delete ${itemName}`, { description: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      <div className="bg-card rounded-2xl shadow-xl w-full max-w-md p-6 relative z-10 mx-4">
        <div className="flex items-center gap-2 mb-1">
          <div className="size-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="size-4.5" />
          </div>
          <h3 className="text-base font-heading font-semibold text-foreground">{title}</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          {description ?? <>Delete <span className="font-bold text-foreground">{itemName}</span>? This cannot be undone.</>}
        </p>
        {error && <div className="text-sm text-rose-500 font-semibold mb-3">{error}</div>}
        <div className="flex gap-2 justify-end pt-1">
          <button type="button" onClick={onClose} disabled={busy} className="bg-card border-none hover:bg-muted text-foreground text-sm font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer disabled:opacity-40">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={busy}
            className="bg-rose-500 hover:bg-rose-600 text-white text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
