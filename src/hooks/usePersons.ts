import { useEffect, useCallback } from 'react';
import { useAppStore } from '../store/useAppStore';
import { ipoQueries } from '../lib/ipoQueries';

export function usePersons() {
  const { persons, setPersons, addToast } = useAppStore();

  const fetchPersons = useCallback(async () => {
    if (persons.length > 0) return; // already loaded
    try {
      const data = await ipoQueries.getPersons();
      setPersons(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch persons';
      addToast(message, 'error');
    }
  }, [persons.length, setPersons, addToast]);

  useEffect(() => {
    fetchPersons();
  }, [fetchPersons]);

  return { persons, fetchPersons };
}
