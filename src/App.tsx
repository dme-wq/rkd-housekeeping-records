import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  ClipboardList,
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
  GITHUB_REPO_URL,
  RKD_LOGO_URL,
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
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Top macOS Translucent Navbar */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.06] sm:h-10 sm:w-12">
              <img
                src={RKD_LOGO_URL}
                alt="RKD Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#1d1d1f] sm:text-[17px]">
                RKD HouseKeeping Records
              </h1>
              <p className="truncate text-[11px] font-normal text-[#6e6e73]">
                Daily Cleaning Log &middot; RKD Group
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl space-y-5 px-3.5 py-5 sm:space-y-6 sm:px-6 sm:py-7">
        {/* Demo Mode / Error Notices */}
        {mode === 'demo' && (
          <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Local Preview Mode:</strong> Connect Google Apps Script to sync live.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-amber-700"
            >
              Connect
            </button>
          </div>
        )}

        {syncError && (
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        )}

        {/* Centered Compact Scorecard Stats (Obsidian + Corner Gradient Arc) */}
        <section
          aria-label="Housekeeping Summary"
          className="mx-auto max-w-[500px]"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {/* Total Records */}
            <div className="relative overflow-hidden rounded-[15px] bg-[#16181d] px-2.5 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/10">
              <div className="pointer-events-none absolute -left-4 -top-4 h-12 w-12 rounded-full bg-gradient-to-br from-[#ff5540] to-[#e91e63] shadow-[0_0_0_1px_rgba(0,0,0,0.2)]" />
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                <ClipboardList className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                <div className="text-right">
                  <p className="tabular-nums text-[17px] font-semibold leading-none tracking-tight text-white">
                    {kpis.total}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-white/65">
                    Total
                  </p>
                </div>
              </div>
            </div>

            {/* Today's Entries */}
            <div className="relative overflow-hidden rounded-[15px] bg-[#16181d] px-2.5 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/10">
              <div className="pointer-events-none absolute -left-4 -top-4 h-12 w-12 rounded-full bg-gradient-to-br from-[#34d399] to-[#059669] shadow-[0_0_0_1px_rgba(0,0,0,0.2)]" />
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                <div className="text-right">
                  <p className="tabular-nums text-[17px] font-semibold leading-none tracking-tight text-white">
                    {kpis.todayTotal}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-white/65">
                    Today
                  </p>
                </div>
              </div>
            </div>

            {/* Today's Shifts */}
            <div className="relative overflow-hidden rounded-[15px] bg-[#16181d] px-2.5 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/10">
              <div className="pointer-events-none absolute -left-4 -top-4 h-12 w-12 rounded-full bg-gradient-to-br from-[#ffb340] to-[#ff6b00] shadow-[0_0_0_1px_rgba(0,0,0,0.2)]" />
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                <Sun className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                <div className="text-right">
                  <p className="tabular-nums text-[17px] font-semibold leading-none tracking-tight text-white">
                    {kpis.morningCount}
                    <span className="mx-0.5 text-[11px] font-normal text-white/45">/</span>
                    {kpis.eveningCount}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-white/65">
                    AM / PM
                  </p>
                </div>
              </div>
            </div>

            {/* Active Sweepers */}
            <div className="relative overflow-hidden rounded-[15px] bg-[#16181d] px-2.5 py-2.5 shadow-[0_6px_16px_rgba(0,0,0,0.08)] ring-1 ring-black/10">
              <div className="pointer-events-none absolute -left-4 -top-4 h-12 w-12 rounded-full bg-gradient-to-br from-[#38bdf8] to-[#0071e3] shadow-[0_0_0_1px_rgba(0,0,0,0.2)]" />
              <div className="relative z-10 flex items-start justify-between gap-1.5">
                <Users className="h-3.5 w-3.5 text-white" strokeWidth={2} />
                <div className="text-right">
                  <p className="tabular-nums text-[17px] font-semibold leading-none tracking-tight text-white">
                    {kpis.sweeperCount}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-white/65">
                    Sweepers
                  </p>
                </div>
              </div>
            </div>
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
      <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 pb-8 pt-1 text-[11px] text-[#86868b] sm:px-6">
        <span>RKD HouseKeeping Records</span>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-[#6e6e73] transition hover:text-[#0071e3]"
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
