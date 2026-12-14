import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, LogOut, Settings, UserRound } from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';

export interface UserProfileMenuProps {
  name?: string;
  email?: string;
  role?: string;
  imageUrl?: string | null;
  onOpenProfile: () => void;
  onOpenAccountSettings: () => void;
  onOpenSecurity: () => void;
}

export const UserProfileMenu: React.FC<UserProfileMenuProps> = ({
  name = 'User',
  email = '',
  role = 'Team member',
  imageUrl,
  onOpenProfile,
  onOpenAccountSettings,
  onOpenSecurity,
}) => {
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const initials = name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || '??';

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const navigate = (action: () => void) => {
    setOpen(false);
    action();
  };

  const menuActionClass = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apple-blue';

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Open user profile menu"
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-teal-700 text-xs font-semibold text-white shadow-md shadow-teal-900/20 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 sm:h-10 sm:w-10"
        title={`Logged in as ${name}`}
      >
        {imageUrl && !imageFailed ? <img src={imageUrl} alt="" className="h-full w-full object-cover" onError={() => setImageFailed(true)} /> : initials}
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-[60] mt-3 w-[min(20rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-700 text-base font-semibold text-white">
              {imageUrl && !imageFailed ? <img src={imageUrl} alt="" className="h-full w-full object-cover" onError={() => setImageFailed(true)} /> : initials}
            </div>
            <div className="min-w-0">
              <p className="type-user-name truncate text-slate-900">{name}</p>
              <p className="type-user-email truncate text-slate-500">{email}</p>
              <p className="truncate text-xs text-slate-500">{role}</p>
            </div>
          </div>
          <div className="p-2">
            <button type="button" role="menuitem" onClick={() => navigate(onOpenProfile)} className={menuActionClass}>
              <UserRound className="h-4 w-4 text-slate-500" /> Profile
            </button>
            <button type="button" role="menuitem" onClick={() => navigate(onOpenAccountSettings)} className={menuActionClass}>
              <Settings className="h-4 w-4 text-slate-500" /> Account Settings
            </button>
            <button type="button" role="menuitem" onClick={() => navigate(onOpenSecurity)} className={menuActionClass}>
              <KeyRound className="h-4 w-4 text-slate-500" /> Security
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button type="button" role="menuitem" onClick={() => { setOpen(false); void signOut(auth); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
