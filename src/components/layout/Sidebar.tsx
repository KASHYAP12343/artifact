import { NavLink } from 'react-router-dom';
import { LayoutDashboard, List, QrCode, Key, Users, FileText } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';

const navItems = [
  { to: '/', label: 'UPI IDs', icon: QrCode },
  { to: '/bids', label: 'Bids', icon: FileText },
  { to: '/ipos', label: 'IPOs', icon: List },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'Accounts', icon: Users },
  { to: '/tpins', label: 'TPINs', icon: Key },
];

export function Sidebar() {
  const { userName, userRole } = useAuth();

  const initials = userName
    ? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <aside className="fixed left-0 top-0 bottom-0 h-screen z-50 flex flex-col bg-surface border-r border-border w-[200px] hidden md:flex">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-border">
        <div className="flex-shrink-0 w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center bg-surface border border-border">
          <img src="/logo.png" alt="IPOpreneur Logo" className="w-full h-full object-cover" />
        </div>
        <span className="font-serif font-bold text-lg text-text whitespace-nowrap tracking-wide">
          IPOpreneur
        </span>
      </div>

      {/* Nav */}
      <nav className="py-3 px-2 flex flex-col gap-0.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-smooth',
                isActive
                  ? 'bg-gold/10 text-gold-dark'
                  : 'text-text-dim hover:bg-base hover:text-text',
              )
            }
          >
            <item.icon size={18} className="shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="mt-auto px-3 py-4 border-t border-border">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl bg-base">
          {/* Avatar */}
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gold flex items-center justify-center text-surface text-xs font-bold">
            {initials}
          </div>
          {/* Info */}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-text truncate leading-tight">
              {userName ?? 'User'}
            </p>
            <p className="text-[10px] text-text-dim leading-tight mt-0.5 capitalize">
              Role: {userRole ?? 'viewer'}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
