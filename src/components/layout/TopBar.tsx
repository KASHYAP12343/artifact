import { Eye, EyeOff, Sun, Moon, LogOut, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useAuth } from '../../hooks/useAuth';
import { cn } from '../../lib/utils';
import { SecurityPinModal } from '../ui/SecurityPinModal';

export function TopBar() {
  const { isDark, toggleDark, profitsVisible, setProfitsVisible } = useAppStore();
  const { userName, userRole, signOut } = useAuth();

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleEyeClick = () => {
    if (profitsVisible) {
      setProfitsVisible(false);
      useAppStore.getState().addToast('Profits hidden and locked', 'info');
    } else {
      setPinModalOpen(true);
    }
  };

  const initials = userName
    ? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <>
      <header className="fixed top-0 left-0 md:left-[200px] right-0 z-40 h-16 flex items-center justify-between px-4 sm:px-6 bg-surface border-b border-border shadow-sm">
        {/* Left: Mobile Brand Box */}
        <div className="flex items-center">
          <div className="flex md:hidden items-center gap-2">
            <div className="flex-shrink-0 w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center bg-surface border border-border">
              <img src="/logo.png" alt="IPOpreneur Logo" className="w-full h-full object-cover" />
            </div>
            <span 
              className="font-serif font-bold text-text tracking-wide"
              style={{ fontSize: '14px', lineHeight: '1' }}
            >
              IPOpreneur
            </span>
          </div>
        </div>

        {/* Right: Eye + Profile */}
        <div className="flex items-center gap-2">
          {/* Eye visibility toggle */}
          <button
            onClick={handleEyeClick}
            className={cn(
              'p-2 rounded-lg transition-smooth cursor-pointer',
              profitsVisible
                ? 'text-gold-dark bg-gold/10'
                : 'text-text-dim hover:bg-surface-2',
            )}
            aria-label={profitsVisible ? 'Hide profit numbers' : 'Show profit numbers'}
          >
            {profitsVisible ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>

          {/* Custom Theme Toggle Switch (Outside) */}
          <div 
            className="flex items-center cursor-pointer ml-2 mr-2" 
            onClick={() => toggleDark()}
          >
            <div className={cn(
              "relative w-12 h-6 sm:w-14 sm:h-7 rounded-full transition-colors border border-border",
              isDark ? "bg-surface" : "bg-surface-2"
            )}>
               <div className={cn(
                 "absolute top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center transition-transform duration-300 shadow-sm border border-border bg-surface text-text",
                 isDark ? "left-[calc(100%-1.25rem)] sm:left-[calc(100%-1.5rem)]" : "left-1"
               )}>
                  {isDark ? <Moon size={10} fill="currentColor" strokeWidth={2} /> : <Sun size={10} strokeWidth={2.5} />}
               </div>
            </div>
          </div>

          {/* Profile text + dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setProfileOpen(prev => !prev)}
              className={cn(
                'flex items-center gap-2 pl-2 pr-2 py-1 rounded-xl transition-smooth cursor-pointer',
                profileOpen
                  ? 'bg-surface-2'
                  : 'hover:bg-surface-2',
              )}
            >
              <div className="text-left flex items-center gap-1.5">
                <span 
                  className="text-sm sm:text-base font-medium leading-tight"
                  style={{ color: isDark ? '#FFFFFF' : '#111827' }}
                >
                  Hi, {userName?.split(' ')[0] ?? 'User'}
                </span>
                <ChevronDown
                  size={18}
                  className={cn('transition-transform duration-200', profileOpen && 'rotate-180')}
                  style={{ color: isDark ? '#FFFFFF' : '#111827' }}
                />
              </div>
            </button>

            {/* Dropdown Menu */}
            {profileOpen && (
              <div 
                className="absolute top-full right-0 mt-2 w-[220px] bg-surface-2 border border-border rounded-xl shadow-xl overflow-hidden z-[200]"
              >
                {/* User header */}
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gold flex items-center justify-center text-surface text-sm font-bold shrink-0">
                    {initials}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-text leading-tight">{userName ?? 'User'}</p>
                    <p className="text-xs text-text-dim capitalize mt-0.5">Role: {userRole ?? 'viewer'}</p>
                  </div>
                </div>

                {/* Sign Out */}
                <div className="border-t border-border">
                  <button
                    onClick={signOut}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-loss hover:bg-loss-bg transition-colors cursor-pointer"
                  >
                    <LogOut size={15} />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <SecurityPinModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSuccess={() => setProfitsVisible(true)}
      />
    </>
  );
}
