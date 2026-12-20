import { supabase, IS_DEMO_MODE } from './supabase';
import { DEMO_ACCOUNTS, DEMO_BIDS, DEMO_IPOS, DEMO_PERSONS, DEMO_UPI_PEOPLE } from './demoData';
import type { Bid, BidCategory, IpoWithTotals } from '../types';

/**
 * Fetch all bid-mode IPOs with live summary totals.
 */
export async function fetchBidIpos(): Promise<IpoWithTotals[]> {
  if (IS_DEMO_MODE) {
    return DEMO_IPOS.filter((i) => i.entry_mode === 'bids').map((ipo) => {
      const ipoBids = DEMO_BIDS.filter((b) => b.ipo_id === ipo.id);
      let rAll = 0, rProf = 0, bAll = 0, bProf = 0, sAll = 0, sProf = 0, totalProf = 0;
      for (const b of ipoBids) {
        const isAllotted = b.allotted === true;
        const profit = Number(b.profit) || 0;
        totalProf += profit;
        if (b.category === 'RETAIL') {
          if (isAllotted) rAll++;
          rProf += profit;
        } else if (b.category === 'BHNI') {
          if (isAllotted) bAll++;
          bProf += profit;
        } else if (b.category === 'SHNI') {
          if (isAllotted) sAll++;
          sProf += profit;
        }
      }
      return {
        ...ipo,
        retail_alloted: rAll,
        retail_profit: rProf,
        bhni_alloted: bAll,
        bhni_profit: bProf,
        shni_alloted: sAll,
        shni_profit: sProf,
        total_profit: totalProf,
      };
    });
  }
  const { data: ipos, error: ipoErr } = await supabase
    .from('ipos')
    .select('*')
    .eq('entry_mode', 'bids')
    .order('ipo_date', { ascending: false });

  if (ipoErr) throw ipoErr;
  if (!ipos || ipos.length === 0) return [];

  const ipoIds = ipos.map((i: any) => i.id);

  // Fetch bids summary
  const { data: bids, error: bidsErr } = await supabase
    .from('bids')
    .select('ipo_id, category, allotted, profit')
    .in('ipo_id', ipoIds);

  if (bidsErr) throw bidsErr;

  const bidsByIpo = new Map<string, any[]>();
  for (const b of bids || []) {
    const list = bidsByIpo.get(b.ipo_id) || [];
    list.push(b);
    bidsByIpo.set(b.ipo_id, list);
  }

  return ipos.map((ipo: any) => {
    const ipoBids = bidsByIpo.get(ipo.id) || [];
    let rAll = 0, rProf = 0, bAll = 0, bProf = 0, sAll = 0, sProf = 0, totalProf = 0;

    for (const b of ipoBids) {
      const isAllotted = b.allotted === true;
      const profit = Number(b.profit) || 0;
      totalProf += profit;

      if (b.category === 'RETAIL') {
        if (isAllotted) rAll++;
        rProf += profit;
      } else if (b.category === 'BHNI') {
        if (isAllotted) bAll++;
        bProf += profit;
      } else if (b.category === 'SHNI') {
        if (isAllotted) sAll++;
        sProf += profit;
      }
    }

    return {
      id: ipo.id,
      name: ipo.name,
      ipo_type: ipo.ipo_type,
      ipo_date: ipo.ipo_date,
      closing_date: ipo.closing_date,
      listing_date: ipo.listing_date,
      fy: ipo.fy,
      created_at: ipo.created_at,
      updated_at: ipo.updated_at,
      retail_alloted: rAll,
      retail_profit: rProf,
      bhni_alloted: bAll,
      bhni_profit: bProf,
      shni_alloted: sAll,
      shni_profit: sProf,
      total_profit: totalProf,
    };
  });
}

/**
 * Fetch a single IPO by ID.
 */
export async function fetchIpoById(ipoId: string): Promise<IpoWithTotals | null> {
  if (IS_DEMO_MODE) {
    return DEMO_IPOS.find((i) => i.id === ipoId) || null;
  }
  try {
    const { data, error } = await supabase
      .from('ipos')
      .select('*')
      .eq('id', ipoId)
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      name: data.name || 'Untitled IPO',
      ipo_type: data.ipo_type || 'Mainboard',
      ipo_date: data.ipo_date || '',
      closing_date: data.closing_date || null,
      listing_date: data.listing_date || null,
      fy: data.fy || 'FY27',
      created_at: data.created_at || new Date().toISOString(),
      updated_at: data.updated_at || new Date().toISOString(),
      retail_alloted: 0,
      retail_profit: 0,
      bhni_alloted: 0,
      bhni_profit: 0,
      shni_alloted: 0,
      shni_profit: 0,
      total_profit: 0,
    };
  } catch (err) {
    console.error('Error fetching IPO by id:', err);
    return null;
  }
}

