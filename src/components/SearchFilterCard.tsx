import React from 'react';
import { Search, X } from 'lucide-react';

interface SearchFilterCardProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  children?: React.ReactNode;
  className?: string;
  searchClassName?: string;
  controlsClassName?: string;
  variant?: 'apple' | 'slate' | 'bare';
}

export const SearchFilterCard: React.FC<SearchFilterCardProps> = ({
  value,
  onChange,
  placeholder,
  ariaLabel,
  children,
  className = '',
  searchClassName = '',
  controlsClassName = '',
  variant = 'apple',
}) => (
  <div
    className={
      variant === 'slate'
        ? `rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`
        : variant === 'bare' ? className : `apple-card p-5 space-y-4 ${className}`
    }
  >
    <div className={`flex ${variant === 'bare' ? 'flex-row flex-wrap items-center' : 'flex-col gap-3'} ${variant === 'apple' ? 'lg:flex-row lg:flex-wrap items-center' : variant === 'slate' ? 'lg:flex-row lg:flex-wrap lg:items-center' : ''} ${controlsClassName}`}>
      <div className={`relative w-full ${variant === 'slate' ? 'min-w-0 flex-1 lg:w-1/2 lg:flex-none' : 'flex-1'} ${searchClassName}`}>
        <Search
          className={
            variant !== 'apple'
              ? 'absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400'
              : 'w-4 h-4 text-black/40 absolute left-4 top-1/2 -translate-y-1/2'
          }
          aria-hidden="true"
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel || placeholder}
          className={
            variant !== 'apple'
              ? 'h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10'
              : 'w-full bg-black/[0.02] border border-black/[0.08] text-sm text-apple-dark rounded-xl pl-11 pr-10 py-3 focus:outline-none focus:border-apple-blue focus:bg-white focus:ring-2 focus:ring-apple-blue/10 transition-all placeholder:text-black/30 font-medium'
          }
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className={
              variant !== 'apple'
                ? 'absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700'
                : 'absolute right-3.5 top-1/2 -translate-y-1/2 text-black/30 hover:text-black p-1 rounded-full hover:bg-black/5 transition-colors'
            }
            title="Clear search"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  </div>
);
