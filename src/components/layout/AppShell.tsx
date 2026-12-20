import { type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, List, QrCode, Key, Users, FileText } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';

interface AppShellProps {
  children: ReactNode;
}

const navItems = [
  { to: '/', label: 'UPI IDs', icon: QrCode },
  { to: '/bids', label: 'Bids', icon: FileText },
  { to: '/ipos', label: 'IPOs', icon: List },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'Accounts', icon: Users },
  { to: '/tpins', label: 'TPINs', icon: Key },
];

export function AppShell({ children }: AppShellProps) {
  useAppStore();

  return (
    <div className="min-h-screen bg-base pb-20 md:pb-0 relative overflow-hidden">
      {/* Ambient Glow */}
      <div 
        className="absolute top-0 left-0 right-0 h-[600px] pointer-events-none z-0"
        style={{ background: 'radial-gradient(120% 90% at 50% 0%, var(--bg-glow) 0%, var(--bg-base) 55%)' }}
      />
      <div className="relative z-10">
        <Sidebar />
        <TopBar />

      {/* Main content area — offset by sidebar on desktop */}
      <main className="pt-16 min-h-screen ml-0 md:ml-[200px]">
        <div className="p-4 sm:p-6 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8">{children}</div>
      </main>

      {/* Bottom Nav Bar for Mobile */}
      <nav
        className="fixed bottom-0 left-0 right-0 h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] z-50 bg-surface border-t border-border flex items-center justify-around md:hidden px-2 shadow-2xl select-none"
        style={{ backgroundColor: 'var(--surface)' }}
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 flex-1 py-1 rounded-xl transition text-[10px] font-semibold',
                isActive
                  ? 'text-gold'
                  : 'text-text-dim hover:text-text',
              )
            }
          >
            <item.icon size={18} className="shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      </div>
    </div>
  );
}
