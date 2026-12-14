import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  formatDdMmmYyyy,
  getOffsetIso,
  getTodayIso,
  MONTHS_FULL,
  parseIsoDate,
  toIsoDate,
} from '../utils/date';

interface DatePickerProps {
  value: string; // yyyy-MM-dd or ''
  onChange: (isoDate: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  compact?: boolean;
  align?: 'left' | 'right';
  id?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const YEARS = Array.from({ length: 16 }, (_, i) => 2020 + i);

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'dd-MMM-yyyy',
  allowClear = false,
  compact = false,
  align = 'left',
  id,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => (value ? parseIsoDate(value) : null), [value]);
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate || new Date());

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKey);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: Array<{ date: Date; iso: string; currentMonth: boolean }> = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      cells.push({ date: d, iso: toIsoDate(d), currentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, iso: toIsoDate(d), currentMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      cells.push({ date: d, iso: toIsoDate(d), currentMonth: false });
    }

    return cells;
  }, [viewDate]);

  const todayIso = getTodayIso();

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => {
          if (!open && selectedDate) {
            setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
          }
          setOpen((o) => !o);
        }}
        className={`group flex w-full items-center justify-between gap-1.5 rounded-xl border text-left transition-all duration-150 focus:outline-none focus:ring-4 focus:ring-[#0071e3]/15 ${
          compact
            ? 'min-h-[38px] bg-white px-2.5 py-1.5 text-xs'
            : 'min-h-[44px] bg-[#f5f5f7]/60 px-3.5 py-2.5 text-base sm:text-sm'
        } ${
          open
            ? 'border-[#0071e3] bg-white ring-4 ring-[#0071e3]/15'
            : 'border-black/10 hover:border-black/20'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarIcon
            className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0 text-[#0071e3]`}
          />
          {value ? (
            <span className="tabular-nums truncate font-medium text-[#1d1d1f]">
              {formatDdMmmYyyy(value)}
            </span>
          ) : (
            <span className="truncate text-[#86868b]">{placeholder}</span>
          )}
        </span>

        {allowClear && value ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
              setOpen(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                onChange('');
                setOpen(false);
              }
            }}
            className="shrink-0 rounded-full p-0.5 text-[#86868b] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        ) : (
          !compact && (
            <span className="shrink-0 text-[11px] font-medium text-[#86868b]">
              dd-MMM-yyyy
            </span>
          )
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] sm:hidden"
            onClick={() => setOpen(false)}
          />
          <div
            className={`fixed inset-x-4 bottom-4 z-50 mx-auto w-auto max-w-sm rounded-[20px] border border-black/[0.08] bg-white/95 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.2)] backdrop-blur-2xl sm:absolute sm:inset-auto sm:mt-2 sm:w-[292px] sm:p-3.5 sm:shadow-[0_14px_36px_rgba(0,0,0,0.14)] ${
              align === 'right' ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
            {/* Header with Month & Year Selectors */}
            <div className="mb-3 flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg p-1.5 text-[#6e6e73] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Month"
                  value={viewDate.getMonth()}
                  onChange={(e) =>
                    setViewDate(new Date(viewDate.getFullYear(), Number(e.target.value), 1))
                  }
                  className="cursor-pointer rounded-lg bg-[#f5f5f7] px-2 py-1 text-xs font-semibold text-[#1d1d1f] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                >
                  {MONTHS_FULL.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Year"
                  value={viewDate.getFullYear()}
                  onChange={(e) =>
                    setViewDate(new Date(Number(e.target.value), viewDate.getMonth(), 1))
                  }
                  className="tabular-nums cursor-pointer rounded-lg bg-[#f5f5f7] px-2 py-1 text-xs font-semibold text-[#1d1d1f] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                >
                  {YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-lg p-1.5 text-[#6e6e73] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="mb-1 grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1 text-[11px] font-semibold text-[#86868b]">
                  {day}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-0.5">
              {calendarDays.map((cell) => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => {
                      onChange(cell.iso);
                      setOpen(false);
                    }}
                    className={`tabular-nums flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium transition sm:h-8 sm:rounded-lg ${
                      isSelected
                        ? 'bg-[#0071e3] font-semibold text-white shadow-xs'
                        : isToday
                          ? 'bg-[#e8f2ff] font-semibold text-[#0071e3] ring-1 ring-[#0071e3]/25 hover:bg-[#d6e8ff]'
                          : cell.currentMonth
                            ? 'text-[#1d1d1f] hover:bg-[#f5f5f7]'
                            : 'text-[#c7c7cc] hover:bg-[#f5f5f7]/60'
                    }`}
                  >
                    {cell.date.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Quick shortcuts */}
            <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onChange(getTodayIso());
                    setOpen(false);
                  }}
                  className="rounded-full bg-[#f5f5f7] px-3 py-1 text-[11px] font-medium text-[#1d1d1f] transition hover:bg-[#e8f2ff] hover:text-[#0071e3]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(getOffsetIso(-1));
                    setOpen(false);
                  }}
                  className="rounded-full bg-[#f5f5f7] px-3 py-1 text-[11px] font-medium text-[#1d1d1f] transition hover:bg-[#e8f2ff] hover:text-[#0071e3]"
                >
                  Yesterday
                </button>
              </div>
              {allowClear && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-[#6e6e73] transition hover:text-rose-600"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
