import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge Tailwind classes with clsx
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Format a number in Indian currency format: ₹1,23,456
 * Negative values rendered as (₹45,000)
 */
export function formatINR(amount: number): string {
  if (typeof amount !== 'number' || isNaN(amount)) return '₹0';
  const absAmount = Math.abs(amount);
  const formatted = absAmount.toLocaleString('en-IN', {
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  });
  if (amount < 0) {
    return `(₹${formatted})`;
  }
  return `₹${formatted}`;
}

/**
 * Format a number in short Indian currency style: e.g. ₹50K, ₹1.5L
 */
export function formatINRShort(amount: number): string {
  if (typeof amount !== 'number' || isNaN(amount)) return '₹0';
  const isNegative = amount < 0;
  const absVal = Math.abs(amount);

  let formatted = '';
  if (absVal >= 10000000) {
    formatted = `${(absVal / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  } else if (absVal >= 100000) {
    formatted = `${(absVal / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  } else if (absVal >= 1000) {
    formatted = `${(absVal / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  } else {
    formatted = absVal.toString();
  }

  return isNegative ? `-₹${formatted}` : `₹${formatted}`;
}

/**
 * Calculate the Financial Year string from a date.
 * Indian FY runs Apr (current year) to Mar (next year).
 * e.g. Jan 2026 → FY26, Apr 2026 → FY27, Mar 2027 → FY27
 */
export function calculateFY(date: Date): string {
  if (!date || isNaN(date.getTime())) return 'FY27';
  const month = date.getMonth(); // 0-indexed: 0=Jan, 3=Apr
  const year = date.getFullYear();
  // Apr (3) onwards → next FY
  const fyEndYear = month >= 3 ? year + 1 : year;
  return `FY${String(fyEndYear).slice(-2)}`;
}

/**
 * Calculate the Calendar Year string from a date.
 * e.g. Jan 2026 → CY26
 */
export function calculateCY(date: Date): string {
  if (!date || isNaN(date.getTime())) return 'CY26';
  return `CY${String(date.getFullYear()).slice(-2)}`;
}

/**
 * Get the month name (short) from a Date.
 */
export function getMonthShort(date: Date): string {
  if (!date || isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { month: 'short' });
}

/**
 * Calculate win rate as a percentage.
 */
export function calcWinRate(profitableCount: number, totalCount: number): number {
  if (totalCount === 0) return 0;
  return Math.round((profitableCount / totalCount) * 100);
}

/**
 * Format a date to Indian locale display safely (handles null, undefined, invalid dates).
 */
export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '—';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

/**
 * Generate unique FY values from a list (sorted).
 */
export function getUniqueFYs(fys: (string | null | undefined)[]): string[] {
  const valid = fys.filter((f): f is string => typeof f === 'string' && !!f);
  return Array.from(new Set(valid)).sort().reverse();
}

/**
 * Generate unique CY values from a list (sorted).
 */
export function getUniqueCYs(cys: (string | null | undefined)[]): string[] {
  const valid = cys.filter((c): c is string => typeof c === 'string' && !!c);
  return Array.from(new Set(valid)).sort().reverse();
}

/**
 * Calculate the default IPO closing date (3 business days total: Day 1 = opening date, Day 3 = closing date).
 * Skips weekends (Saturday and Sunday).
 */
export function calculateDefaultClosingDate(openingDateStr: string): string {
  if (!openingDateStr) return '';
  const parts = openingDateStr.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0]!) || isNaN(parts[1]!) || isNaN(parts[2]!)) return '';
  const current = new Date(parts[0]!, parts[1]! - 1, parts[2]!);

  // Day 1 is the opening date itself. We add 2 more working days to reach Day 3.
  let workingDaysAdded = 0;
  while (workingDaysAdded < 2) {
    current.setDate(current.getDate() + 1);
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      workingDaysAdded++;
    }
  }

  const yyyy = current.getFullYear();
  const mm = String(current.getMonth() + 1).padStart(2, '0');
  const dd = String(current.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Calculate default listing date (T+3: skip 2 working days after closing date, listing on the 3rd working day, excluding weekends).
 */
export function calculateDefaultListingDate(closingDateStr: string): string {
  if (!closingDateStr) return '';
  const parts = closingDateStr.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0]!) || isNaN(parts[1]!) || isNaN(parts[2]!)) return '';
  const current = new Date(parts[0]!, parts[1]! - 1, parts[2]!);

  let workingDaysAdded = 0;
  while (workingDaysAdded < 3) {
    current.setDate(current.getDate() + 1);
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      workingDaysAdded++;
    }
  }

  const yyyy = current.getFullYear();
  const mm = String(current.getMonth() + 1).padStart(2, '0');
  const dd = String(current.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
