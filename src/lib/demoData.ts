import type {
  AccountGroup,
  AccountWithStats,
  AllotmentWithPerson,
  Bid,
  BidCategory,
  IpoWithTotals,
  Person,
  TpinRecord,
  UpiPerson,
} from '../types';
import {
  calculateDefaultClosingDate,
  calculateDefaultListingDate,
  calculateFY,
} from './utils';

export const IS_DEMO_MODE =
  !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY;

// Deterministic PRNG (Mulberry32) so generated demo data is reproducible & 100% artificial
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COMPANY_PREFIXES = [
  'Apex', 'Nova', 'GreenGrid', 'Solaris', 'Veridian',
  'Kestrel', 'Horizon', 'Aether', 'Crestline', 'Indus',
  'Metro', 'Zenith', 'Pioneer', 'Summit', 'Beacon',
  'Orion', 'Deccan', 'Atlas', 'Vanguard', 'Meridian',
  'Cobalt', 'Helios', 'Stratos', 'Vortex', 'Pinnacle',
  'Trident', 'Radiant', 'Vertex', 'Nimbus', 'Catalyst',
  'Solstice', 'monarch', 'Equinox', 'Silverline', 'Canyon',
  'Titan', 'Harbor', 'Keystone', 'Paragon', 'Nexus',
].map((p) => p.charAt(0).toUpperCase() + p.slice(1));

const COMPANY_SECTORS = [
  'Precision Tech', 'Bio Polymers', 'Infra', 'Mobility', 'MedTech',
  'Microcircuits', 'Logistics', 'Cloud Systems', 'Foods', 'Water Solutions',
  'Rail Cables', 'Robotics', 'FinServe', 'Renewables', 'Pharma Labs',
  'Packaging', 'Semiconductors', 'Agro Chem', 'Auto Gears', 'Power Grid',
];

const DEMO_PERSON_NAMES = [
  'Aarav Mehta',
  'Diya Sharma',
  'Rohan Patel',
  'Meera Nair',
  'Kabir Joshi',
  'Ananya Verma',
  'Vikram Desai',
  'Sneha Kulkarni',
  'Arjun Kapoor',
  'Neha Gupta',
];

export const DEMO_PERSONS: Person[] = DEMO_PERSON_NAMES.map((name, idx) => ({
  id: `p${idx + 1}`,
  name,
  is_third_party: idx >= 5, // First 5 personal, next 5 partner/3rd-party
  sort_order: idx + 1,
}));

export interface GeneratedDemoDataset {
  ipos: (IpoWithTotals & { entry_mode?: 'legacy' | 'bids' })[];
  accounts: AccountWithStats[];
  groups: (AccountGroup & { member_ids: string[] })[];
  bids: Bid[];
  upiPeople: UpiPerson[];
  tpins: TpinRecord[];
}

/**
 * Artificially generate 40 diversified IPOs across the last 2 years
 * with 10 accounts/persons, all categories (Retail, SHNI, BHNI, SME), and profit/loss mix.
 */
