import { useState, useEffect, useCallback } from 'react';
import { supabase, IS_DEMO_MODE } from '../lib/supabase';
import { DEMO_UPI_PEOPLE } from '../lib/demoData';
import { useAppStore } from '../store/useAppStore';
import type { UpiPerson, Bank } from '../types';

export function useUpi() {
  const [people, setPeople] = useState<UpiPerson[]>([]);
  const [isLoading, setLocalLoading] = useState<boolean>(true);
  const { addToast } = useAppStore();

  const fetchPeopleAndBanks = useCallback(async () => {
    setLocalLoading(true);
    if (IS_DEMO_MODE) {
      setPeople(DEMO_UPI_PEOPLE);
      setLocalLoading(false);
      return;
    }
    try {
      const [peopleRes, banksRes] = await Promise.all([
        supabase.from('people').select('*'),
        supabase.from('banks').select('*')
      ]);

      if (peopleRes.error) throw peopleRes.error;
      if (banksRes.error) throw banksRes.error;

      const allPeople = (peopleRes.data ?? []) as UpiPerson[];
      const allBanks = (banksRes.data ?? []) as Bank[];

      const merged = allPeople.map((p) => ({
        ...p,
        banks: allBanks.filter((b) => b.person_id === p.id)
      }));

      // Sort by updated_at descending
      merged.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
      setPeople(merged);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch UPI data';
      addToast(message, 'error');
    } finally {
      setLocalLoading(false);
    }
  }, [addToast]);

  // Subscriptions for real-time
  useEffect(() => {
    fetchPeopleAndBanks();
    if (IS_DEMO_MODE) return;

    const peopleChannel = supabase
      .channel('realtime-people')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'people' }, () => {
        fetchPeopleAndBanks();
      })
      .subscribe();

    const banksChannel = supabase
      .channel('realtime-banks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'banks' }, () => {
        fetchPeopleAndBanks();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(peopleChannel);
      supabase.removeChannel(banksChannel);
    };
  }, [fetchPeopleAndBanks]);

  // Create Person
  const createPerson = async (name: string, color: string) => {
    try {
      const { error } = await supabase.from('people').insert({ name: name.trim(), color });
      if (error) throw error;
      addToast(`Person "${name}" added successfully!`, 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add person';
      addToast(message, 'error');
      return false;
    }
  };

  // Update Person
  const editPerson = async (id: string, name: string, color: string) => {
    try {
      const { error } = await supabase
        .from('people')
        .update({ name: name.trim(), color, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      addToast('Person details updated', 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update person';
      addToast(message, 'error');
      return false;
    }
  };

  // Delete Person
  const removePerson = async (id: string) => {
    try {
      const { error } = await supabase.from('people').delete().eq('id', id);
      if (error) throw error;
      addToast('Person deleted', 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete person';
      addToast(message, 'error');
      return false;
    }
  };

  // Create Bank
  const createBank = async (
    personId: string,
    type: 'upi' | 'qr_image',
    bankName: string,
    upiId: string | null,
    qrImageUrl: string | null
  ) => {
    try {
      const { error } = await supabase.from('banks').insert({
        person_id: personId,
        type,
        bank_name: bankName.trim(),
        upi_id: upiId ? upiId.trim() : null,
        qr_image_url: qrImageUrl,
        qr_image_path: type === 'qr_image' ? `base64/${personId}/${Date.now()}.jpg` : null
      });
      if (error) throw error;

      // Touch person updated_at
      await supabase
        .from('people')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', personId);

      addToast('Bank account added', 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to add bank account';
      addToast(message, 'error');
      return false;
    }
  };

  // Update Bank
  const editBank = async (
    bankId: string,
    personId: string,
    type: 'upi' | 'qr_image',
    bankName: string,
    upiId: string | null,
    qrImageUrl: string | null
  ) => {
    try {
      const { error } = await supabase
        .from('banks')
        .update({
          type,
          bank_name: bankName.trim(),
          upi_id: upiId ? upiId.trim() : null,
          qr_image_url: qrImageUrl,
          updated_at: new Date().toISOString()
        })
        .eq('id', bankId);
      if (error) throw error;

      // Touch person updated_at
      await supabase
        .from('people')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', personId);

      addToast('Bank account updated', 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update bank account';
      addToast(message, 'error');
      return false;
    }
  };

  // Delete Bank
  const removeBank = async (bankId: string, personId: string) => {
    try {
      const { error } = await supabase.from('banks').delete().eq('id', bankId);
      if (error) throw error;

      // Touch person updated_at
      await supabase
        .from('people')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', personId);

      addToast('Bank account deleted', 'success');
      await fetchPeopleAndBanks();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete bank account';
      addToast(message, 'error');
      return false;
    }
  };

  return {
    people,
    isLoading,
    createPerson,
    editPerson,
    removePerson,
    createBank,
    editBank,
    removeBank,
    refresh: fetchPeopleAndBanks
  };
}
