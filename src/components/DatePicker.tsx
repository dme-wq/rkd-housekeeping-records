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
  label?: string;
  compact?: boolean;
  id?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = 'dd-MMM-yyyy',
  allowClear = false,
  compact = false,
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
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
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
        className={`group flex w-full items-center justify-between rounded-xl border bg-[#f5f5f7]/60 text-left transition-all duration-150 focus:outline-none focus:ring-4 focus:ring-[#0071e3]/15 ${
          compact ? 'min-h-[42px] px-3 py-2 text-xs' : 'min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm'
        } ${
          open
            ? 'border-[#0071e3] bg-white ring-4 ring-[#0071e3]/15'
            : 'border-black/10 hover:border-black/20'
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <CalendarIcon
            className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0 text-[#0071e3]`}
          />
          {value ? (
            <span className="tabular-nums font-medium text-[#1d1d1f]">{formatDdMmmYyyy(value)}</span>
          ) : (
            <span className="text-[#86868b]">{placeholder}</span>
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
            className="ml-1 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        ) : (
          <span className="text-[11px] font-medium text-slate-400 group-hover:text-slate-500">
            dd-MMM-yyyy
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[1px] sm:hidden"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-4 bottom-4 z-50 mx-auto w-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-900/20 sm:absolute sm:inset-auto sm:left-0 sm:mt-2 sm:w-72 sm:p-3.5 sm:shadow-xl sm:shadow-slate-900/10">
          {/* Header */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:p-1.5"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold text-slate-800">
              {MONTHS_FULL[viewDate.getMonth()]} {viewDate.getFullYear()}
            </div>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 sm:p-1.5"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1 text-[11px] font-semibold text-slate-400">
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
                      ? 'bg-[#0071e3] font-semibold text-white shadow-sm'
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
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onChange(getTodayIso());
                  setOpen(false);
                }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 sm:px-2.5 sm:py-1 sm:text-[11px]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(getOffsetIso(-1));
                  setOpen(false);
                }}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 sm:px-2.5 sm:py-1 sm:text-[11px]"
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
                className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-rose-600 sm:text-[11px]"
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