export function generateArtificialDemoDataset(
  count: number = 40,
  seed: number = 20261220,
): GeneratedDemoDataset {
  const rand = createRng(seed);
  const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)]!;

  const baseAccounts: Omit<AccountWithStats, 'total_bids' | 'allotted_bids' | 'total_profit'>[] =
    DEMO_PERSON_NAMES.map((personName, idx) => {
      const upperName = personName.toUpperCase();
      const phonePrefix = pick(['98', '97', '96', '94', '93', '88', '87', '79']);
      const phone = `${phonePrefix}${String(randInt(10000000, 99999999))}`;
      const brokerPin = String(randInt(1000, 9999));
      return {
        id: `acc-${idx + 1}`,
        name: upperName,
        name_key: upperName,
        person_id: idx < 5 ? `p${idx + 1}` : null, // 5 Personal + 5 3rd-Party/Partner
        priority: idx + 1,
        phone,
        broker_pin: brokerPin,
        is_active: true,
        archived_at: null,
        created_at: '2025-01-01T00:00:00Z',
      };
    });

  const ipos: (IpoWithTotals & { entry_mode?: 'legacy' | 'bids' })[] = [];
  const bids: Bid[] = [];
  const accStats = new Map<string, { total_bids: number; allotted_bids: number; total_profit: number }>();
  for (const a of baseAccounts) {
    accStats.set(a.id, { total_bids: 0, allotted_bids: 0, total_profit: 0 });
  }

  // Spread 40 IPOs evenly across the last 2 years (Jan 2025 – Dec 2026)
  const endAnchor = new Date('2026-12-10T00:00:00Z').getTime();
  const spanDays = 700;

  for (let i = 0; i < count; i++) {
    const daysBack = Math.round((i / Math.max(1, count - 1)) * spanDays) + randInt(0, 5);
    const openDateObj = new Date(endAnchor - daysBack * 86400000);
    if (openDateObj.getDay() === 0) openDateObj.setDate(openDateObj.getDate() + 1);
    if (openDateObj.getDay() === 6) openDateObj.setDate(openDateObj.getDate() + 2);

    const openDate = openDateObj.toISOString().slice(0, 10);
    const closingDate = calculateDefaultClosingDate(openDate);
    const listingDate = calculateDefaultListingDate(closingDate);
    const fy = calculateFY(new Date(listingDate));

    const isSME = i % 4 === 2; // 25% SME, 75% Mainboard
    const ipoType: 'Mainboard' | 'SME' = isSME ? 'SME' : 'Mainboard';
    const prefix = COMPANY_PREFIXES[i % COMPANY_PREFIXES.length];
    const sector = COMPANY_SECTORS[(i * 3) % COMPANY_SECTORS.length];
    const name = `${prefix} ${sector} ${isSME ? 'SME' : 'Ltd'}`;
    const ipoId = `demo-ipo-${String(i + 1).padStart(2, '0')}`;
    const isLoss = i % 6 === 4; // ~17% loss-making IPOs

    let retailAll = 0;
    let retailProf = 0;
    let shniAll = 0;
    let shniProf = 0;
    let bhniAll = 0;
    let bhniProf = 0;

    if (isSME) {
      retailAll = randInt(1, 2);
      const unitProfit = isLoss ? -randInt(9000, 22000) : randInt(28000, 72000);
      retailProf = Math.round((retailAll * unitProfit) / 100) * 100;
    } else {
      retailAll = randInt(1, 5);
      const rUnit = isLoss ? -randInt(1800, 4500) : randInt(3200, 10500);
      retailProf = Math.round((retailAll * rUnit) / 100) * 100;

      if (i % 3 === 0 || (!isLoss && rand() > 0.5)) {
        shniAll = randInt(1, 2);
        const sUnit = isLoss ? -randInt(6000, 12000) : randInt(13000, 28000);
        shniProf = Math.round((shniAll * sUnit) / 100) * 100;
      }
      if (i % 5 === 1 || (!isLoss && rand() > 0.65)) {
        bhniAll = randInt(1, 2);
        const bUnit = isLoss ? -randInt(12000, 24000) : randInt(22000, 46000);
        bhniProf = Math.round((bhniAll * bUnit) / 100) * 100;
      }
    }

    // First 8 IPOs are bid-mode with per-account bids across the 10 accounts
    const isBidMode = i < 8;
    if (isBidMode) {
      const catPool: BidCategory[] = isSME
        ? ['RETAIL']
        : i % 3 === 0
          ? ['SHNI', 'RETAIL']
          : i % 3 === 1
            ? ['BHNI', 'RETAIL']
            : ['RETAIL', 'SHNI', 'BHNI'];

      let bRAll = 0, bRProf = 0, bSAll = 0, bSProf = 0, bBAll = 0, bBProf = 0;

      baseAccounts.forEach((acc, accIdx) => {
        const cat = catPool[accIdx % catPool.length]!;
        const allotted = (accIdx + i) % 3 === 0;
        let profit = 0;
        if (allotted) {
          const range =
            cat === 'BHNI'
              ? [22000, 45000]
              : cat === 'SHNI'
                ? [13000, 27000]
                : isSME
                  ? [28000, 68000]
                  : [3500, 11500];
          const magnitude = Math.round(randInt(range[0]!, range[1]!) / 100) * 100;
          profit = isLoss ? -Math.round(magnitude * 0.45 / 100) * 100 : magnitude;
        }

        bids.push({
          id: `bid-${i + 1}-${accIdx + 1}`,
          ipo_id: ipoId,
          account_id: acc.id,
          account_name: acc.name,
          category: cat,
          applied_from_bank_id: null,
          applied_from_snapshot: {
            person_name: DEMO_PERSON_NAMES[accIdx]!,
            bank_name: pick(['HDFC', 'ICICI', 'Axis', 'SBI', 'Kotak']),
            entry_type: 'upi',
            data: `user${accIdx + 1}@okdemo`,
            captured_at: `${openDate}T10:00:00Z`,
          },
          allotted,
          profit,
        });

        const st = accStats.get(acc.id)!;
        st.total_bids += 1;
        if (allotted) st.allotted_bids += 1;
        st.total_profit += profit;

        if (cat === 'RETAIL') {
          if (allotted) bRAll += 1;
          bRProf += profit;
        } else if (cat === 'SHNI') {
          if (allotted) bSAll += 1;
          bSProf += profit;
        } else {
          if (allotted) bBAll += 1;
          bBProf += profit;
        }
      });

      retailAll = bRAll;
      retailProf = bRProf;
      shniAll = bSAll;
      shniProf = bSProf;
      bhniAll = bBAll;
      bhniProf = bBProf;
    }

    ipos.push({
      id: ipoId,
      name,
      ipo_type: ipoType,
      ipo_date: openDate,
      closing_date: closingDate,
      listing_date: listingDate,
      fy,
      created_at: `${openDate}T09:00:00Z`,
      updated_at: `${listingDate}T09:00:00Z`,
      retail_alloted: retailAll,
      retail_profit: retailProf,
      bhni_alloted: bhniAll,
      bhni_profit: bhniProf,
      shni_alloted: shniAll,
      shni_profit: shniProf,
      total_profit: retailProf + shniProf + bhniProf,
      entry_mode: isBidMode ? 'bids' : 'legacy',
    });
  }

  const accounts: AccountWithStats[] = baseAccounts.map((acc) => {
    const st = accStats.get(acc.id)!;
    return {
      ...acc,
      total_bids: st.total_bids,
      allotted_bids: st.allotted_bids,
      total_profit: st.total_profit,
    };
  });

  const groups: (AccountGroup & { member_ids: string[] })[] = [
    {
      id: 'grp-1',
      name: 'Personal 5',
      created_at: '2025-01-01T00:00:00Z',
      member_count: 5,
      member_ids: ['acc-1', 'acc-2', 'acc-3', 'acc-4', 'acc-5'],
    },
    {
      id: 'grp-2',
      name: 'Partner 5',
      created_at: '2025-01-02T00:00:00Z',
      member_count: 5,
      member_ids: ['acc-6', 'acc-7', 'acc-8', 'acc-9', 'acc-10'],
    },
    {
      id: 'grp-3',
      name: 'All 10 Accounts',
      created_at: '2025-01-03T00:00:00Z',
      member_count: 10,
      member_ids: baseAccounts.map((a) => a.id),
    },
  ];

  const upiColors = ['emerald', 'blue', 'amber', 'violet'] as const;
  const bankCatalog = [
    { name: 'HDFC Bank', handle: 'okhdfcbank' },
    { name: 'ICICI Bank', handle: 'okicici' },
    { name: 'Axis Bank', handle: 'okaxis' },
    { name: 'SBI', handle: 'oksbi' },
    { name: 'Kotak Bank', handle: 'okkotak' },
    { name: 'IndusInd Bank', handle: 'okindus' },
  ];

  // Generate 4 persons in UPI ID section, each with 2-3 random banks & UPI IDs
  const upiPeople: UpiPerson[] = DEMO_PERSON_NAMES.slice(0, 4).map((personName, idx) => {
    const slug = personName.toLowerCase().split(' ')[0]!;
    const bankCount = randInt(2, 3);
    const shuffledBanks = [...bankCatalog].sort(() => rand() - 0.5).slice(0, bankCount);
    const banks = shuffledBanks.map((bank, bIdx) => ({
      id: `bank-${idx + 1}-${bIdx + 1}`,
      person_id: `upi-p${idx + 1}`,
      type: 'upi' as const,
      bank_name: bank.name,
      upi_id: `${slug}${randInt(11, 99)}@${bank.handle}`,
      qr_image_path: null,
      qr_image_url: null,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
    }));

    return {
      id: `upi-p${idx + 1}`,
      name: personName,
      color: upiColors[idx % upiColors.length]!,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
      banks,
    };
  });

  // Random 6-digit TPIN + 4-digit Broker PIN + 10-digit Phone for each of the 10 accounts
  const tpins: TpinRecord[] = baseAccounts.map((acc, idx) => ({
    id: `tpin-${idx + 1}`,
    person_name: acc.name,
    tpin_code: String(randInt(100000, 999999)),
    broker_pin: acc.broker_pin || String(randInt(1000, 9999)),
    phone: acc.phone || '',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  }));

  return { ipos, accounts, groups, bids, upiPeople, tpins };
}