/**
 * Create a new IPO in 'bids' mode.
 */
export async function createBidIpo(data: {
  name: string;
  ipo_type: 'Mainboard' | 'SME';
  ipo_date: string;
  closing_date?: string | null;
  listing_date?: string | null;
  fy: string;
}): Promise<any> {
  if (IS_DEMO_MODE) {
    const created: IpoWithTotals & { entry_mode: 'bids' } = {
      id: `demo-bid-ipo-${Date.now()}`,
      name: data.name.trim(),
      ipo_type: data.ipo_type,
      ipo_date: data.ipo_date,
      closing_date: data.closing_date || null,
      listing_date: data.listing_date || null,
      fy: data.fy,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      retail_alloted: 0,
      retail_profit: 0,
      bhni_alloted: 0,
      bhni_profit: 0,
      shni_alloted: 0,
      shni_profit: 0,
      total_profit: 0,
      entry_mode: 'bids',
    };
    DEMO_IPOS.unshift(created);
    return created;
  }
  const payload: Record<string, any> = {
    name: data.name.trim(),
    ipo_type: data.ipo_type,
    ipo_date: data.ipo_date,
    fy: data.fy,
    entry_mode: 'bids',
  };
  if (data.closing_date) payload.closing_date = data.closing_date;
  if (data.listing_date) payload.listing_date = data.listing_date;

  let { data: created, error } = await supabase
    .from('ipos')
    .insert(payload)
    .select()
    .single();

  // If column doesn't exist yet in user's DB schema, retry without optional columns
  if (error && (error.message?.includes('closing_date') || error.message?.includes('entry_mode'))) {
    console.warn('Retrying insert without optional columns:', error.message);
    const fallbackPayload: Record<string, any> = {
      name: data.name.trim(),
      ipo_type: data.ipo_type,
      ipo_date: data.ipo_date,
      fy: data.fy,
    };
    if (data.listing_date) fallbackPayload.listing_date = data.listing_date;
    const retry = await supabase.from('ipos').insert(fallbackPayload).select().single();
    if (retry.error) throw retry.error;
    created = retry.data;
  } else if (error) {
    throw error;
  }

  if (!created) {
    throw new Error('IPO was created but no record was returned from the database.');
  }

  return created;
}

/**
 * Fetch all bids for a given IPO, ordered by account priority (with name tie-break).
 */
export async function fetchBids(ipoId: string): Promise<Bid[]> {
  if (IS_DEMO_MODE) {
    return DEMO_BIDS.filter((b) => b.ipo_id === ipoId);
  }
  // Query bids joined with account priority
  const { data, error } = await supabase
    .from('bids')
    .select('*, accounts(priority)')
    .eq('ipo_id', ipoId);

  let rawBids = data;

  if (error) {
    // Fallback if relation join isn't recognized
    const fallback = await supabase
      .from('bids')
      .select('*')
      .eq('ipo_id', ipoId)
      .order('account_name', { ascending: true });

    if (fallback.error) throw fallback.error;
    rawBids = fallback.data;
  }

  // Sort by priority ascending, tie-breaking by account_name
  const sorted = [...(rawBids || [])].sort((a: any, b: any) => {
    const priA = typeof a.accounts?.priority === 'number' ? a.accounts.priority : Infinity;
    const priB = typeof b.accounts?.priority === 'number' ? b.accounts.priority : Infinity;
    if (priA !== priB) return priA - priB;
    return (a.account_name || '').localeCompare(b.account_name || '');
  });

  return sorted.map((row: any) => ({
    id: row.id,
    ipo_id: row.ipo_id,
    account_id: row.account_id,
    account_name: row.account_name,
    category: row.category as BidCategory,
    applied_from_bank_id: row.applied_from_bank_id,
    applied_from_snapshot: row.applied_from_snapshot,
    allotted: row.allotted,
    profit: Number(row.profit) || 0,
  }));
}

/**
 * Add bids to an IPO for selected accounts (idempotent, skips duplicates).
 */
