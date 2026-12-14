import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, LoaderCircle } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterDropdownProps {
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  loading?: boolean;
  resetLabel?: string;
  storageKey?: string;
  'aria-label'?: string;
}

export const FilterDropdown: React.FC<FilterDropdownProps> = ({
  options,
  value,
  onChange,
  defaultValue = 'all',
  placeholder = 'Filter',
  className = '',
  disabled = false,
  loading = false,
  resetLabel = 'Reset filter',
  storageKey,
  'aria-label': ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const restoredStorageKey = useRef<string | null>(null);
  const skipFirstPersist = useRef(false);
  const selected = options.find((option) => option.value === value);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  useEffect(() => {
    if (!storageKey || restoredStorageKey.current === storageKey) return;
    try {
      const storedValue = window.sessionStorage.getItem(storageKey);
      if (storedValue !== null && !options.some((option) => option.value === storedValue)) return;
      restoredStorageKey.current = storageKey;
      skipFirstPersist.current = true;
      if (storedValue !== null) onChange(storedValue);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
      restoredStorageKey.current = storageKey;
      skipFirstPersist.current = true;
    }
  }, [storageKey, options, onChange]);

  useEffect(() => {
    if (!storageKey || restoredStorageKey.current !== storageKey) return;
    if (skipFirstPersist.current) {
      skipFirstPersist.current = false;
      return;
    }
    try {
      window.sessionStorage.setItem(storageKey, value);
    } catch {
      // The filter remains usable when browser storage is unavailable.
    }
  }, [storageKey, value]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const estimatedHeight = Math.min(280, options.length * 40 + (value !== defaultValue ? 44 : 8));
      const below = window.innerHeight - rect.bottom;
      const above = rect.top;
      const placeAbove = below < estimatedHeight && above > below;
      setMenuStyle({
        position: 'fixed',
        left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
        width: rect.width,
        ...(placeAbove
          ? { bottom: window.innerHeight - rect.top + 6, maxHeight: Math.max(120, above - 12) }
          : { top: rect.bottom + 6, maxHeight: Math.max(120, below - 12) }),
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, options.length, value, defaultValue]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) optionRefs.current[selectedIndex]?.focus();
  }, [open, selectedIndex]);

  const select = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (options.length === 0) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (!open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = optionRefs.current.findIndex((item) => item === document.activeElement);
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? options.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    optionRefs.current[next]?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel || selected?.label || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled || loading}
        onClick={() => setOpen((isOpen) => !isOpen)}
        onKeyDown={handleKeyDown}
        className={`flex h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-support font-medium text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/25 focus-visible:border-teal-700/40 disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
      >
        <span className="min-w-0 truncate">{loading ? 'Loading…' : selected?.label || placeholder}</span>
        {loading
          ? <LoaderCircle aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin text-slate-400" />
          : <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />}
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          style={menuStyle}
          className="z-[120] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/15"
        >
          <div role="listbox" aria-label={ariaLabel || placeholder}>
            {options.map((option, index) => (
              <button
                key={option.value}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={value === option.value}
                tabIndex={-1}
                onClick={() => select(option.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setOpen(false);
                    triggerRef.current?.focus();
                  } else if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    select(option.value);
                  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
                    event.preventDefault();
                    const current = optionRefs.current.findIndex((item) => item === event.currentTarget);
                    const next = event.key === 'Home' ? 0
                      : event.key === 'End' ? options.length - 1
                        : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
                    optionRefs.current[next]?.focus();
                  }
                }}
                className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none ${value === option.value ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-700'}`}
              >
                <span className="truncate">{option.label}</span>
                {value === option.value && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-apple-blue" />}
              </button>
            ))}
          </div>
          {value !== defaultValue && (
            <div className="mt-1 border-t border-slate-100 pt-1">
              <button type="button" onClick={() => select(defaultValue)} className="w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/25">
                {resetLabel}
              </button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
};
