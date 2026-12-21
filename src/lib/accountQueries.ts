import { supabase, IS_DEMO_MODE } from './supabase';
import { DEMO_ACCOUNTS, DEMO_BIDS, DEMO_IPOS } from './demoData';
import type { AccountWithStats, Account } from '../types';

/**
 * Fetch all accounts joined with their lifetime P&L stats from account_pnl view.
 * Ordered by priority ascending (tie-breaking with name).
 */
export async function fetchAccounts(): Promise<AccountWithStats[]> {
  if (IS_DEMO_MODE) {
    return [...DEMO_ACCOUNTS].sort((a, b) => a.priority - b.priority);
  }
  let accData: any[] = [];
  
  // Try ordering by priority first
  const { data, error: accErr } = await supabase
    .from('accounts')
    .select('*')
    .order('priority', { ascending: true })
    .order('name', { ascending: true });

  if (accErr) {
    if (accErr.message?.includes('priority')) {
      // Priority column not added yet, fallback to alphabetical
      const fallback = await supabase.from('accounts').select('*').order('name', { ascending: true });
      if (fallback.error) throw fallback.error;
      accData = fallback.data || [];
    } else {
      console.error('Error fetching accounts:', accErr);
      throw accErr;
    }
  } else {
    accData = data || [];
  }

  const { data: pnlData } = await supabase.from('account_pnl').select('*');

  const pnlMap = new Map<string, any>();
  if (pnlData) {
    for (const p of pnlData) {
      pnlMap.set(p.account_id, p);
    }
  }

  return accData.map((row: any, idx: number) => {
    const pnl = pnlMap.get(row.id);
    return {
      id: row.id,
      name: row.name,
      name_key: row.name_key,
      person_id: row.person_id,
      priority: typeof row.priority === 'number' && row.priority > 0 ? row.priority : idx + 1,
      phone: row.phone || null,
      broker_pin: row.broker_pin || null,
      is_active: row.is_active ?? true,
      archived_at: row.archived_at,
      created_at: row.created_at,
      total_bids: Number(pnl?.total_bids ?? 0),
      allotted_bids: Number(pnl?.allotted_bids ?? 0),
      total_profit: Number(pnl?.total_profit ?? 0),
    };
  });
}

/**
 * Add a single account. Appends to the end with max(priority) + 1.
 */
export async function addAccount(
  name: string,
  phone?: string,
  broker_pin?: string,
  person_id?: string | null,
): Promise<{ success: boolean; account?: Account; status?: 'exists' }> {
  const cleanName = name.trim().replace(/\s+/g, ' ');
  if (!cleanName) return { success: false };

  if (IS_DEMO_MODE) {
    if (DEMO_ACCOUNTS.some((a) => a.name_key === cleanName.toUpperCase())) {
      return { success: false, status: 'exists' };
    }
    const created: AccountWithStats = {
      id: `acc-${Date.now()}`,
      name: cleanName,
      name_key: cleanName.toUpperCase(),
      person_id: person_id ?? null,
      priority: DEMO_ACCOUNTS.length + 1,
      phone: phone?.trim() || null,
      broker_pin: broker_pin?.trim() || null,
      is_active: true,
      archived_at: null,
      created_at: new Date().toISOString(),
      total_bids: 0,
      allotted_bids: 0,
      total_profit: 0,
    };
    DEMO_ACCOUNTS.push(created);
    return { success: true, account: created };
  }

  // Fetch max priority
  let nextPriority = 1;
  try {
    const { data: maxRows } = await supabase
      .from('accounts')
      .select('priority')
      .order('priority', { ascending: false })
      .limit(1);

    const firstRow = maxRows?.[0];
    if (firstRow && typeof firstRow.priority === 'number') {
      nextPriority = firstRow.priority + 1;
    }
  } catch {
    // If priority column doesn't exist yet, proceed with fallback
  }

  const insertPayload: any = {
    name: cleanName,
    priority: nextPriority,
    person_id: person_id ?? null,
  };
  if (phone?.trim()) insertPayload.phone = phone.trim();
  if (broker_pin?.trim()) insertPayload.broker_pin = broker_pin.trim();

  let { data, error } = await supabase
    .from('accounts')
    .insert(insertPayload)
    .select()
    .single();

  if (error && (error.message?.includes('priority') || error.message?.includes('phone') || error.message?.includes('broker_pin'))) {
    const retry = await supabase.from('accounts').insert({ name: cleanName }).select().single();
    if (retry.error) throw retry.error;
    data = retry.data;
  } else if (error) {
    // 23505 = unique constraint violation on name_key
    if (error.code === '23505') {
      return { success: false, status: 'exists' };
    }
    throw error;
  }

  // Also sync to TPINs vault if phone or broker_pin provided
  if (phone?.trim() || broker_pin?.trim()) {
    try {
      await supabase.from('tpins').insert([{
        person_name: cleanName,
        tpin_code: '',
        phone: phone?.trim() || null,
        broker_pin: broker_pin?.trim() || null,
      }]);
    } catch (tpinErr) {
      console.warn('Could not auto-create TPIN entry:', tpinErr);
    }
  }

  return {
    success: true,
    account: data
      ? {
          ...data,
          priority: typeof data.priority === 'number' ? data.priority : nextPriority,
        }
      : undefined,
  };
}

