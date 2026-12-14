import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderOpen,
  Link2,
  Loader2,
  Sheet,
  X,
} from 'lucide-react';
import {
  DRIVE_FOLDER_URL,
  getGasWebAppUrl,
  setGasWebAppUrl,
  SHEET_URL,
} from '../config';
import { testGasConnection } from '../services/sheetsApi';
import gasScriptRaw from '../../apps-script/Code.gs?raw';

interface SetupModalProps {
  open: boolean;
  onClose: () => void;
  onConnected: () => Promise<void>;
}

export const SetupModal: React.FC<SetupModalProps> = ({ open, onClose, onConnected }) => {
  const [url, setUrl] = useState<string>(() => getGasWebAppUrl());
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  if (!open) return null;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(gasScriptRaw);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatus({
        type: 'err',
        msg: 'Clipboard blocked. Copy the script from apps-script/Code.gs in the repository.',
      });
    }
  };

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setGasWebAppUrl('');
      setStatus({ type: 'ok', msg: 'Cleared URL — switched to Local Demo Mode.' });
      await onConnected();
      return;
    }

    setTesting(true);
    setStatus(null);
    try {
      const res = await testGasConnection(trimmed);
      if (!res.ok) {
        setStatus({ type: 'err', msg: res.error || 'Connection test failed.' });
        return;
      }
      setGasWebAppUrl(trimmed);
      setStatus({
        type: 'ok',
        msg: `Connected to Sheet "${res.sheetTitle}" & Drive Folder "${res.folderName}"!`,
      });
      await onConnected();
      setTimeout(() => onClose(), 900);
    } catch (err) {
      setStatus({
        type: 'err',
        msg:
          err instanceof Error
            ? err.message
            : 'Could not reach the Apps Script URL. Verify deployment is set to "Anyone".',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Connect Google Sheet &amp; Drive Folder
              </h3>
              <p className="text-xs text-slate-500">
                Link your live &ldquo;Records&rdquo; &amp; &ldquo;Sweeper Name&rdquo; tabs via
                Google Apps Script
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Quick Resource Links */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={SHEET_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100/70"
            >
              <span className="flex items-center gap-2">
                <Sheet className="h-4 w-4 text-emerald-600" />
                Open Target Google Sheet
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <a
              href={DRIVE_FOLDER_URL}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/60 px-4 py-3 text-xs font-semibold text-sky-800 transition hover:bg-sky-100/70"
            >
              <span className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-sky-600" />
                Open Drive Attachments Folder
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* 4-Step Guide */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                1-Minute Apps Script Setup
              </h4>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-2xs ring-1 ring-slate-200 transition hover:bg-indigo-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Code.gs!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Code.gs Script
                  </>
                )}
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600">
              <li>
                Open your Google Sheet above &rarr; click{' '}
                <span className="font-semibold text-slate-800">
                  Extensions &rarr; Apps Script
                </span>
                .
              </li>
              <li>
                Replace any existing code with the copied{' '}
                <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">Code.gs</code>{' '}
                (already pre-configured with your Sheet ID &amp; Drive Folder ID) and save.
              </li>
              <li>
                Click <span className="font-semibold text-slate-800">Deploy &rarr; New deployment</span>{' '}
                &rarr; select type <span className="font-semibold text-slate-800">Web app</span>,
                set <em>Execute as: Me</em> and <em>Who has access: Anyone</em>.
              </li>
              <li>Authorize Sheets &amp; Drive access, copy the Web App URL, and paste it below.</li>
              <li>
                <strong>Tip for Vercel:</strong> Add{' '}
                <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">
                  VITE_GAS_WEBAPP_URL
                </code>{' '}
                in Vercel Environment Variables so every device opens pre-connected.
              </li>
            </ol>
          </div>

          {/* URL Form */}
          <form onSubmit={handleSaveAndTest} className="space-y-3">
            <label
              htmlFor="gas-url-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Google Apps Script Web App URL
            </label>
            <input
              id="gas-url-input"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-medium text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-xs"
            />

            {status && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  status.type === 'ok'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {status.type === 'ok' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{status.msg}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUrl('');
                  setGasWebAppUrl('__DEMO__');
                  setStatus({ type: 'ok', msg: 'Switched to Local Demo Mode.' });
                  onConnected();
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                Use Demo Mode
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={testing}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {testing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Testing &amp; Connecting...
                    </>
                  ) : (
                    'Test & Save Connection'
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
