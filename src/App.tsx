import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  Settings2,
  Sheet,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { AddSweeperModal } from './components/AddSweeperModal';
import { HousekeepingForm } from './components/HousekeepingForm';
import { RecordDetailModal } from './components/RecordDetailModal';
import { RecordsDataTable } from './components/RecordsDataTable';
import { SetupModal } from './components/SetupModal';
import {
  DEFAULT_SWEEPERS,
  DRIVE_FOLDER_URL,
  GITHUB_REPO_URL,
  SHEET_URL,
} from './config';
import {
  addSweeperToSheet,
  fetchDataSnapshot,
  submitRecordToSheet,
} from './services/sheetsApi';
import type { AddRecordPayload, HousekeepingRecord, SyncMode } from './types';
import { getTodayIso } from './utils/date';

export function App() {
  const [records, setRecords] = useState<HousekeepingRecord[]>([]);
  const [sweepers, setSweepers] = useState<string[]>(DEFAULT_SWEEPERS);
  const [mode, setMode] = useState<SyncMode>('demo');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [showAddSweeper, setShowAddSweeper] = useState(false);
  const [selectedSweeper, setSelectedSweeper] = useState<string>('');
  const [showSetup, setShowSetup] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<HousekeepingRecord | null>(null);

  const loadSnapshot = useCallback(async () => {
    setSyncing(true);
    try {
      const snap = await fetchDataSnapshot();
      setRecords(snap.records);
      setSweepers(snap.sweepers);
      setMode(snap.mode);
      setLastSyncedAt(new Date());
      setSyncError('');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to sync with Google Sheet.');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSnapshot();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSnapshot]);

  // Real-time auto-polling every 15 seconds
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadSnapshot();
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadSnapshot]);

  const handleAddSweeper = async (name: string) => {
    const res = await addSweeperToSheet(name);
    setSweepers(res.sweepers);
    setSelectedSweeper(name);
  };

  const handleSubmitRecord = async (payload: AddRecordPayload) => {
    const res = await submitRecordToSheet(payload);
    setRecords(res.records);
    setLastSyncedAt(new Date());
    return res.record;
  };

  const kpis = useMemo(() => {
    const todayIso = getTodayIso();
    const todays = records.filter((r) => r.entryDateIso === todayIso);
    const morningCount = todays.filter((r) =>
      r.shiftTiming.toLowerCase().includes('morning')
    ).length;
    const eveningCount = todays.filter((r) =>
      r.shiftTiming.toLowerCase().includes('evening')
    ).length;

    return {
      total: records.length,
      todayTotal: todays.length,
      morningCount,
      eveningCount,
      sweeperCount: sweepers.length,
    };
  }, [records, sweepers]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-indigo-50/30">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm shadow-indigo-600/30 sm:h-10 sm:w-10">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-lg">
                RKD HouseKeeping Records
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500">
                Daily Cleaning Log &bull; Google Sheets &amp; Drive
              </p>
            </div>
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <a
                href={SHEET_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 sm:px-3 sm:py-2"
              >
                <Sheet className="h-3.5 w-3.5" />
                <span>Sheet</span>
                <ExternalLink className="h-3 w-3" />
              </a>

              <a
                href={DRIVE_FOLDER_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/80 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-100 sm:px-3 sm:py-2"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Drive</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:gap-2 sm:px-3 sm:py-2 ${
                mode === 'live'
                  ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span>{mode === 'live' ? 'Connected' : 'Connect'}</span>
              <Settings2 className="h-3.5 w-3.5 opacity-75" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-3.5 py-4 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8">
        {/* Demo Mode / Error Notices */}
        {mode === 'demo' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Local Preview Mode:</strong> Entries are stored in your browser until
                you link your Google Apps Script Web App URL.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              Connect Live Sheet
            </button>
          </div>
        )}

        {syncError && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        {/* Compact KPI Summary Cards */}
        <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Records</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ClipboardList className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{kpis.total}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Logged in Records tab</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Today&apos;s Entries</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CalendarCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{kpis.todayTotal}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Logged for today</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Today&apos;s Shifts</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Sun className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-lg font-extrabold text-slate-900">
              {kpis.morningCount} <span className="text-xs font-medium text-slate-400">AM</span> /{' '}
              {kpis.eveningCount} <span className="text-xs font-medium text-slate-400">PM</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">Morning vs Evening</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Active Sweepers</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{kpis.sweeperCount}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">From Sweeper Name tab</p>
          </div>
        </section>

        {/* Dynamic WebForm */}
        <HousekeepingForm
          sweepers={sweepers}
          records={records}
          sweeperName={selectedSweeper}
          onSweeperChange={setSelectedSweeper}
          onOpenAddSweeper={() => setShowAddSweeper(true)}
          onSubmitRecord={handleSubmitRecord}
        />

        {/* Real-Time DataTable */}
        <RecordsDataTable
          records={records}
          sweepers={sweepers}
          loading={loading}
          syncing={syncing}
          mode={mode}
          lastSyncedAt={lastSyncedAt}
          autoRefresh={autoRefresh}
          onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
          onRefresh={() => void loadSnapshot()}
          onSelectRecord={(rec) => setSelectedRecord(rec)}
        />
      </main>

      {/* Footer */}
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 pb-8 pt-2 text-xs text-slate-400 sm:px-6 lg:px-8">
        <span>RKD HouseKeeping Records &bull; Dynamic Sheet &amp; Drive Portal</span>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-slate-500 hover:text-indigo-600"
        >
          GitHub Repository
        </a>
      </footer>

      {/* Modals */}
      <AddSweeperModal
        open={showAddSweeper}
        existingSweepers={sweepers}
        onClose={() => setShowAddSweeper(false)}
        onAdd={handleAddSweeper}
      />

      <SetupModal
        open={showSetup}
        onClose={() => setShowSetup(false)}
        onConnected={() => loadSnapshot()}
      />

      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />
    </div>
  );
}

export default App;
