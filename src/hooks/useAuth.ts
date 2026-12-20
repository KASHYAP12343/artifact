import { useEffect, useCallback } from 'react';
import { supabase, IS_DEMO_MODE } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import type { UserRole } from '../types';

let isFetchingRole = false;

// If we are booting up and there is an OAuth hash in the URL, immediately show loading screen
// before React even mounts the login page to avoid the 1-second flash of the login screen.
if (typeof window !== 'undefined' && window.location.hash.includes('access_token=')) {
  useAppStore.getState().setLoginLoading(true);
  useAppStore.getState().setAuthenticating(true);
}

export function useAuth() {
  const { isAuthenticated, userId, userRole, userName, setAuth, clearAuth, addToast, setLoginLoading, setAuthenticating } =
    useAppStore();

  const fetchRole = useCallback(
    async (uid: string, isNewLogin: boolean = false) => {
      if (isFetchingRole) return;
      isFetchingRole = true;

      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('role, name')
          .eq('id', uid)
          .single();

        if (error || !data) {
          // Security constraint: Deny access if user is not explicitly added to user_roles table
          await supabase.auth.signOut();
          clearAuth();
          setLoginLoading(false);
          setAuthenticating(false);
          if (typeof window !== 'undefined') {
            window.location.hash = ''; // Clear hash so it doesn't trigger loading on reload
          }
          addToast('Access Denied: You have not been granted permission to view this application.', 'error');
          return;
        }
        const wasLoginLoading = useAppStore.getState().isLoginLoading;
        
        if (isNewLogin || wasLoginLoading) {
          setAuthenticating(false);

          // Only show the loading animation ONCE per login — not on every
          // tab switch or page refresh. sessionStorage is cleared when the
          // browser tab/window is closed, so a fresh login always gets it.
          const alreadyShown = sessionStorage.getItem('hasShownLoginAnim') === '1';

          if (!alreadyShown) {
            sessionStorage.setItem('hasShownLoginAnim', '1');
            const duration = isNewLogin ? 2000 : 1000;
            setLoginLoading(true, duration);
            if (typeof window !== 'undefined') {
              window.location.hash = '';
            }
            // Swap out the login page for the app shell under the loading screen
            setTimeout(() => {
              setAuth(uid, data.role as UserRole, data.name);
            }, 100);
            setTimeout(() => {
              setLoginLoading(false);
            }, duration);
          } else {
            // Already showed the animation — skip it silently
            if (typeof window !== 'undefined') {
              window.location.hash = '';
            }
            setAuth(uid, data.role as UserRole, data.name);
          }
        } else {
          setAuthenticating(false);
          setAuth(uid, data.role as UserRole, data.name);
        }
      } finally {
        // Delay releasing the lock slightly to prevent immediate rapid-fire identical events
        setTimeout(() => {
          isFetchingRole = false;
        }, 1000);
      }
    },
    [setAuth, clearAuth, setLoginLoading, setAuthenticating, addToast],
  );

  useEffect(() => {
    if (IS_DEMO_MODE) {
      setAuth('demo-user', 'editor', 'Demo User');
      setAuthenticating(false);
      setLoginLoading(false);
      return;
    }

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        fetchRole(session.user.id, event === 'SIGNED_IN');
      } else {
        useAppStore.getState().setAuthenticating(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchRole, clearAuth, setAuth, setAuthenticating, setLoginLoading]);

  const signIn = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) {
      addToast(error.message, 'error');
      return false;
    }
    return true;
  };

  const signUp = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signUp({ email: cleanEmail, password });
    if (error) {
      addToast(error.message, 'error');
      return false;
    }
    return true;
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) addToast(error.message, 'error');
  };

  const signOut = async () => {
    sessionStorage.removeItem('hasShownLoginAnim');
    await supabase.auth.signOut();
    clearAuth();
  };

  const isEditor = userRole === 'editor';

  return { isAuthenticated, userId, userRole, userName, isEditor, signIn, signUp, signInWithGoogle, signOut };
}
