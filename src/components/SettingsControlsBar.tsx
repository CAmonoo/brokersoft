import React from 'react';
import { SearchFilterCard } from './SearchFilterCard';

export const SETTINGS_ACTION_BUTTON_CLASS = 'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white shadow-none transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2';

interface SettingsControlsBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  children?: React.ReactNode;
  className?: string;
  searchClassName?: string;
}

export const SettingsControlsBar: React.FC<SettingsControlsBarProps> = ({
  value,
  onChange,
  placeholder,
  ariaLabel,
  children,
  className = 'w-full',
  searchClassName = 'min-w-[240px]',
}) => (
  <SearchFilterCard
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    ariaLabel={ariaLabel}
    variant="bare"
    className={className}
    searchClassName={searchClassName}
    controlsClassName="gap-3"
  >
    {children}
  </SearchFilterCard>
);
