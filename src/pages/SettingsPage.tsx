import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../hooks/useAuth';
import { Sun, Moon, LogOut, User } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { cn } from '../lib/utils';

export function SettingsPage() {
  const { isDark, toggleDark } = useAppStore();
  const { userName, userRole, signOut } = useAuth();

  const handleThemeChange = (dark: boolean) => {
    if (isDark !== dark) {
      toggleDark();
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-2xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text">
          Settings
        </h1>
        <p className="text-sm text-text-dim mt-0.5">
          Manage your dashboard preferences and account
        </p>
      </div>

      <div className="space-y-6">
        {/* Theme Card */}
        <div className="bg-surface rounded-2xl border border-border p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-text">
              Appearance
            </h3>
            <p className="text-xs text-text-dim mt-0.5">
              Customize how the IPO P&L Dashboard looks on your screen
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Light Mode Selector Card */}
            <button
              onClick={() => handleThemeChange(false)}
              className={cn(
                "p-4 rounded-xl border flex flex-col items-center gap-3 transition-all cursor-pointer",
                !isDark 
                  ? "bg-gold/15 border-gold text-gold"
                  : "bg-surface-2 bg-surface/30 border-border text-text-dim hover:bg-surface-2 dark:hover:bg-surface"
              )}
            >
              <Sun size={24} />
              <span className="text-sm font-semibold">Light Theme</span>
            </button>

            {/* Dark Mode Selector Card */}
            <button
              onClick={() => handleThemeChange(true)}
              className={cn(
                "p-4 rounded-xl border flex flex-col items-center gap-3 transition-all cursor-pointer",
                isDark 
                  ? "bg-gold/15 border-gold text-gold"
                  : "bg-surface-2 bg-surface/30 border-border text-text-dim hover:bg-surface-2 dark:hover:bg-surface"
              )}
            >
              <Moon size={24} />
              <span className="text-sm font-semibold">Dark Theme</span>
            </button>
          </div>
        </div>

        {/* Account Info & Logout Card */}
        <div className="bg-surface rounded-2xl border border-border p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-text">
              Account Profile
            </h3>
            <p className="text-xs text-text-dim mt-0.5">
              Your logged-in session credentials and user privileges
            </p>
          </div>

          <div className="flex items-center justify-between p-4 bg-surface-2 bg-surface/30 border border-border rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gold-dark to-gold flex items-center justify-center text-surface font-bold">
                {userName?.charAt(0).toUpperCase() ?? <User size={18} />}
              </div>
              <div>
                <p className="text-sm font-semibold text-text">
                  {userName ?? 'User Profile'}
                </p>
                <p className="text-xs text-text-dim">
                  Role: <span className="capitalize">{userRole ?? 'viewer'}</span>
                </p>
              </div>
            </div>
            <Badge variant={userRole === 'editor' ? 'retail' : 'default'}>
              {userRole ?? 'viewer'}
            </Badge>
          </div>

          <div className="pt-2 border-t border-border flex justify-end">
            <Button
              variant="secondary"
              onClick={signOut}
              className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/30 dark:hover:bg-red-950/20 rounded-xl cursor-pointer"
            >
              <LogOut size={16} className="mr-1.5" />
              Sign Out from Account
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
