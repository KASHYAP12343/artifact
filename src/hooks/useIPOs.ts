import { useEffect, useCallback, useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { ipoQueries } from '../lib/ipoQueries';
import type { Ipo } from '../types';

export function useIPOs() {
  const { ipos, setIPOs, setLoading, addToast, filters } = useAppStore();
  
  const activeAccountFilter = useMemo(() => {
    return filters.accountGroup as 'all' | 'first5' | 'thirdParty';
  }, [filters.accountGroup]);

  const fetchIPOs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ipoQueries.getIposFiltered(activeAccountFilter);
      setIPOs(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch IPOs';
      addToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeAccountFilter, setIPOs, setLoading, addToast]);

  useEffect(() => {
    fetchIPOs();
  }, [fetchIPOs]);

  const createIPO = async (ipoData: Partial<Ipo>, allotmentRows: { person_id: string; category: string; allotted: number; profit: number }[]) => {
    try {
      await ipoQueries.createIpo(ipoData, allotmentRows);
      addToast(`IPO "${ipoData.name}" created successfully!`, 'success');
      await fetchIPOs();
      return true;
    } catch (err: any) {
      // Check for unique constraint violation
      const isUniqueViolated = err.code === '23505';
      const message = isUniqueViolated
        ? 'This person already has an entry for this category — edit that row instead of adding a new one.'
        : err instanceof Error ? err.message : 'Failed to create IPO';
      addToast(message, 'error');
      return false;
    }
  };

  const updateIPO = async (id: string, ipoData: Partial<Ipo>, newAllotmentRows: { person_id: string; category: string; allotted: number; profit: number }[]) => {
    try {
      await ipoQueries.updateIpo(id, ipoData, newAllotmentRows);
      addToast('IPO details updated', 'success');
      await fetchIPOs();
      return true;
    } catch (err: any) {
      const isUniqueViolated = err.code === '23505';
      const message = isUniqueViolated
        ? 'This person already has an entry for this category — edit that row instead of adding a new one.'
        : err instanceof Error ? err.message : 'Failed to update IPO';
      addToast(message, 'error');
      return false;
    }
  };

  const deleteIPO = async (ipoId: string) => {
    try {
      await ipoQueries.deleteIpo(ipoId);
      addToast('IPO deleted', 'success');
      await fetchIPOs();
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete IPO';
      addToast(message, 'error');
      return false;
    }
  };

  return { ipos, fetchIPOs, createIPO, updateIPO, deleteIPO };
}
