import { useCallback, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useIPOs } from './hooks/useIPOs';
import { useRealtime } from './hooks/useRealtime';
import { useAuth } from './hooks/useAuth';
import { useAppStore } from './store/useAppStore';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './components/auth/LoginPage';
import { UpiPage } from './pages/UpiPage';
import { DashboardPage } from './pages/DashboardPage';
import { IPOsPage } from './pages/IPOsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TpinPage } from './pages/TpinPage';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AccountsPage } from './pages/AccountsPage';
import { BidsPage } from './pages/BidsPage';
import { BidSheetPage } from './pages/BidSheetPage';
import { cn } from './lib/utils';

export default function App() {
  const { isAuthenticated } = useAuth();
  const { fetchIPOs } = useIPOs();
  const isDark = useAppStore((state) => state.isDark);
  const toasts = useAppStore((state) => state.toasts);
  const removeToast = useAppStore((state) => state.removeToast);
  const isLoginLoading = useAppStore((state) => state.isLoginLoading);
  const isAuthenticating = useAppStore((state) => state.isAuthenticating);

  // Sync dark class on mount/change
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Hide profits automatically when switching tabs
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        useAppStore.getState().setProfitsVisible(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleRealtimeChange = useCallback(() => {
    fetchIPOs();
  }, [fetchIPOs]);

  useRealtime(handleRealtimeChange);

  // While checking local storage or exchanging OAuth tokens on initial load, show loading screen
  // instead of null to avoid any white screen flashes.
  if (isAuthenticating) {
    return <LoadingScreen />;
  }

  return (
    <ErrorBoundary>
      {isLoginLoading && <LoadingScreen />}
      {!isAuthenticated ? (
        <LoginPage />
      ) : (
        <AppShell>
          <Routes>
            <Route path="/" element={<UpiPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/ipos" element={<IPOsPage />} />
            <Route path="/tpins" element={<TpinPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/bids" element={<BidsPage />} />
            <Route path="/bids/:ipoId" element={<BidSheetPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      )}

      {/* Global Toast container (visible on Login Page too) */}
      <div className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto z-[100] flex flex-col gap-2 md:max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'toast-enter px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 cursor-pointer bg-surface/95 backdrop-blur-sm border pointer-events-auto',
              toast.type === 'success' && 'text-profit border-profit/30 shadow-[0_4px_12px_rgba(23,131,80,0.15)]',
              toast.type === 'error' && 'text-loss border-loss/30 shadow-[0_4px_12px_rgba(179,38,30,0.15)]',
              toast.type === 'info' && 'text-text border-gold/30',
            )}
            onClick={() => removeToast(toast.id)}
          >
            {toast.type === 'success' && '✓'}
            {toast.type === 'error' && '✕'}
            {toast.type === 'info' && 'ℹ'}
            {toast.message}
          </div>
        ))}
      </div>
    </ErrorBoundary>
  );
}
