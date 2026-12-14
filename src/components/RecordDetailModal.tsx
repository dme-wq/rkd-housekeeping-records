import React from 'react';
import {
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Hash,
  Moon,
  Paperclip,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { HousekeepingRecord } from '../types';

interface RecordDetailModalProps {
  record: HousekeepingRecord | null;
  onClose: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({ record, onClose }) => {
  if (!record) return null;

  const isMorning = record.shiftTiming.toLowerCase().includes('morning');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[20px] border border-black/[0.06] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="font-mono-id inline-flex items-center gap-1.5 rounded-lg bg-[#f5f5f7] px-2.5 py-1 text-xs font-semibold text-[#1d1d1f] ring-1 ring-black/[0.06]">
              <Hash className="h-3.5 w-3.5 text-[#0071e3]" />
              {record.uniqueId}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                isMorning
                  ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  : 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200'
              }`}
            >
              {isMorning ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              {record.shiftTiming}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Entry Date
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">{record.entryDate}</p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Sheet Timestamp
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {record.timestamp || '—'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <User className="h-3.5 w-3.5" />
                Sweeper Name
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">{record.sweeperName}</p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <Sparkles className="h-3.5 w-3.5" />
                Area / Cleaning Task
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-800">{record.areaTask}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <FileText className="h-3.5 w-3.5" />
              Notes / Remarks
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
              {record.notes || 'No remarks entered.'}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              <Paperclip className="h-3.5 w-3.5" />
              Photo &amp; PDF Attachments ({record.attachments.length})
            </div>
            {record.attachments.length === 0 ? (
              <p className="text-xs text-slate-400">No files attached to this record.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {record.attachments.map((att, idx) => (
                  <a
                    key={`${att.url}-${idx}`}
                    href={att.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {att.name || `Drive Attachment ${idx + 1}`}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
