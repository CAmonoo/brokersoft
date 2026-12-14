import React from 'react';

export interface ModuleNavigationItem {
  id: string;
  label: string;
  permission?: string;
}

interface ModuleNavigationProps {
  items: ModuleNavigationItem[];
  activeModule: string;
  onNavigate: (moduleId: string) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export const ModuleNavigation: React.FC<ModuleNavigationProps> = ({ items, activeModule, onNavigate, ariaLabel = 'System configuration modules', compact = false }) => (
  <nav aria-label={ariaLabel} className={`module-navigation ${compact ? 'module-navigation--compact' : ''}`}>
    {items.map((item) => {
      const active = item.id === activeModule;
      return (
        <button
          key={item.id}
          type="button"
          aria-current={active ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
          className={`module-navigation__item ${active ? 'is-active' : ''}`}
        >
          {item.label}
        </button>
      );
    })}
  </nav>
);
