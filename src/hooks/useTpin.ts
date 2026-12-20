import { useState, useEffect, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { supabase, IS_DEMO_MODE } from '../lib/supabase';
import { DEMO_TPINS } from '../lib/demoData';
import type { TpinRecord } from '../types';

export function useTpin() {
  const [tpins, setTpins] = useState<TpinRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { addToast } = useAppStore();

  const fetchTpins = useCallback(async () => {
    setIsLoading(true);
    if (IS_DEMO_MODE) {
      setTpins(DEMO_TPINS);
      setIsLoading(false);
      return;
    }
    try {
      const { data: tpinRows, error: tpinErr } = await supabase
        .from('tpins')
        .select('*')
        .order('person_name', { ascending: true });

      if (tpinErr) throw tpinErr;

      // Also fetch all accounts from accounts table so every existing account appears in TPINs
      const { data: accountRows } = await supabase
        .from('accounts')
        .select('id, name, phone, broker_pin, priority')
        .order('priority', { ascending: true })
        .order('name', { ascending: true });

      const existingTpinMap = new Map<string, TpinRecord>();
      for (const t of tpinRows || []) {
        existingTpinMap.set(t.person_name.trim().toUpperCase(), t);
      }

      const mergedList: TpinRecord[] = [...(tpinRows || [])];

      for (const acc of accountRows || []) {
        const cleanName = acc.name.trim().toUpperCase();
        if (!existingTpinMap.has(cleanName)) {
          const virtualRecord: TpinRecord = {
            id: `acc-${acc.id}`,
            person_name: acc.name,
            tpin_code: '',
            broker_pin: acc.broker_pin || '',
            phone: acc.phone || '',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          mergedList.push(virtualRecord);
          existingTpinMap.set(cleanName, virtualRecord);
        } else {
          const existing = existingTpinMap.get(cleanName)!;
          if (!existing.phone && acc.phone) existing.phone = acc.phone;
          if (!existing.broker_pin && acc.broker_pin) existing.broker_pin = acc.broker_pin;
        }
      }

      // Sort by person_name ascending
      mergedList.sort((a, b) => a.person_name.localeCompare(b.person_name, undefined, { sensitivity: 'base' }));

      setTpins(mergedList);
    } catch (error: any) {
      addToast(error.message || 'Failed to fetch TPINs', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchTpins();
  }, [fetchTpins]);

  const addTpin = async (person_name: string, tpin_code: string, broker_pin?: string, phone?: string) => {
    try {
      const payload: any = { person_name, tpin_code };
      if (broker_pin?.trim()) payload.broker_pin = broker_pin.trim();
      if (phone?.trim()) payload.phone = phone.trim();
      const { data, error } = await supabase
        .from('tpins')
        .insert([payload])
        .select()
        .single();

      if (error) throw error;
      
      setTpins(prev => [...prev, data]);
      addToast('TPIN added successfully', 'success');
      return { data, error: null };
    } catch (error: any) {
      addToast(error.message || 'Failed to add TPIN', 'error');
      return { data: null, error };
    }
  };

  const updateTpin = async (id: string, updates: Partial<TpinRecord>) => {
    try {
      if (id.startsWith('acc-')) {
        const payload: any = {
          person_name: updates.person_name,
          tpin_code: updates.tpin_code || '',
          broker_pin: updates.broker_pin?.trim() || null,
          phone: updates.phone?.trim() || null,
        };
        const { data, error } = await supabase
          .from('tpins')
          .insert([payload])
          .select()
          .single();

        if (error) throw error;

        // Also update accounts table phone & broker_pin
        const rawAccId = id.replace('acc-', '');
        try {
          await supabase
            .from('accounts')
            .update({ phone: updates.phone?.trim() || null, broker_pin: updates.broker_pin?.trim() || null })
            .eq('id', rawAccId);
        } catch {
          // ignore if accounts columns not yet migrated
        }

        setTpins(prev => prev.map(tpin => tpin.id === id ? data : tpin));
        addToast('TPIN saved successfully', 'success');
        return { data, error: null };
      }

      const { data, error } = await supabase
        .from('tpins')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      setTpins(prev => prev.map(tpin => tpin.id === id ? data : tpin));
      addToast('TPIN updated successfully', 'success');
      return { data, error: null };
    } catch (error: any) {
      addToast(error.message || 'Failed to update TPIN', 'error');
      return { data: null, error };
    }
  };

  const deleteTpin = async (id: string) => {
    try {
      if (id.startsWith('acc-')) {
        setTpins(prev => prev.filter(tpin => tpin.id !== id));
        addToast('TPIN removed from view', 'success');
        return { error: null };
      }

      const { error } = await supabase
        .from('tpins')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setTpins(prev => prev.filter(tpin => tpin.id !== id));
      addToast('TPIN deleted successfully', 'success');
      return { error: null };
    } catch (error: any) {
      addToast(error.message || 'Failed to delete TPIN', 'error');
      return { error };
    }
  };

  return {
    tpins,
    isLoading,
    addTpin,
    updateTpin,
    deleteTpin,
    refreshTpins: fetchTpins
  };
}
