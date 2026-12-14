import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, X, Clock, Check } from 'lucide-react';

export type DatePreset = 
  | 'all'
  | 'today'
  | 'last_7'
  | 'this_month'
  | 'last_30'
  | 'this_quarter'
  | 'this_year'
  | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  preset: DatePreset;
}

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
  compact?: boolean;
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value,
  onChange,
  className = '',
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Local state for custom dates while popover is open
  const [customStart, setCustomStart] = useState(value.startDate);
  const [customEnd, setCustomEnd] = useState(value.endDate);

  // Sync internal state when value prop updates
  useEffect(() => {
    setCustomStart(value.startDate);
    setCustomEnd(value.endDate);
  }, [value.startDate, value.endDate]);

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Helper date calculations
  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const [y, m, d] = dateStr.split('-');
      const date = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const getPresetRange = (preset: DatePreset): { startDate: string; endDate: string } => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-indexed

    const toIsoDate = (d: Date) => {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    switch (preset) {
      case 'today': {
        const todayStr = toIsoDate(now);
        return { startDate: todayStr, endDate: todayStr };
      }
      case 'last_7': {
        const past = new Date(now);
        past.setDate(now.getDate() - 6);
        return { startDate: toIsoDate(past), endDate: toIsoDate(now) };
      }
      case 'this_month': {
        const start = new Date(year, month, 1);
        const end = new Date(year, month + 1, 0);
        return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
      }
      case 'last_30': {
        const past = new Date(now);
        past.setDate(now.getDate() - 29);
        return { startDate: toIsoDate(past), endDate: toIsoDate(now) };
      }
      case 'this_quarter': {
        const qMonth = Math.floor(month / 3) * 3;
        const start = new Date(year, qMonth, 1);
        const end = new Date(year, qMonth + 3, 0);
        return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
      }
      case 'this_year': {
        const start = new Date(year, 0, 1);
        const end = new Date(year, 11, 31);
        return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
      }
      case 'all':
      default:
        return { startDate: '', endDate: '' };
    }
  };

  const handleSelectPreset = (preset: DatePreset) => {
    if (preset === 'custom') {
      // Just switch preset mode in UI, user can adjust input dates
      return;
    }
    const { startDate, endDate } = getPresetRange(preset);
    onChange({ preset, startDate, endDate });
    setIsOpen(false);
  };

  const handleApplyCustom = () => {
    onChange({
      preset: 'custom',
      startDate: customStart,
      endDate: customEnd,
    });
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange({ preset: 'all', startDate: '', endDate: '' });
    setCustomStart('');
    setCustomEnd('');
  };

  const presetsList: { id: DatePreset; label: string }[] = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'last_7', label: 'Last 7 Days' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_30', label: 'Last 30 Days' },
    { id: 'this_quarter', label: 'This Quarter' },
    { id: 'this_year', label: 'This Year' },
    { id: 'custom', label: 'Custom Range' },
  ];

  // Button display label
  const getDisplayLabel = () => {
    if (value.preset === 'all' || (!value.startDate && !value.endDate)) {
      return 'All Dates';
    }
    if (value.preset !== 'custom') {
      const match = presetsList.find((p) => p.id === value.preset);
      if (match) return match.label;
    }
    if (value.startDate && value.endDate) {
      return `${formatDate(value.startDate)} – ${formatDate(value.endDate)}`;
    }
    if (value.startDate) {
      return `From ${formatDate(value.startDate)}`;
    }
    if (value.endDate) {
      return `Until ${formatDate(value.endDate)}`;
    }
    return 'Custom Range';
  };

  const isFiltered = value.preset !== 'all' || Boolean(value.startDate || value.endDate);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Trigger Button */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 bg-white border ${
          isFiltered ? 'border-apple-teal text-apple-teal bg-apple-teal/5' : 'border-black/[0.08] text-apple-dark'
        } ${compact ? 'px-2.5 py-1.5 rounded-xl text-xs' : 'px-3.5 py-2.5 rounded-2xl text-xs'} font-normal hover:border-apple-teal/50 transition-all cursor-pointer shadow-sm select-none`}
      >
        <Calendar className={`w-3.5 h-3.5 ${isFiltered ? 'text-apple-teal' : 'text-black/40'}`} />
        <span className="truncate max-w-[170px]">{getDisplayLabel()}</span>
        
        {isFiltered && (
          <span
            onClick={handleClear}
            className="ml-1 p-0.5 rounded-full hover:bg-black/10 text-black/50 hover:text-black transition-colors"
            title="Clear date range"
          >
            <X className="w-3 h-3" />
          </span>
        )}
        
        <ChevronDown className={`w-3.5 h-3.5 text-black/30 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      {/* Popover Card */}
      {isOpen && (
        <div className="absolute right-0 sm:right-auto sm:left-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-black/[0.08] shadow-xl z-50 p-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-black/[0.05]">
            <div className="flex items-center gap-1.5 text-xs font-normal text-apple-dark">
              <Clock className="w-3.5 h-3.5 text-apple-teal" />
              <span>Select Date Range</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-black/[0.05] text-black/40 hover:text-black transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Presets Grid */}
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {presetsList.map((p) => {
              const isSelected = value.preset === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectPreset(p.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-left text-xs font-normal transition-all flex items-center justify-between ${
                    isSelected
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-black/[0.02] text-black/70 hover:bg-black/[0.06]'
                  }`}
                >
                  <span>{p.label}</span>
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </button>
              );
            })}
          </div>

          {/* Custom Date Range Inputs */}
          <div className="bg-black/[0.02] rounded-xl p-3 border border-black/[0.04]">
            <p className="text-helper font-normal text-black/50 uppercase tracking-wider mb-2">
              Custom Dates
            </p>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div>
                <label className="block text-micro text-black/40 font-normal mb-1">From Date</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full px-2 py-1.5 bg-white border border-black/[0.1] rounded-lg text-xs font-medium focus:outline-none focus:border-apple-teal"
                />
              </div>
              <div>
                <label className="block text-micro text-black/40 font-normal mb-1">To Date</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full px-2 py-1.5 bg-white border border-black/[0.1] rounded-lg text-xs font-medium focus:outline-none focus:border-apple-teal"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={handleClear}
                className="px-2.5 py-1 text-xs font-normal text-black/50 hover:text-black transition-colors"
              >
                Reset
              </button>
              <button
                onClick={handleApplyCustom}
                disabled={!customStart && !customEnd}
                className="px-3 py-1.5 bg-teal-700 text-white rounded-lg text-xs font-normal hover:bg-teal-700/90 transition-all disabled:opacity-40"
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
