import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Loader2,
  Moon,
  Paperclip,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
} from 'lucide-react';
import type { FilterState, HousekeepingRecord, SyncMode } from '../types';
import {
  formatDdMmmYyyy,
  formatTimeAgo,
  formatTimestamp,
  getOffsetIso,
  getStartOfMonthIso,
  getTodayIso,
} from '../utils/date';
import { DatePicker } from './DatePicker';

interface RecordsDataTableProps {
  records: HousekeepingRecord[];
  sweepers: string[];
  loading: boolean;
  syncing: boolean;
  mode: SyncMode;
  lastSyncedAt: Date | null;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefresh: () => void;
  onSelectRecord: (record: HousekeepingRecord) => void;
}

type SortKey = 'timestamp' | 'uniqueId' | 'entryDate' | 'shiftTiming' | 'sweeperName';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function escapeCsv(val: string): string {
  const s = String(val || '').replace(/"/g, '""');
  return `"${s}"`;
}

export const RecordsDataTable: React.FC<RecordsDataTableProps> = ({
  records,
  sweepers,
  loading,
  syncing,
  mode,
  lastSyncedAt,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
  onSelectRecord,
}) => {
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    sweeper: '',
    shift: '',
    areaTask: '',
    dateFrom: '',
    dateTo: '',
  });
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const uniqueTasks = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.areaTask) set.add(r.areaTask);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const sweeperFilterOptions = useMemo(() => {
    const set = new Set<string>(sweepers);
    records.forEach((r) => {
      if (r.sweeperName) set.add(r.sweeperName);
    });
    return Array.from(set);
  }, [sweepers, records]);

  const filteredRecords = useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    return records.filter((r) => {
      if (filters.sweeper && r.sweeperName.toLowerCase() !== filters.sweeper.toLowerCase()) {
        return false;
      }
      if (filters.shift && r.shiftTiming.toLowerCase() !== filters.shift.toLowerCase()) {
        return false;
      }
      if (filters.areaTask && r.areaTask.toLowerCase() !== filters.areaTask.toLowerCase()) {
        return false;
      }
      if (filters.dateFrom && r.entryDateIso && r.entryDateIso < filters.dateFrom) {
        return false;
      }
      if (filters.dateTo && r.entryDateIso && r.entryDateIso > filters.dateTo) {
        return false;
      }
      if (q) {
        const haystack = [
          r.uniqueId,
          r.sweeperName,
          r.areaTask,
          r.notes,
          r.entryDate,
          r.shiftTiming,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [records, filters]);

  const sortedRecords = useMemo(() => {
    const copy = [...filteredRecords];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'timestamp') {
        cmp = (a.timestampIso || a.timestamp).localeCompare(b.timestampIso || b.timestamp);
      } else if (sortKey === 'entryDate') {
        cmp = (a.entryDateIso || a.entryDate).localeCompare(b.entryDateIso || b.entryDate);
      } else if (sortKey === 'uniqueId') {
        const seqA = Number(a.uniqueId.split('/').pop() || 0);
        const seqB = Number(b.uniqueId.split('/').pop() || 0);
        cmp = a.uniqueId.slice(0, 14).localeCompare(b.uniqueId.slice(0, 14)) || seqA - seqB;
      } else {
        cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filteredRecords, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, safePage, pageSize]);

  const activeFilterCount = [
    filters.search,
    filters.sweeper,
    filters.shift,
    filters.areaTask,
    filters.dateFrom,
    filters.dateTo,
  ].filter(Boolean).length;

  const updateFilter = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      sweeper: '',
      shift: '',
      areaTask: '',
      dateFrom: '',
      dateTo: '',
    });
    setPage(1);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'timestamp' || key === 'entryDate' ? 'desc' : 'asc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'Unique ID',
      'Entry Date',
      'Shift/Timing',
      'Sweeper Name',
      'Area/Department/Cleaning Task',
      'Notes/Remarks',
      'Photo and PDF Attachement',
    ];
    const rows = sortedRecords.map((r) =>
      [
        escapeCsv(r.timestamp),
        escapeCsv(r.uniqueId),
        escapeCsv(r.entryDate),
        escapeCsv(r.shiftTiming),
        escapeCsv(r.sweeperName),
        escapeCsv(r.areaTask),
        escapeCsv(r.notes),
        escapeCsv(r.attachments.map((a) => a.url).join(' | ')),
      ].join(',')
    );
    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rkd-housekeeping-records-${getTodayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async () => {
    if (sortedRecords.length === 0 || exportingPdf) return;
    setExportingPdf(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Header Banner
      doc.setFillColor(22, 24, 29);
      doc.rect(0, 0, pageWidth, 20, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('RKD Group — HouseKeeping Records', 12, 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(200, 204, 212);
      doc.text('Daily Cleaning Log Report', 12, 15.5);

      doc.text(`Generated: ${formatTimestamp(new Date())}`, pageWidth - 12, 12.5, {
        align: 'right',
      });

      // Summary & Active Filters strip
      const activeParts: string[] = [];
      if (filters.dateFrom || filters.dateTo) {
        const fromStr = filters.dateFrom ? formatDdMmmYyyy(filters.dateFrom) : 'Start';
        const toStr = filters.dateTo ? formatDdMmmYyyy(filters.dateTo) : 'Today';
        activeParts.push(`Date: ${fromStr} to ${toStr}`);
      }
      if (filters.sweeper) activeParts.push(`Sweeper: ${filters.sweeper}`);
      if (filters.shift) activeParts.push(`Shift: ${filters.shift}`);
      if (filters.areaTask) activeParts.push(`Task: ${filters.areaTask}`);
      if (filters.search.trim()) activeParts.push(`Search: "${filters.search.trim()}"`);

      doc.setTextColor(40, 44, 52);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      const summaryLine = `Records: ${tableStats.showing}   |   Morning: ${tableStats.morning}   |   Evening: ${tableStats.evening}   |   With Files: ${tableStats.withAttachments}`;
      doc.text(summaryLine, 12, 27);

      if (activeParts.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 105, 115);
        doc.text(`Filters: ${activeParts.join('  •  ')}`, 12, 32);
      }

      const tableRows = sortedRecords.map((r) => [
        r.uniqueId || '—',
        r.timestamp || '—',
        r.entryDate || '—',
        r.shiftTiming || '—',
        r.sweeperName || '—',
        r.areaTask || '—',
        r.notes || '—',
        r.attachments.length > 0
          ? r.attachments.map((a) => a.url).join('\n')
          : '—',
      ]);

      autoTable(doc, {
        startY: activeParts.length > 0 ? 35 : 31,
        head: [
          [
            'Unique ID',
            'Timestamp',
            'Entry Date',
            'Shift / Timing',
            'Sweeper Name',
            'Area / Dept / Cleaning Task',
            'Notes / Remarks',
            'Photo & PDF Link',
          ],
        ],
        body: tableRows,
        margin: { left: 12, right: 12, bottom: 14 },
        styles: {
          font: 'helvetica',
          fontSize: 7.8,
          cellPadding: 2.5,
          textColor: [29, 29, 31],
          lineColor: [229, 229, 234],
          lineWidth: 0.2,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [245, 245, 247],
          textColor: [29, 29, 31],
          fontStyle: 'bold',
          fontSize: 8,
        },
        alternateRowStyles: {
          fillColor: [250, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 28, fontStyle: 'bold' },
          1: { cellWidth: 32 },
          2: { cellWidth: 22 },
          3: { cellWidth: 24 },
          4: { cellWidth: 28 },
          5: { cellWidth: 42 },
          6: { cellWidth: 52 },
          7: { cellWidth: 45, textColor: [0, 113, 227] },
        },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(134, 134, 139);
          doc.text(
            `RKD Group • HouseKeeping Records   |   Page ${data.pageNumber}`,
            pageWidth / 2,
            pageHeight - 6,
            { align: 'center' }
          );
        },
      });

      doc.save(`rkd-housekeeping-records-${getTodayIso()}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const todayIso = getTodayIso();
  const last7Iso = getOffsetIso(-6);
  const monthStartIso = getStartOfMonthIso();

  let morningCount = 0;
  let eveningCount = 0;
  let withAttachmentsCount = 0;
  for (const r of filteredRecords) {
    const shiftLower = r.shiftTiming.toLowerCase();
    if (shiftLower.includes('morning')) morningCount += 1;
    else if (shiftLower.includes('evening')) eveningCount += 1;
    if (r.attachments.length > 0) withAttachmentsCount += 1;
  }
  const tableStats = {
    showing: filteredRecords.length,
    total: records.length,
    morning: morningCount,
    evening: eveningCount,
    withAttachments: withAttachmentsCount,
  };

  return (
    <div className="space-y-3">
      {/* Compact Centered Mini Scorecard Directly Above DataTable */}
      <div className="mx-auto max-w-[460px]">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="relative overflow-hidden rounded-[13px] bg-[#16181d] px-2.5 py-2 shadow-[0_4px_12px_rgba(0,0,0,0.07)] ring-1 ring-black/10">
            <div className="pointer-events-none absolute -left-3.5 -top-3.5 h-10 w-10 rounded-full bg-gradient-to-br from-[#ff5540] to-[#e91e63]" />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <ClipboardList className="h-3 w-3 text-white" strokeWidth={2} />
              <div className="text-right">
                <p className="tabular-nums text-[15px] font-semibold leading-none text-white">
                  {tableStats.showing}
                  {tableStats.showing !== tableStats.total && (
                    <span className="ml-0.5 text-[10px] font-normal text-white/45">
                      /{tableStats.total}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[10px] font-medium text-white/60">
                  Records
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[13px] bg-[#16181d] px-2.5 py-2 shadow-[0_4px_12px_rgba(0,0,0,0.07)] ring-1 ring-black/10">
            <div className="pointer-events-none absolute -left-3.5 -top-3.5 h-10 w-10 rounded-full bg-gradient-to-br from-[#ffb340] to-[#ff6b00]" />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <Sun className="h-3 w-3 text-white" strokeWidth={2} />
              <div className="text-right">
                <p className="tabular-nums text-[15px] font-semibold leading-none text-white">
                  {tableStats.morning}
                </p>
                <p className="mt-1 text-[10px] font-medium text-white/60">
                  Morning
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[13px] bg-[#16181d] px-2.5 py-2 shadow-[0_4px_12px_rgba(0,0,0,0.07)] ring-1 ring-black/10">
            <div className="pointer-events-none absolute -left-3.5 -top-3.5 h-10 w-10 rounded-full bg-gradient-to-br from-[#38bdf8] to-[#0071e3]" />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <Moon className="h-3 w-3 text-white" strokeWidth={2} />
              <div className="text-right">
                <p className="tabular-nums text-[15px] font-semibold leading-none text-white">
                  {tableStats.evening}
                </p>
                <p className="mt-1 text-[10px] font-medium text-white/60">
                  Evening
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[13px] bg-[#16181d] px-2.5 py-2 shadow-[0_4px_12px_rgba(0,0,0,0.07)] ring-1 ring-black/10">
            <div className="pointer-events-none absolute -left-3.5 -top-3.5 h-10 w-10 rounded-full bg-gradient-to-br from-[#34d399] to-[#059669]" />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <Paperclip className="h-3 w-3 text-white" strokeWidth={2} />
              <div className="text-right">
                <p className="tabular-nums text-[15px] font-semibold leading-none text-white">
                  {tableStats.withAttachments}
                </p>
                <p className="mt-1 text-[10px] font-medium text-white/60">
                  Files
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="rounded-[20px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_rgba(0,0,0,0.04)]">
      {/* Table Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-[#1d1d1f] sm:text-[17px]">
                Live Housekeeping Records
              </h2>
              <span className="tabular-nums rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-xs font-semibold text-[#1d1d1f] ring-1 ring-black/[0.06]">
                {filteredRecords.length}
                {filteredRecords.length !== records.length ? ` / ${records.length}` : ''}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6e6e73]">
              {mode === 'live' ? 'Synced live' : 'Ready'}
              {lastSyncedAt && ` • Updated ${formatTimeAgo(lastSyncedAt)}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              autoRefresh
                ? 'border-emerald-500/25 bg-emerald-50/80 text-emerald-700'
                : 'border-black/10 bg-[#f5f5f7] text-[#6e6e73] hover:text-[#1d1d1f]'
            }`}
            title="Auto-refresh every 15 seconds"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh ? 'animate-pulse bg-emerald-500' : 'bg-[#aeaeb2]'
              }`}
            />
            Real-Time {autoRefresh ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#f5f5f7] px-3 py-1.5 text-xs font-medium text-[#1d1d1f] transition hover:bg-[#e8e8ed] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-[#0071e3]' : ''}`} />
            Sync
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sortedRecords.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#f5f5f7] px-3 py-1.5 text-xs font-medium text-[#1d1d1f] transition hover:bg-[#e8e8ed] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={sortedRecords.length === 0 || exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-[#16181d] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#2c2f36] disabled:opacity-50"
          >
            {exportingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            PDF
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3 border-b border-black/[0.06] bg-[#f5f5f7]/60 px-5 py-4 sm:px-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#6e6e73]">
            <Filter className="h-3.5 w-3.5 text-[#0071e3]" />
            <span>Filter Records</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[#e8f2ff] px-2 py-0.5 text-[11px] font-semibold text-[#0071e3]">
                {activeFilterCount} active
              </span>
            )}
          </div>

          {/* Quick Date Range Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, dateFrom: todayIso, dateTo: todayIso }));
                setPage(1);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                filters.dateFrom === todayIso && filters.dateTo === todayIso
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-white text-[#1d1d1f] ring-1 ring-black/[0.08] hover:bg-[#e8f2ff] hover:text-[#0071e3]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, dateFrom: last7Iso, dateTo: todayIso }));
                setPage(1);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                filters.dateFrom === last7Iso && filters.dateTo === todayIso
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-white text-[#1d1d1f] ring-1 ring-black/[0.08] hover:bg-[#e8f2ff] hover:text-[#0071e3]'
              }`}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, dateFrom: monthStartIso, dateTo: todayIso }));
                setPage(1);
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                filters.dateFrom === monthStartIso && filters.dateTo === todayIso
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-white text-[#1d1d1f] ring-1 ring-black/[0.08] hover:bg-[#e8f2ff] hover:text-[#0071e3]'
              }`}
            >
              This Month
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Filter Inputs Grid */}
        <div className="space-y-2.5">
          {/* Search + Mobile Filter Toggle Row */}
          <div className="flex items-center gap-2 sm:hidden">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
                placeholder="Search ID, sweeper, task..."
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-base text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                mobileFiltersOpen || activeFilterCount > 0
                  ? 'border-[#0071e3]/30 bg-[#e8f2ff] text-[#0071e3]'
                  : 'border-black/10 bg-white text-[#1d1d1f]'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>{mobileFiltersOpen ? 'Hide' : 'Filters'}</span>
            </button>
          </div>

          <div
            className={`${
              mobileFiltersOpen ? 'grid' : 'hidden'
            } grid-cols-1 gap-2.5 sm:grid sm:grid-cols-2 lg:grid-cols-12`}
          >
            {/* Desktop Search */}
            <div className="relative hidden sm:block lg:col-span-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
                placeholder="Search ID, sweeper, task, notes..."
                className="min-h-[38px] w-full rounded-xl border border-black/10 bg-white py-1.5 pl-8 pr-3 text-xs text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/15"
              />
            </div>

            {/* Sweeper Dropdown */}
            <div className="relative lg:col-span-2">
              <select
                value={filters.sweeper}
                onChange={(e) => updateFilter('sweeper', e.target.value)}
                aria-label="Filter by Sweeper Name"
                className="min-h-[38px] w-full appearance-none rounded-xl border border-black/10 bg-white px-3 py-1.5 pr-8 text-base font-medium text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/15 sm:text-xs"
              >
                <option value="">All Sweepers</option>
                {sweeperFilterOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]" />
            </div>

            {/* Shift Dropdown */}
            <div className="relative lg:col-span-2">
              <select
                value={filters.shift}
                onChange={(e) => updateFilter('shift', e.target.value)}
                aria-label="Filter by Shift/Timing"
                className="min-h-[38px] w-full appearance-none rounded-xl border border-black/10 bg-white px-3 py-1.5 pr-8 text-base font-medium text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/15 sm:text-xs"
              >
                <option value="">All Shifts</option>
                <option value="Morning Shift">Morning Shift</option>
                <option value="Evening Shift">Evening Shift</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]" />
            </div>

            {/* Date Range: From & To */}
            <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-4">
              <DatePicker
                compact
                allowClear
                align="left"
                placeholder="From"
                value={filters.dateFrom}
                onChange={(val) => updateFilter('dateFrom', val)}
              />
              <DatePicker
                compact
                allowClear
                align="right"
                placeholder="To"
                value={filters.dateTo}
                onChange={(val) => updateFilter('dateTo', val)}
              />
            </div>
          </div>

          {/* Optional Area/Task Dropdown when there are multiple distinct tasks */}
          {uniqueTasks.length > 0 && (
            <div
              className={`${
                mobileFiltersOpen ? 'flex' : 'hidden'
              } flex-wrap items-center gap-2 pt-0.5 sm:flex`}
            >
              <span className="text-[11px] font-semibold text-slate-500">Area / Task:</span>
              <div className="relative w-full sm:max-w-xs">
                <select
                  value={filters.areaTask}
                  onChange={(e) => updateFilter('areaTask', e.target.value)}
                  aria-label="Filter by Area or Task"
                  className="min-h-[40px] w-full appearance-none rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 pr-7 text-base font-medium text-slate-700 focus:border-indigo-500 focus:outline-none sm:min-h-0 sm:text-xs"
                >
                  <option value="">All Areas &amp; Cleaning Tasks</option>
                  {uniqueTasks.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="divide-y divide-slate-100 md:hidden">
        {loading && records.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            Loading housekeeping records from sheet...
          </div>
        ) : paginated.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No matching housekeeping records found
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {activeFilterCount > 0
                ? 'Try adjusting or clearing your dropdown or date range filters.'
                : 'Submit your first entry using the WebForm above.'}
            </p>
          </div>
        ) : (
          paginated.map((record) => {
            const isMorning = record.shiftTiming.toLowerCase().includes('morning');
            return (
              <div
                key={`mob-${record.uniqueId}-${record.rowNumber || record.timestamp}`}
                onClick={() => onSelectRecord(record)}
                className="cursor-pointer space-y-2.5 p-4 transition-colors active:bg-indigo-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-id inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200/80">
                    {record.uniqueId || '—'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {record.entryDate || '—'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isMorning
                          ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80'
                          : 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/80'
                      }`}
                    >
                      {isMorning ? (
                        <Sun className="h-3 w-3 text-amber-600" />
                      ) : (
                        <Moon className="h-3 w-3 text-indigo-600" />
                      )}
                      {isMorning ? 'Morning' : 'Evening'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-xs font-semibold text-white">
                    {getInitials(record.sweeperName || '?')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                      {record.sweeperName}
                    </p>
                    <p className="truncate text-xs font-medium text-[#0071e3]">
                      {record.areaTask}
                    </p>
                  </div>
                </div>

                {record.notes && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {record.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-slate-400">
                    {record.timestamp || '—'}
                  </span>
                  {record.attachments.length > 0 && (
                    <div
                      className="flex flex-wrap gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {record.attachments.slice(0, 2).map((att, idx) => (
                        <a
                          key={`mob-${att.url}-${idx}`}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200"
                        >
                          <Paperclip className="h-3 w-3" />
                          File {idx + 1}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table Body (md+) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
          <thead className="bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="whitespace-nowrap px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('uniqueId')}
                  className="inline-flex items-center gap-1 hover:text-slate-800"
                >
                  Unique ID
                  <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('timestamp')}
                  className="inline-flex items-center gap-1 hover:text-slate-800"
                >
                  Timestamp
                  <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('entryDate')}
                  className="inline-flex items-center gap-1 hover:text-slate-800"
                >
                  Entry Date
                  <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('shiftTiming')}
                  className="inline-flex items-center gap-1 hover:text-slate-800"
                >
                  Shift / Timing
                  <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleSort('sweeperName')}
                  className="inline-flex items-center gap-1 hover:text-slate-800"
                >
                  Sweeper Name
                  <ArrowDownUp className="h-3 w-3" />
                </button>
              </th>
              <th className="whitespace-nowrap px-4 py-3.5">Area / Dept / Task</th>
              <th className="px-4 py-3.5">Notes / Remarks</th>
              <th className="whitespace-nowrap px-4 py-3.5">Photo &amp; PDF</th>
              <th className="px-4 py-3.5 text-right">View</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 bg-white">
            {loading && records.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-12 text-center text-sm text-slate-500">
                  Loading housekeeping records from sheet...
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-6 py-12 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No matching housekeeping records found
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {activeFilterCount > 0
                      ? 'Try adjusting or clearing your dropdown or date range filters.'
                      : 'Submit your first entry using the WebForm above.'}
                  </p>
                </td>
              </tr>
            ) : (
              paginated.map((record) => {
                const isMorning = record.shiftTiming.toLowerCase().includes('morning');
                return (
                  <tr
                    key={`${record.uniqueId}-${record.rowNumber || record.timestamp}`}
                    onClick={() => onSelectRecord(record)}
                    className="cursor-pointer transition-colors hover:bg-[#f5f5f7]/80"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="font-mono-id inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 ring-1 ring-slate-200/80">
                        {record.uniqueId || '—'}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">
                      {record.timestamp || '—'}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                      {record.entryDate || '—'}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          isMorning
                            ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80'
                            : 'bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/80'
                        }`}
                      >
                        {isMorning ? (
                          <Sun className="h-3 w-3 text-amber-600" />
                        ) : (
                          <Moon className="h-3 w-3 text-indigo-600" />
                        )}
                        {record.shiftTiming}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-[10px] font-semibold text-white">
                          {getInitials(record.sweeperName || '?')}
                        </span>
                        <span className="font-medium text-[#1d1d1f]">
                          {record.sweeperName}
                        </span>
                      </div>
                    </td>

                    <td className="max-w-[200px] truncate px-4 py-3.5 font-medium text-slate-700">
                      {record.areaTask}
                    </td>

                    <td className="max-w-[220px] truncate px-4 py-3.5 text-slate-500">
                      {record.notes || <span className="text-slate-300">—</span>}
                    </td>

                    <td
                      className="whitespace-nowrap px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {record.attachments.length === 0 ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {record.attachments.slice(0, 2).map((att, idx) => (
                            <a
                              key={`${att.url}-${idx}`}
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-100"
                            >
                              <Paperclip className="h-3 w-3" />
                              File {idx + 1}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                          {record.attachments.length > 2 && (
                            <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                              +{record.attachments.length - 2}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRecord(record);
                        }}
                        className="rounded-lg p-1.5 text-[#86868b] transition hover:bg-[#e8f2ff] hover:text-[#0071e3]"
                        title="View Full Record"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500 sm:px-7">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span className="ml-2">
            Showing{' '}
            <span className="font-semibold text-slate-700">
              {sortedRecords.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
            </span>
            –
            <span className="font-semibold text-slate-700">
              {Math.min(safePage * pageSize, sortedRecords.length)}
            </span>{' '}
            of <span className="font-semibold text-slate-700">{sortedRecords.length}</span>
          </span>
        </div>

        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 sm:min-h-0 sm:px-2.5"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="px-2 font-semibold text-slate-700">
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 sm:min-h-0 sm:px-2.5"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      </section>
    </div>
  );
};
