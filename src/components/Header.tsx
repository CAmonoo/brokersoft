import React from 'react';
import { motion } from 'motion/react';
import { Clock, Menu, HelpCircle } from 'lucide-react';
import { SmartBrokerLogo } from './SmartBrokerLogo';
import { auth } from '../supabase';

import { Client, UserAccount } from '../types';
import { generateUserGuide } from '../utils/generateUserGuide';
import { ModuleNavigation, type ModuleNavigationItem } from './ModuleNavigation';
import { UserProfileMenu } from './UserProfileMenu';
import { RemindersHeaderMenu } from './RemindersHeaderMenu';

interface HeaderProps {
  setActiveTab: (tab: string) => void;
  expiringCount: number;
  openClaimsCount: number;
  onQuickClaim: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onToggleSidebar?: () => void;
  currentUser?: UserAccount;
  onOpenProfile: () => void;
  onOpenAccountSettings: () => void;
  onOpenSecurity: () => void;
  onOpenReminder: (actionUrl: string) => void;
  moduleNavigation?: {
    items: ModuleNavigationItem[];
    activeModule: string;
    onNavigate: (moduleId: string) => void;
  };
}

export const Header: React.FC<HeaderProps> = ({
  setActiveTab,
  expiringCount,
  openClaimsCount,
  onQuickClaim,
  searchQuery,
  setSearchQuery,
  onToggleSidebar,
  currentUser,
  onOpenProfile,
  onOpenAccountSettings,
  onOpenSecurity,
  onOpenReminder,
  moduleNavigation,
}) => {

  return (
    <header className="apple-blur sticky top-0 z-40">
      <div className="px-4 sm:px-6 min-h-16 sm:min-h-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-0">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-xl bg-black/[0.04] text-black/60 active:scale-95 transition-all"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => setActiveTab('dashboard')} className="flex items-center" aria-label="Go to dashboard">
            <SmartBrokerLogo size="sm" />
          </button>
        </div>

        {moduleNavigation && (
          <div className="order-3 w-full lg:order-none lg:w-auto lg:flex-1 lg:min-w-0 lg:px-5">
            <ModuleNavigation {...moduleNavigation} />
          </div>
        )}

        {/* Actions */}
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          
          
          <div className="hidden xs:flex h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-black/[0.04] border border-black/[0.05] items-center justify-center cursor-pointer hover:bg-black/[0.06] transition-colors relative">
            <Clock className="w-3.5 h-3.5 sm:w-4 h-4 text-black/60" />
            {expiringCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-apple-blue text-white text-micro sm:text-micro font-normal rounded-full flex items-center justify-center border-2 border-white">
                {expiringCount}
              </span>
            )}
          </div>

          <button
            onClick={() => generateUserGuide()}
            className="hidden sm:flex h-10 w-10 rounded-full bg-black/[0.04] border border-black/[0.05] items-center justify-center cursor-pointer hover:bg-black/[0.06] transition-colors group"
            title="Download User Guideline PDF"
          >
            <HelpCircle className="w-4 h-4 text-black/60 group-hover:scale-110 transition-transform" />
          </button>

          <RemindersHeaderMenu onOpenReminder={onOpenReminder} />
          
          <UserProfileMenu
            name={currentUser?.name || auth.currentUser?.displayName || 'User'}
            email={currentUser?.email || auth.currentUser?.email || ''}
            role={currentUser?.roleName || 'Team member'}
            imageUrl={auth.currentUser?.photoURL}
            onOpenProfile={onOpenProfile}
            onOpenAccountSettings={onOpenAccountSettings}
            onOpenSecurity={onOpenSecurity}
          />
        </div>
      </div>
    </header>
  );
};

