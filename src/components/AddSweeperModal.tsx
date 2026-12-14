import React, { useEffect, useRef, useState } from 'react';
import { Loader2, UserPlus, X } from 'lucide-react';

interface AddSweeperModalProps {
  open: boolean;
  existingSweepers: string[];
  onClose: () => void;
  onAdd: (name: string) => Promise<void>;
}

const AddSweeperDialogBody: React.FC<Omit<AddSweeperModalProps, 'open'>> = ({
  existingSweepers,
  onClose,
  onAdd,
}) => {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a sweeper name.');
      return;
    }
    const alreadyExists = existingSweepers.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      setError(`"${trimmed}" is already in the Sweeper Name list.`);
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onAdd(trimmed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add sweeper.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Add New Sweeper</h3>
              <p className="text-xs text-slate-500">
                Appends directly to Column A of the &ldquo;Sweeper Name&rdquo; tab
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="new-sweeper-input"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Sweeper Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              ref={inputRef}
              id="new-sweeper-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Suresh Kumar"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-base text-slate-900 transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
            />
            {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  Save Sweeper
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const AddSweeperModal: React.FC<AddSweeperModalProps> = ({
  open,
  existingSweepers,
  onClose,
  onAdd,
}) => {
  if (!open) return null;
  return (
    <AddSweeperDialogBody
      existingSweepers={existingSweepers}
      onClose={onClose}
      onAdd={onAdd}
    />
  );
};
