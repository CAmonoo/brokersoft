import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, LoaderCircle, Search, X } from 'lucide-react';
import { motion } from 'motion/react';

interface Option {
  value: string;
  label: string;
  description?: string;
}

interface ComboboxProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
}

export const Combobox: React.FC<ComboboxProps> = ({
  options,
  value,
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No results found.',
  className = '',
  label,
  error,
  icon,
  disabled = false,
  loading = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
  const optionsId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedOption = useMemo(() => options.find((option) => option.value === value), [options, value]);
  const filteredOptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return options;
    return options.filter((option) =>
      option.label.toLowerCase().includes(query) ||
      option.value.toLowerCase().includes(query) ||
      option.description?.toLowerCase().includes(query),
    );
  }, [options, searchQuery]);

  useLayoutEffect(() => {
    if (!isOpen || !controlRef.current) return;
    const updatePosition = () => {
      const rect = controlRef.current?.getBoundingClientRect();
      if (!rect) return;
      const estimatedHeight = Math.min(280, Math.max(48, filteredOptions.length * 48));
      const below = window.innerHeight - rect.bottom;
      const above = rect.top;
      const placeAbove = below < estimatedHeight && above > below;
      setMenuStyle({
        position: 'fixed',
        left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
        width: rect.width,
        ...(placeAbove
          ? { bottom: window.innerHeight - rect.top + 8, maxHeight: Math.max(120, above - 16) }
          : { top: rect.bottom + 8, maxHeight: Math.max(120, below - 16) }),
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, filteredOptions.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !menuRef.current?.contains(target)) setIsOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setSearchQuery('');
        requestAnimationFrame(() => controlRef.current?.querySelector('button')?.focus());
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
    setSearchQuery('');
    requestAnimationFrame(() => controlRef.current?.querySelector('button')?.focus());
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && filteredOptions.length) {
      event.preventDefault();
      optionRefs.current[0]?.focus();
    } else if (event.key === 'Enter' && filteredOptions.length === 1) {
      event.preventDefault();
      handleSelect(filteredOptions[0].value);
    }
  };

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      {label && (
        <label className="mb-1.5 ml-1 block text-helper font-normal uppercase tracking-wider text-slate-500">
          {label}
        </label>
      )}

      <div
        ref={controlRef}
        className={`relative flex h-[46px] min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border bg-white px-4 transition-colors hover:border-slate-300 focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/5 ${error ? 'border-red-300' : 'border-slate-200'} ${disabled || loading ? 'cursor-not-allowed opacity-60' : ''}`}
        onClick={() => {
          if (disabled || loading) return;
          if (!isOpen) {
            setIsOpen(true);
            setSearchQuery('');
          }
        }}
      >
        {icon && <span className="mr-3 shrink-0">{icon}</span>}
        {isOpen ? (
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={label || placeholder}
            aria-expanded="true"
            aria-controls={optionsId}
            aria-autocomplete="list"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={selectedOption?.label || searchPlaceholder}
            className="min-w-0 flex-1 border-none bg-transparent py-0 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
          />
        ) : (
          <button
            type="button"
            aria-label={selectedOption?.label || placeholder}
            aria-haspopup="listbox"
            aria-expanded="false"
            disabled={disabled || loading}
            onKeyDown={(event) => {
              if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
                event.preventDefault();
                setIsOpen(true);
                setSearchQuery('');
              }
            }}
            className={`min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm outline-none focus:ring-0 ${selectedOption ? 'text-slate-900' : 'text-slate-400'}`}
          >
            {loading ? 'Loading…' : selectedOption?.label || placeholder}
          </button>
        )}

        <div className="ml-2 flex shrink-0 items-center gap-2">
          {isOpen && searchQuery && (
            <button
              type="button"
              aria-label="Clear dropdown search"
              onClick={(event) => {
                event.stopPropagation();
                setSearchQuery('');
                inputRef.current?.focus();
              }}
              className="rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3 w-3" />
            </button>
          )}
          {loading
            ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin text-slate-400" />
            : (
              <button
                type="button"
                aria-label={isOpen ? 'Close options' : 'Open options'}
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  setIsOpen((open) => !open);
                  if (isOpen) setSearchQuery('');
                }}
                className="rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/30"
              >
                <ChevronDown aria-hidden="true" className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
              </button>
            )}
        </div>
      </div>

      {error && <p className="ml-1 mt-1 text-micro text-red-500">{error}</p>}

      {isOpen && typeof document !== 'undefined' && createPortal(
        <motion.div
          ref={menuRef}
          style={menuStyle}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className="z-[200] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1 shadow-2xl shadow-slate-900/20"
        >
          <div id={optionsId} role="listbox" aria-label={label || placeholder} className="max-h-[min(17rem,calc(100vh-2rem))] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200">
            {filteredOptions.length === 0 ? (
              <div className="py-8 text-center text-xs font-normal text-slate-400">
                {emptyMessage}
              </div>
            ) : filteredOptions.map((option, index) => (
              <button
                key={option.value}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={value === option.value}
                tabIndex={-1}
                onClick={() => handleSelect(option.value)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
                    event.preventDefault();
                    const current = optionRefs.current.findIndex((item) => item === event.currentTarget);
                    const next = event.key === 'Home' ? 0
                      : event.key === 'End' ? filteredOptions.length - 1
                        : (current + (event.key === 'ArrowDown' ? 1 : -1) + filteredOptions.length) % filteredOptions.length;
                    optionRefs.current[next]?.focus();
                  } else if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleSelect(option.value);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    setIsOpen(false);
                    setSearchQuery('');
                    requestAnimationFrame(() => controlRef.current?.querySelector('button')?.focus());
                  }
                }}
                className={`group flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none ${value === option.value ? 'bg-slate-100' : ''}`}
              >
                <span className="flex min-w-0 flex-col">
                  <span className={`truncate text-sm ${value === option.value ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                    {option.label}
                  </span>
                  {option.description && <span className="mt-0.5 text-micro text-slate-400">{option.description}</span>}
                </span>
                {value === option.value && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-apple-blue" />}
              </button>
            ))}
          </div>
          {filteredOptions.length > 0 && (
            <div className="flex items-center gap-1 border-t border-slate-100 px-2 py-1.5 text-micro text-slate-400">
              <Search aria-hidden="true" className="h-3 w-3" /> Type to filter options
            </div>
          )}
        </motion.div>,
        document.body,
      )}
    </div>
  );
};
