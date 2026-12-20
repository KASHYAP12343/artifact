import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { IS_DEMO_MODE } from './demoData';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) || 'https://demo.supabase.co';
const supabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || 'demo-anon-key';

export { IS_DEMO_MODE };

export const supabase: SupabaseClient = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: !IS_DEMO_MODE,
    autoRefreshToken: !IS_DEMO_MODE,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});