export async function addBidsToIpo(
  ipoId: string,
  accountIds: string[],
  defaultCategory: BidCategory = 'RETAIL',
): Promise<{ added: number; skipped: number }> {
  if (accountIds.length === 0) return { added: 0, skipped: 0 };

  if (IS_DEMO_MODE) {
    const existingSet = new Set(DEMO_BIDS.filter((b) => b.ipo_id === ipoId).map((b) => b.account_id));
    let added = 0;
    let skipped = 0;
    for (const accId of accountIds) {
      if (existingSet.has(accId)) {
        skipped++;
      } else {
        const acc = DEMO_ACCOUNTS.find((a) => a.id === accId);
        DEMO_BIDS.push({
          id: `bid-${Date.now()}-${added}`,
          ipo_id: ipoId,
          account_id: accId,
          account_name: acc?.name || 'Demo Account',
          category: defaultCategory,
          applied_from_bank_id: null,
          applied_from_snapshot: null,
          allotted: false,
          profit: 0,
        });
        added++;
      }
    }
    return { added, skipped };
  }

  // Fetch accounts to get names, ordered by priority (with fallback to alphabetical)
  let accountsData: any[] = [];
  const { data: accounts, error: aErr } = await supabase
    .from('accounts')
    .select('id, name, priority')
    .in('id', accountIds)
    .order('priority', { ascending: true });

  if (aErr) {
    const fallback = await supabase
      .from('accounts')
      .select('id, name')
      .in('id', accountIds)
      .order('name', { ascending: true });

    if (fallback.error) throw fallback.error;
    accountsData = fallback.data || [];
  } else {
    accountsData = accounts || [];
  }

  // Check existing bids for this IPO
  const { data: existingBids, error: eErr } = await supabase
    .from('bids')
    .select('account_id')
    .eq('ipo_id', ipoId);

  if (eErr) throw eErr;

  const existingSet = new Set((existingBids || []).map((b: any) => b.account_id));

  const toInsert: any[] = [];
  let skipped = 0;

  for (const acc of accountsData) {
    if (existingSet.has(acc.id)) {
      skipped++;
    } else {
      toInsert.push({
        ipo_id: ipoId,
        account_id: acc.id,
        account_name: acc.name,
        category: defaultCategory,
        allotted: false,
        profit: 0,
      });
    }
  }

  if (toInsert.length > 0) {
    const { error: insErr } = await supabase
      .from('bids')
      .insert(toInsert);

    if (insErr) throw insErr;
  }

  return { added: toInsert.length, skipped };
}

/**
 * Update a bid record.
 */
export async function updateBid(bidId: string, patch: Partial<Bid>): Promise<void> {
  if (IS_DEMO_MODE) {
    const idx = DEMO_BIDS.findIndex((b) => b.id === bidId);
    if (idx !== -1) DEMO_BIDS[idx] = { ...DEMO_BIDS[idx]!, ...patch };
    return;
  }
  const { error } = await supabase
    .from('bids')
    .update(patch)
    .eq('id', bidId);

  if (error) throw error;
}

/**
 * Delete bids permanently from an IPO.
 */
export async function deleteBids(bidIds: string[]): Promise<void> {
  if (bidIds.length === 0) return;
  if (IS_DEMO_MODE) {
    for (let i = DEMO_BIDS.length - 1; i >= 0; i--) {
      if (bidIds.includes(DEMO_BIDS[i]!.id)) DEMO_BIDS.splice(i, 1);
    }
    return;
  }

  const { error } = await supabase
    .from('bids')
    .delete()
    .in('id', bidIds);

  if (error) throw error;
}

/**
 * Permanently delete a bid-mode IPO and all of its associated bids.
 */
export async function deleteBidIpo(ipoId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const idx = DEMO_IPOS.findIndex((i) => i.id === ipoId);
    if (idx !== -1) DEMO_IPOS.splice(idx, 1);
    return;
  }
  // Delete bids first to guarantee clean deletion even without DB CASCADE
  await supabase.from('bids').delete().eq('ipo_id', ipoId);
  const { error } = await supabase.from('ipos').delete().eq('id', ipoId);
  if (error) throw error;
}


export interface BidWithOwner extends Bid {
  is_personal: boolean;
  person_name: string | null;
}

/**
 * Fetch bids for an IPO along with whether each account is Personal or 3rd Party.
 */
