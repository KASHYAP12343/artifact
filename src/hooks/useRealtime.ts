import { useEffect, useRef } from 'react';
import { supabase, IS_DEMO_MODE } from '../lib/supabase';
import { useAppStore } from '../store/useAppStore';
import type { RealtimeChannel } from '@supabase/supabase-js';

/**
 * Subscribe to Supabase Realtime on `ipos` and `allotments` tables.
 * Calls onDataChange whenever a change is detected.
 */
export function useRealtime(onDataChange: () => void) {
  const { setIsLive } = useAppStore();
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (IS_DEMO_MODE) {
      setIsLive(true);
      return;
    }
    const channel = supabase
      .channel('ipo-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ipos' },
        () => {
          onDataChange();
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'allotments' },
        () => {
          onDataChange();
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsLive(true);
        } else {
          setIsLive(false);
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        setIsLive(false);
      }
    };
  }, [onDataChange, setIsLive]);
}