/**
 * Bulk import accounts from string array (e.g. parsed from Excel).
 * Appends new accounts sequentially at max(priority) + 1.
 */
export async function bulkImportAccounts(names: string[]): Promise<{ added: number; skipped: number }> {
  const normalizedMap = new Map<string, string>();
  for (const raw of names) {
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (!trimmed) continue;
    const key = trimmed.toUpperCase();
    if (!normalizedMap.has(key)) {
      normalizedMap.set(key, trimmed);
    }
  }

  if (normalizedMap.size === 0) return { added: 0, skipped: 0 };

  // Fetch existing name_keys and max priority
  const [existingRes, maxPriRes] = await Promise.all([
    supabase.from('accounts').select('name_key'),
    supabase.from('accounts').select('priority').order('priority', { ascending: false }).limit(1),
  ]);

  if (existingRes.error) throw existingRes.error;

  const existingKeys = new Set((existingRes.data || []).map((a: any) => a.name_key));
  const firstPriRow = maxPriRes.data?.[0];
  let curPriority =
    firstPriRow && typeof firstPriRow.priority === 'number'
      ? firstPriRow.priority
      : 0;

  const toInsert: { name: string; priority: number }[] = [];
  let skipped = 0;

  for (const [key, displayName] of normalizedMap.entries()) {
    if (existingKeys.has(key)) {
      skipped++;
    } else {
      curPriority++;
      toInsert.push({ name: displayName, priority: curPriority });
    }
  }

  if (toInsert.length > 0) {
    let { error: insertErr } = await supabase.from('accounts').insert(toInsert);

    if (insertErr && insertErr.message?.includes('priority')) {
      const fallbackToInsert = toInsert.map(({ name }) => ({ name }));
      const retry = await supabase.from('accounts').insert(fallbackToInsert);
      if (retry.error) throw retry.error;
    } else if (insertErr) {
      throw insertErr;
    }
  }

  return { added: toInsert.length, skipped };
}

/**
 * Update the priority order of all accounts (atomic via RPC, with batch fallback).
 */
export async function reorderAccounts(orderedIds: string[]): Promise<void> {
  if (orderedIds.length === 0) return;
  if (IS_DEMO_MODE) {
    orderedIds.forEach((id, idx) => {
      const acc = DEMO_ACCOUNTS.find((a) => a.id === id);
      if (acc) acc.priority = idx + 1;
    });
    return;
  }

  // 1. Try atomic PostgreSQL RPC function
  const { error: rpcError } = await supabase.rpc('reorder_accounts', {
    p_ordered_ids: orderedIds,
  });

  if (!rpcError) return;

  console.warn('RPC reorder_accounts unavailable, falling back to batch updates:', rpcError.message);

  // 2. Fallback: update priorities in batches
  const updates = orderedIds.map((id, index) =>
    supabase
      .from('accounts')
      .update({ priority: index + 1 })
      .eq('id', id)
  );

  const results = await Promise.all(updates);
  const failure = results.find((r) => r.error);
  if (failure?.error) throw failure.error;
}

/**
 * Link an account to a person (Member 1-5) or set to null (3rd Party).
 */
export async function linkAccountPerson(accountId: string, personId: string | null): Promise<void> {
  if (IS_DEMO_MODE) {
    const acc = DEMO_ACCOUNTS.find((a) => a.id === accountId);
    if (acc) acc.person_id = personId;
    return;
  }
  const { error } = await supabase
    .from('accounts')
    .update({ person_id: personId })
    .eq('id', accountId);

  if (error) throw error;
}

/**
 * Delete accounts permanently and re-compact priorities.
 */
export async function deleteAccounts(accountIds: string[]): Promise<void> {
  if (accountIds.length === 0) return;
  if (IS_DEMO_MODE) {
    for (let i = DEMO_ACCOUNTS.length - 1; i >= 0; i--) {
      if (accountIds.includes(DEMO_ACCOUNTS[i]!.id)) DEMO_ACCOUNTS.splice(i, 1);
    }
    return;
  }

  const { error } = await supabase
    .from('accounts')
    .delete()
    .in('id', accountIds);

  if (error) throw error;

  // Attempt to compact priorities so no gaps remain
  try {
    await supabase.rpc('compact_account_priorities');
  } catch {
    // Non-blocking fallback
  }
}

/**
 * Update an account's name, phone, and broker PIN, and sync account_name on its bids.
 */