const initialDemo = generateArtificialDemoDataset(40);

export const DEMO_IPOS = initialDemo.ipos;
export const DEMO_ACCOUNTS = initialDemo.accounts;
export const DEMO_GROUPS = initialDemo.groups;
export const DEMO_BIDS = initialDemo.bids;
export const DEMO_UPI_PEOPLE = initialDemo.upiPeople;
export const DEMO_TPINS = initialDemo.tpins;

export function buildDemoAllotmentsForIpo(ipoId: string): AllotmentWithPerson[] {
  const ipo = DEMO_IPOS.find((i) => i.id === ipoId);
  if (!ipo) return [];
  const rows: AllotmentWithPerson[] = [];
  if (ipo.retail_alloted > 0 || ipo.retail_profit !== 0) {
    rows.push({
      id: `${ipoId}-r`,
      ipo_id: ipoId,
      person_id: 'p1',
      person: DEMO_PERSON_NAMES[0]!,
      category: 'RETAIL',
      allotted: ipo.retail_alloted,
      profit: ipo.retail_profit,
    });
  }
  if (ipo.shni_alloted > 0 || ipo.shni_profit !== 0) {
    rows.push({
      id: `${ipoId}-s`,
      ipo_id: ipoId,
      person_id: 'p2',
      person: DEMO_PERSON_NAMES[1]!,
      category: 'SHNI',
      allotted: ipo.shni_alloted,
      profit: ipo.shni_profit,
    });
  }
  if (ipo.bhni_alloted > 0 || ipo.bhni_profit !== 0) {
    rows.push({
      id: `${ipoId}-b`,
      ipo_id: ipoId,
      person_id: 'p3',
      person: DEMO_PERSON_NAMES[2]!,
      category: 'BHNI',
      allotted: ipo.bhni_alloted,
      profit: ipo.bhni_profit,
    });
  }
  return rows;
}
