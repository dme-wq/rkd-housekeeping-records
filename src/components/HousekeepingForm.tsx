import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Moon,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_TASK_SUGGESTIONS,
  DRIVE_FOLDER_URL,
  getStoredSweeperTasks,
  rememberSweeperTask,
} from '../config';
import { optimizeAttachmentFile } from '../utils/imageCompress';
import type {
  AddRecordPayload,
  HousekeepingRecord,
  PendingFile,
  ShiftType,
} from '../types';
import { getTodayIso } from '../utils/date';
import { DatePicker } from './DatePicker';

interface HousekeepingFormProps {
  sweepers: string[];
  records: HousekeepingRecord[];
  sweeperName: string;
  onSweeperChange: (name: string) => void;
  onOpenAddSweeper: () => void;
  onSubmitRecord: (payload: AddRecordPayload) => Promise<HousekeepingRecord>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const HousekeepingForm: React.FC<HousekeepingFormProps> = ({
  sweepers,
  records,
  sweeperName,
  onSweeperChange,
  onOpenAddSweeper,
  onSubmitRecord,
}) => {
  const [entryDate, setEntryDate] = useState<string>(getTodayIso);
  const [shiftTiming, setShiftTiming] = useState<ShiftType>(() =>
    new Date().getHours() < 14 ? 'Morning Shift' : 'Evening Shift'
  );
  const [areaTask, setAreaTask] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [showDropdownSuggestions, setShowDropdownSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Build smart suggestions per sweeper (from live Sheet records + local memory + defaults)
  const smartSuggestions = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (val: string) => {
      const trimmed = val.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(trimmed);
      }
    };

    if (sweeperName) {
      // 1. Local remembered tasks for this sweeper
      const storedMap = getStoredSweeperTasks();
      (storedMap[sweeperName] || []).forEach(pushUnique);

      // 2. Historical tasks from Records tab for this sweeper (most recent first)
      for (let i = records.length - 1; i >= 0; i--) {
        if (records[i].sweeperName.toLowerCase() === sweeperName.toLowerCase()) {
          pushUnique(records[i].areaTask);
        }
      }
    }

    // 3. Default baseline cleaning tasks
    DEFAULT_TASK_SUGGESTIONS.forEach(pushUnique);
    return ordered;
  }, [sweeperName, records]);

  const filteredAutocomplete = useMemo(() => {
    const q = areaTask.trim().toLowerCase();
    if (!q) return smartSuggestions.slice(0, 7);
    return smartSuggestions.filter((item) => item.toLowerCase().includes(q)).slice(0, 7);
  }, [areaTask, smartSuggestions]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError('');

    const accepted: PendingFile[] = [];
    for (const file of Array.from(fileList)) {
      const isImage = file.type.startsWith('image/');
      const isPdf =
        file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isImage && !isPdf) {
        setError(`"${file.name}" skipped — only Images (JPG, PNG, WEBP) and PDF files are supported.`);
        continue;
      }
      if (file.size > 15 * 1024 * 1024) {
        setError(`"${file.name}" exceeds 15 MB limit.`);
        continue;
      }

      const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
      accepted.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        mimeType: file.type || (isPdf ? 'application/pdf' : 'image/jpeg'),
        size: file.size,
        previewUrl,
      });
    }

    if (accepted.length > 0) {
      setPendingFiles((prev) => [...prev, ...accepted]);
    }
  };

  const removeFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleReset = () => {
    pendingFiles.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    setEntryDate(getTodayIso());
    setAreaTask('');
    setNotes('');
    setPendingFiles([]);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessBanner('');

    if (!entryDate) {
      setError('Please select an Entry Date.');
      return;
    }
    if (!sweeperName.trim()) {
      setError('Please select a Sweeper Name (or click "+ Add Sweeper").');
      return;
    }
    if (!areaTask.trim()) {
      setError('Please enter or select an Area / Department / Cleaning Task.');
      return;
    }

    setSubmitting(true);
    try {
      const encodedAttachments = await Promise.all(
        pendingFiles.map((pf) => optimizeAttachmentFile(pf.file))
      );

      const created = await onSubmitRecord({
        entryDate,
        shiftTiming,
        sweeperName: sweeperName.trim(),
        areaTask: areaTask.trim(),
        notes: notes.trim(),
        attachments: encodedAttachments,
      });

      rememberSweeperTask(sweeperName.trim(), areaTask.trim());

      pendingFiles.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
      setAreaTask('');
      setNotes('');
      setPendingFiles([]);
      setSuccessBanner(
        `Record saved! Auto-assigned Unique ID: ${created.uniqueId} (${created.entryDate})`
      );
      setTimeout(() => setSuccessBanner(''), 7000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save housekeeping record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-sm shadow-slate-900/5">
      {/* Form Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-7">
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            New Housekeeping Entry
          </h2>
          <p className="text-xs text-slate-500">
            Timestamp &amp; sequential Unique ID are auto-generated on Google Sheet submission
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
          <Sparkles className="h-3.5 w-3.5" />
          Dynamic Sheet Form
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-7">
        {/* Alerts */}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
        {successBanner && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successBanner}</span>
          </div>
        )}

        {/* Row 1: Entry Date & Shift/Timing */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Entry Date */}
          <div className="md:col-span-5">
            <label
              htmlFor="entry-date-picker"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Entry Date <span className="text-rose-500">*</span>
            </label>
            <DatePicker id="entry-date-picker" value={entryDate} onChange={setEntryDate} />
          </div>

          {/* Shift / Timing Segmented Buttons */}
          <div className="md:col-span-7">
            <span className="mb-1.5 block text-xs font-semibold text-slate-700">
              Shift / Timing <span className="text-rose-500">*</span>
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShiftTiming('Morning Shift')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2.5 sm:px-4 sm:text-sm ${
                  shiftTiming === 'Morning Shift'
                    ? 'border-amber-400 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-900 shadow-sm ring-2 ring-amber-400/30'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    shiftTiming === 'Morning Shift'
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                </span>
                <span>Morning Shift</span>
              </button>

              <button
                type="button"
                onClick={() => setShiftTiming('Evening Shift')}
                className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2.5 sm:px-4 sm:text-sm ${
                  shiftTiming === 'Evening Shift'
                    ? 'border-indigo-500 bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-950 shadow-sm ring-2 ring-indigo-500/25'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                    shiftTiming === 'Evening Shift'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                </span>
                <span>Evening Shift</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Sweeper Name + Add Sweeper Button */}
        <div>
          <label
            htmlFor="sweeper-select"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Sweeper Name <span className="text-rose-500">*</span>
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <select
                id="sweeper-select"
                value={sweeperName}
                onChange={(e) => onSweeperChange(e.target.value)}
                className="min-h-[46px] w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-base font-medium text-slate-800 transition hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
              >
                <option value="">-- Select Sweeper from Sheet --</option>
                {sweepers.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <button
              type="button"
              onClick={onOpenAddSweeper}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 active:scale-[0.99]"
            >
              <UserPlus className="h-4 w-4" />
              Add Sweeper
            </button>
          </div>
        </div>

        {/* Row 3: Area / Department / Cleaning Task with Smart Suggestions */}
        <div className="relative">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="area-task-input"
              className="text-xs font-semibold text-slate-700"
            >
              Area / Department / Cleaning Task <span className="text-rose-500">*</span>
            </label>
            <span className="text-xs font-semibold text-indigo-600">
              {sweeperName ? `Suggestions for ${sweeperName}` : 'Smart Task Suggestions'}
            </span>
          </div>

          <div className="relative">
            <input
              id="area-task-input"
              type="text"
              value={areaTask}
              onFocus={() => setShowDropdownSuggestions(true)}
              onBlur={() => setTimeout(() => setShowDropdownSuggestions(false), 160)}
              onChange={(e) => {
                setAreaTask(e.target.value);
                setShowDropdownSuggestions(true);
              }}
              placeholder="e.g., Floor Cleaning, Department Cleaning, Washroom Sanitization..."
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
            />

            {/* Typeahead Autocomplete Dropdown */}
            {showDropdownSuggestions && filteredAutocomplete.length > 0 && (
              <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-900/10">
                {filteredAutocomplete.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setAreaTask(suggestion);
                      setShowDropdownSuggestions(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    <span>{suggestion}</span>
                    <span className="text-[10px] font-semibold text-slate-400">Select</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className="mt-2.5 text-xs text-slate-500">
            Smart Suggestions (click to fill &mdash; new entries are automatically remembered per
            sweeper):
          </p>

          <div className="mt-2 flex flex-wrap gap-2">
            {smartSuggestions.slice(0, 10).map((chip) => {
              const active = areaTask.trim().toLowerCase() === chip.toLowerCase();
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setAreaTask(chip)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                      : 'border-indigo-200/80 bg-indigo-50/70 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Notes / Remarks */}
        <div>
          <label
            htmlFor="notes-textarea"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Notes / Remarks
          </label>
          <textarea
            id="notes-textarea"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Enter detailed observations, supervisor remarks, consumables used, or follow-up notes..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
          />
        </div>

        {/* Row 5: Photo and PDF Attachment */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Photo and PDF Attachment
            </label>
            <a
              href={DRIVE_FOLDER_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition hover:text-indigo-600"
            >
              <Paperclip className="h-3 w-3" />
              Uploads to Google Drive Folder
            </a>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              dragOver
                ? 'border-indigo-500 bg-indigo-50/70'
                : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,application/pdf"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-xs ring-1 ring-slate-200/80">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-2.5 text-sm font-semibold text-slate-700">
              Tap to attach Photos or PDFs, or drag &amp; drop here
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Supports JPG, PNG, WEBP, HEIC &amp; PDF (auto-optimized for mobile)
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cameraInputRef.current?.click();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-2xs transition hover:bg-indigo-50 sm:hidden"
              >
                <Camera className="h-4 w-4" />
                Take Photo
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 sm:hidden"
              >
                <Paperclip className="h-4 w-4" />
                Browse Photo / PDF
              </button>
            </div>
          </div>

          {pendingFiles.length > 0 && (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {pendingFiles.map((pf) => (
                <div
                  key={pf.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {pf.previewUrl ? (
                      <img
                        src={pf.previewUrl}
                        alt={pf.name}
                        className="h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-200/70">
                        {pf.mimeType.includes('pdf') ? (
                          <FileText className="h-5 w-5" />
                        ) : (
                          <ImageIcon className="h-5 w-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800">{pf.name}</p>
                      <p className="text-[11px] text-slate-400">{formatBytes(pf.size)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(pf.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${pf.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Form Actions */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 transition hover:bg-indigo-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {pendingFiles.length > 0
                  ? 'Uploading to Drive & Saving...'
                  : 'Saving to Google Sheet...'}
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit Housekeeping Record
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};