export async function fetchBidsWithOwner(ipoId: string): Promise<BidWithOwner[]> {
  if (IS_DEMO_MODE) {
    return DEMO_BIDS.filter((b) => b.ipo_id === ipoId).map((b) => {
      const acc = DEMO_ACCOUNTS.find((a) => a.id === b.account_id);
      const person = acc?.person_id ? DEMO_PERSONS.find((p) => p.id === acc.person_id) : null;
      const isPersonal = !!acc?.person_id && !(person?.is_third_party ?? false);
      return {
        ...b,
        is_personal: isPersonal,
        person_name: person?.name ?? (isPersonal ? null : '3rd Party'),
      };
    });
  }

  const [bidsRes, accRes, personsRes] = await Promise.all([
    supabase.from('bids').select('*').eq('ipo_id', ipoId).order('account_name', { ascending: true }),
    supabase.from('accounts').select('id, person_id, priority'),
    supabase.from('persons').select('id, name, is_third_party'),
  ]);

  if (bidsRes.error) throw bidsRes.error;

  const personMap = new Map<string, { name: string; is_third_party: boolean }>();
  for (const p of personsRes.data || []) {
    personMap.set(p.id, { name: p.name, is_third_party: !!p.is_third_party });
  }

  const accMap = new Map<string, { person_id: string | null; priority: number }>();
  for (const a of accRes.data || []) {
    accMap.set(a.id, {
      person_id: a.person_id ?? null,
      priority: typeof a.priority === 'number' ? a.priority : Infinity,
    });
  }

  const sorted = [...(bidsRes.data || [])].sort((a: any, b: any) => {
    const priA = accMap.get(a.account_id)?.priority ?? Infinity;
    const priB = accMap.get(b.account_id)?.priority ?? Infinity;
    if (priA !== priB) return priA - priB;
    return (a.account_name || '').localeCompare(b.account_name || '');
  });

  return sorted.map((row: any) => {
    const accInfo = accMap.get(row.account_id);
    const personInfo = accInfo?.person_id ? personMap.get(accInfo.person_id) : null;
    const isPersonal = !!accInfo?.person_id && !(personInfo?.is_third_party ?? false);
    return {
      id: row.id,
      ipo_id: row.ipo_id,
      account_id: row.account_id,
      account_name: row.account_name,
      category: row.category as BidCategory,
      applied_from_bank_id: row.applied_from_bank_id,
      applied_from_snapshot: row.applied_from_snapshot,
      allotted: row.allotted,
      profit: Number(row.profit) || 0,
      is_personal: isPersonal,
      person_name: personInfo?.name ?? (isPersonal ? null : '3rd Party'),
    };
  });
}

export interface AppliedFromOption {
  bankId: string;
  label: string;
  personName: string;
  bankName: string;
  snapshot: {
    person_name: string;
    bank_name: string;
    entry_type: 'upi' | 'qr_image';
    data: string;
    captured_at: string;
  };
}

/**
 * Fetch available UPI bank accounts from people and banks tables for Applied From selector.
 */
export async function fetchAppliedFromOptions(): Promise<AppliedFromOption[]> {
  if (IS_DEMO_MODE) {
    const opts: AppliedFromOption[] = [];
    for (const p of DEMO_UPI_PEOPLE) {
      for (const b of p.banks || []) {
        opts.push({
          bankId: b.id,
          label: `${p.name} – ${b.bank_name}`,
          personName: p.name,
          bankName: b.bank_name,
          snapshot: {
            person_name: p.name,
            bank_name: b.bank_name,
            entry_type: b.type,
            data: b.upi_id || '',
            captured_at: new Date().toISOString(),
          },
        });
      }
    }
    return opts;
  }
  try {
    const [peopleRes, personsRes, banksRes] = await Promise.all([
      supabase.from('people').select('*'),
      supabase.from('persons').select('*'),
      supabase.from('banks').select('*'),
    ]);

    const peopleMap = new Map<string, string>();
    for (const p of peopleRes.data || []) peopleMap.set(p.id, p.name);
    for (const p of personsRes.data || []) peopleMap.set(p.id, p.name);

    const banks = banksRes.data || [];
    return banks.map((b: any) => {
      const personName = peopleMap.get(b.person_id) || 'Unknown';
      return {
        bankId: b.id,
        label: `${personName} – ${b.bank_name}`,
        personName,
        bankName: b.bank_name,
        snapshot: {
          person_name: personName,
          bank_name: b.bank_name,
          entry_type: b.type,
          data: b.upi_id || '',
          captured_at: new Date().toISOString(),
        },
      };
    });
  } catch (err) {
    console.error('Error fetching applied from options:', err);
    return [];
  }
}