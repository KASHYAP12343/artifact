// -------------------------------------------------------
// All TypeScript types for the IPO Dashboard (Simplified)
// -------------------------------------------------------

/** Category type for allotments */
export type Category = 'RETAIL' | 'BHNI' | 'SHNI';

/** User role */
export type UserRole = 'editor' | 'viewer';

/** Person lookup record */
export interface Person {
  id: string;
  name: string;
  is_third_party: boolean;
  sort_order: number;
}

/** IPO record (Normalized) */
export interface Ipo {
  id: string;
  name: string;
  ipo_type: 'Mainboard' | 'SME';
  ipo_date: string;
  closing_date?: string | null;
  listing_date: string | null;
  fy: string;
  created_at: string;
  updated_at: string;
}

/** Allotment record */
export interface Allotment {
  id: string;
  ipo_id: string;
  person_id: string;
  category: Category;
  allotted: number;
  profit: number;
  created_at: string;
  updated_at: string;
}

/** Allotment with joined person name (for forms) */
export interface AllotmentWithPerson extends Omit<Allotment, 'created_at' | 'updated_at'> {
  person: string;
}

/** IPO with aggregated stats for the table display */
export interface IpoWithTotals extends Ipo {
  retail_alloted: number;
  retail_profit: number;
  bhni_alloted: number;
  bhni_profit: number;
  shni_alloted: number;
  shni_profit: number;
  total_profit: number;
}

/** User role record from user_roles table */
export interface UserRoleRecord {
  id: string;
  role: UserRole;
  name: string;
}

/** Audit log entry */
export interface AuditLogEntry {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string;
  changed_at: string;
}


/** Dashboard metric card data */
export interface DashboardMetrics {
  total_profit: number;
  total_ipos: number;
  overall_win_rate: number;
  best_month: string;
}

/** Monthly chart data point */
export interface MonthlyDataPoint {
  month: string;
  monthDate: string;
  profit: number;
}

/** IPO-Wise cumulative chart data point (Strategy A: same-day merge) */
export interface IpoWiseDataPoint {
  xLabel: string;          // X-axis tick label: "Aug 24" (Month Year) — all IPOs in same month share this
  ipoDate: string;         // Exact date for tooltip: "12 Aug 2024"
  ipoProfit: number;       // Sum of same-day profits (or single IPO profit)
  cumulative: number;      // Running total after this point
  ipo_type: 'Mainboard' | 'SME' | 'Mixed'; // Mixed if same-day group has both types
  ipos: {
    name: string;
    profit: number;
    ipo_type: 'Mainboard' | 'SME';
  }[];
  count: number;           // 1 = single IPO dot, 2+ = merged same-day dot
}

/** Category breakdown data point */
export interface CategoryDataPoint {
  month: string;
  retail: number;
  bhni: number;
  shni: number;
  sme?: number;
}

/** Heatmap cell */
export interface HeatmapCell {
  month: string;
  fy: string;
  profit: number;
}

/** Filter state for the IPO table */
export interface IPOFilters {
  yearType?: 'FY' | 'CY';
  fy: string;
  month: string;
  category: string;
  profitFilter: 'all' | 'profit' | 'loss';
  ipoType: 'all' | 'Mainboard' | 'SME';
  accountGroup: 'all' | 'first5' | 'thirdParty';
  search: string;
}

/** Toast notification */
export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

/** Sort direction */
export type SortDirection = 'asc' | 'desc' | false;

/** UPI Manager - Person */
export interface UpiPerson {
  id: string;
  name: string;
  color: string;
  created_at: string;
  updated_at: string;
  banks?: Bank[];
}

/** UPI Manager - Bank Account / QR Code */
export interface TpinRecord {
  id: string;
  person_name: string;
  tpin_code: string;
  broker_pin?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
}

export interface Bank {
  id: string;
  person_id: string;
  type: 'upi' | 'qr_image';
  bank_name: string;
  upi_id: string | null;
  qr_image_path: string | null;
  qr_image_url: string | null;
  created_at: string;
  updated_at: string;
}


// -------------------------------------------------------
// Accounts / Groups / Bids Module
// -------------------------------------------------------

export interface Account {
  id: string;
  name: string;
  name_key: string;
  person_id: string | null;
  priority: number;
  phone?: string | null;
  broker_pin?: string | null;
  is_active: boolean;
  archived_at: string | null;
  created_at: string;
}

export interface AccountWithStats extends Account {
  total_bids: number;
  allotted_bids: number;
  total_profit: number;
}

export interface AccountGroup {
  id: string;
  name: string;
  created_at: string;
  member_count?: number;
}

export interface GroupMember {
  group_id: string;
  account_id: string;
}

export type BidCategory = 'RETAIL' | 'SHNI' | 'BHNI';

export interface AppliedFromSnapshot {
  person_name: string;
  bank_name: string;
  entry_type: 'upi' | 'qr_image';
  data: string;
  captured_at: string;
}

export interface Bid {
  id: string;
  ipo_id: string;
  account_id: string;
  account_name: string;
  category: BidCategory;
  applied_from_bank_id: string | null;
  applied_from_snapshot: AppliedFromSnapshot | null;
  allotted: boolean | null;
  profit: number;
}