export async function updateAccountDetails(
  accountId: string,
  updates: { name: string; phone?: string; broker_pin?: string; person_id?: string | null },
): Promise<{ success: boolean; status?: 'exists' }> {
  const cleanName = updates.name.trim().replace(/\s+/g, ' ');
  if (!cleanName) return { success: false };

  if (IS_DEMO_MODE) {
    const conflict = DEMO_ACCOUNTS.some(
      (a) => a.id !== accountId && a.name_key === cleanName.toUpperCase(),
    );
    if (conflict) return { success: false, status: 'exists' };
    const acc = DEMO_ACCOUNTS.find((a) => a.id === accountId);
    if (acc) {
      acc.name = cleanName;
      acc.name_key = cleanName.toUpperCase();
      acc.phone = updates.phone?.trim() || null;
      acc.broker_pin = updates.broker_pin?.trim() || null;
      if (updates.person_id !== undefined) {
        acc.person_id = updates.person_id;
      }
    }
    for (const b of DEMO_BIDS) {
      if (b.account_id === accountId) b.account_name = cleanName;
    }
    return { success: true };
  }

  const payload: {
    name: string;
    phone?: string | null;
    broker_pin?: string | null;
    person_id?: string | null;
  } = {
    name: cleanName,
    phone: updates.phone?.trim() || null,
    broker_pin: updates.broker_pin?.trim() || null,
  };
  if (updates.person_id !== undefined) {
    payload.person_id = updates.person_id;
  }

  let { error } = await supabase
    .from('accounts')
    .update(payload)
    .eq('id', accountId);

  if (error && (error.message?.includes('phone') || error.message?.includes('broker_pin'))) {
    const fallbackPayload: { name: string; person_id?: string | null } = { name: cleanName };
    if (updates.person_id !== undefined) fallbackPayload.person_id = updates.person_id;
    const retry = await supabase
      .from('accounts')
      .update(fallbackPayload)
      .eq('id', accountId);
    error = retry.error;
  }

  if (error) {
    if (error.code === '23505' && (error.message?.includes('accounts_name_key_uniq') || error.message?.includes('name_key'))) {
      return { success: false, status: 'exists' };
    }
    if (error.message?.includes('Cannot change person link')) {
      throw new Error('Cannot switch Personal / 3rd Party because this account already has bids.');
    }
    throw error;
  }

  // Keep denormalized account_name in bids in sync
  const { error: bidsSyncErr } = await supabase
    .from('bids')
    .update({ account_name: cleanName })
    .eq('account_id', accountId);

  if (bidsSyncErr) {
    console.warn('Could not sync account_name in bids:', bidsSyncErr.message);
  }

  return { success: true };
}

export interface AccountIpoHistoryItem {
  bid_id: string;
  ipo_id: string;
  ipo_name: string;
  ipo_type: 'Mainboard' | 'SME';
  category: 'RETAIL' | 'SHNI' | 'BHNI';
  listing_date: string | null;
  ipo_date: string;
  allotted: boolean | null;
  profit: number;
}

/**
 * Fetch all IPO bids/profits for a specific account, sorted by listing/IPO date descending.
 */
export async function fetchAccountIpoHistory(accountId: string): Promise<AccountIpoHistoryItem[]> {
  if (IS_DEMO_MODE) {
    const items: AccountIpoHistoryItem[] = DEMO_BIDS
      .filter((b) => b.account_id === accountId)
      .map((b) => {
        const ipo = DEMO_IPOS.find((i) => i.id === b.ipo_id);
        return {
          bid_id: b.id,
          ipo_id: b.ipo_id,
          ipo_name: ipo?.name || 'Untitled IPO',
          ipo_type: ipo?.ipo_type === 'SME' ? 'SME' : 'Mainboard',
          category: b.category,
          listing_date: ipo?.listing_date || null,
          ipo_date: ipo?.ipo_date || '',
          allotted: b.allotted,
          profit: b.profit,
        };
      });
    return items.sort((a, b) => {
      const dateA = new Date(a.listing_date || a.ipo_date || 0).getTime();
      const dateB = new Date(b.listing_date || b.ipo_date || 0).getTime();
      return dateB - dateA;
    });
  }
  const { data, error } = await supabase
    .from('bids')
    .select('id, ipo_id, category, allotted, profit, ipo:ipos(id, name, ipo_type, ipo_date, listing_date)')
    .eq('account_id', accountId);

  if (error) throw error;

  const items: AccountIpoHistoryItem[] = (data || []).map((row: any) => {
    const ipo = Array.isArray(row.ipo) ? row.ipo[0] : row.ipo;
    return {
      bid_id: row.id,
      ipo_id: row.ipo_id,
      ipo_name: ipo?.name || 'Untitled IPO',
      ipo_type: ipo?.ipo_type === 'SME' ? 'SME' : 'Mainboard',
      category: row.category || 'RETAIL',
      listing_date: ipo?.listing_date || null,
      ipo_date: ipo?.ipo_date || '',
      allotted: row.allotted ?? null,
      profit: Number(row.profit) || 0,
    };
  });

  return items.sort((a, b) => {
    const dateA = new Date(a.listing_date || a.ipo_date || 0).getTime();
    const dateB = new Date(b.listing_date || b.ipo_date || 0).getTime();
    return dateB - dateA;
  });
}
