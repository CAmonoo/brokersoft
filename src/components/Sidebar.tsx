
import React from 'react';
import { SmartBrokerLogo } from './SmartBrokerLogo';
import {
  Shield,
  Users,
  AlertTriangle,
  FileSpreadsheet,
  Settings,
  Plus,
  FileText,
  Sparkles,
  X,
  DollarSign,
  type LucideIcon,
} from 'lucide-react';

interface SidebarNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface SidebarNavSection {
  title: string;
  items: SidebarNavItem[];
}

// ---------------------------------------------
// Component Props
// ---------------------------------------------

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  expiringCount: number;
  openClaimsCount: number;
  isOpen: boolean;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

// ---------------------------------------------
// Sidebar Component
// ---------------------------------------------

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  expiringCount,
  openClaimsCount,
  isOpen,
  onClose,
  isExpanded,
  onToggleExpand,
}) => {
  // ---------------------------------------------
  // Navigation Structure
  // ---------------------------------------------

  const navSections: SidebarNavSection[] = [
    {
      title: 'OVERVIEW',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: Shield,
        },
      ],
    },
    {
      title: 'OPERATIONS',
      items: [
        {
          id: 'clients',
          label: 'Clients',
          icon: Users,
        },
        {
          id: 'policies',
          label: 'Policies',
          icon: FileSpreadsheet,
        },
        {
          id: 'claims',
          label: 'Claims',
          icon: AlertTriangle,
          badge:
            openClaimsCount > 0
              ? openClaimsCount
              : undefined,
        },
      ],
    },
    {
      title: 'FINANCIALS',
      items: [
        {
          id: 'accounts',
          label: 'Accounts',
          icon: DollarSign,
        },
        {
          id: 'reports',
          label: 'Reports',
          icon: FileText,
          badge:
            expiringCount > 0
              ? expiringCount
              : undefined,
        },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        {
          id: 'settings',
          label: 'Settings',
          icon: Settings,
        },
      ],
    },
  ];

  // ---------------------------------------------
  // Navigation Handlers
  // ---------------------------------------------

  const handleNavigation = (tab: string) => {
    setActiveTab(tab);
    onClose();
  };

  // ---------------------------------------------
  // Render
  // ---------------------------------------------

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        className={`fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[45] lg:hidden transition-opacity duration-300 ${
          isOpen
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <aside
        onMouseEnter={() => {
          if (!isExpanded) onToggleExpand();
        }}
        onMouseLeave={() => {
          if (isExpanded) onToggleExpand();
        }}
        className={`fixed left-0 top-0 bottom-0 ${
          isExpanded ? 'w-64' : 'w-20'
        } bg-[#073b3a] border-r border-teal-900/70 z-50 flex flex-col transition-all duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } shadow-2xl overflow-hidden`}
      >
        {/* Background Glow */}
        <div className="absolute -top-16 -left-16 w-48 h-48 bg-teal-400/15 rounded-full blur-3xl pointer-events-none" />

        <div className="absolute top-1/2 -right-20 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div
          className={`p-4 border-b border-teal-900/70 flex items-center justify-between relative z-10 ${
            isExpanded ? 'px-5' : 'px-3'
          }`}
        >
          <div
            className="flex items-center cursor-pointer"
            onClick={() => handleNavigation('dashboard')}
          >
            {isExpanded ? (
              <SmartBrokerLogo lightText size="sm" />
            ) : (
              <SmartBrokerLogo iconOnly size="sm" />
            )}
          </div>

          {/* Mobile Close Button */}
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden p-2 rounded-lg bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto scrollbar-none relative z-10">
          {navSections.map((section) => (
            <div
              key={section.title}
              className="space-y-1.5"
            >
              {/* Section Heading */}
              {isExpanded && (
                <div className="type-sidebar-label px-3 pb-1 text-slate-400/90 uppercase">
                  {section.title}
                </div>
              )}

              {/* Navigation Items */}
              {section.items.map((item) => {
                const Icon = item.icon;

                const isActive =
                  activeTab === item.id ||
                  activeTab.startsWith(`${item.id}-`);

                return (
                  <div
                    key={item.id}
                    className="w-full"
                  >
                    {/* Main Navigation Button */}
                    <button
                      type="button"
                      onClick={() => handleNavigation(item.id)}
                      title={!isExpanded ? item.label : undefined}
                      className={`w-full flex items-center ${
                        isExpanded
                          ? 'gap-3 px-3.5'
                          : 'justify-center px-0'
                      } py-2.5 rounded-xl text-body font-medium transition-all group relative cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white font-semibold shadow-lg shadow-teal-900/30 border border-teal-300/30'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 group-hover:text-white'
                        }`}
                      />

                      {isExpanded && (
                        <span className="truncate">
                          {item.label}
                        </span>
                      )}

                      {/* Notification Badge */}
                      {isExpanded &&
                        item.badge !== undefined && (
                          <span
                            className={`ml-auto text-micro font-normal px-2 py-0.5 rounded-full border ${
                              isActive
                                ? 'bg-white/20 text-white border-white/30'
                                : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}

                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Quick Action */}
        <div className="p-3.5 border-t border-teal-900/70 bg-[#052e2b]/70 space-y-3 relative z-10">
          
          {/* Sidebar Footer */}
          {isExpanded && (
            <div className="px-1.5 pt-1 flex items-center justify-between text-micro text-slate-400">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-emerald-400 animate-pulse" />
                <span>InsurePhelo Live</span>
              </div>

              <span className="font-mono text-slate-400">
                v2.4
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
