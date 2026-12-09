import { ExpiryState, ExpiringTier, VALIDATION_LIMITS } from '../types';

const MS_PER_DAY = 86_400_000;

/**
 * Returns today's calendar date in the user's local timezone as YYYY-MM-DD.
 */
export function getTodayDateString(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local-midnight Date and verifies it is a real calendar date
 * (e.g., rejects 2026-02-31 or 2026-13-01).
 */
export function parseLocalDate(dateStr: string): Date | null {
  if (!VALIDATION_LIMITS.DATE_PATTERN.test(dateStr)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (year < 1970 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const parsed = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isValidCalendarDate(dateStr: string): boolean {
  return parseLocalDate(dateStr) !== null;
}

/**
 * Adds (or subtracts) calendar days from a local date string and returns YYYY-MM-DD.
 */
export function addDaysToDateString(baseDateStr: string, offsetDays: number): string {
  const parsed = parseLocalDate(baseDateStr) ?? new Date();
  const shifted = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + offsetDays);
  return getTodayDateString(shifted);
}

/**
 * Computes exact whole-day difference between an item's local expiry date and today's local date.
 * Negative = expired in the past, 0 = expires today, positive = days remaining.
 */
export function getDaysRemaining(expiryDateStr: string, referenceDate: Date = new Date()): number {
  const target = parseLocalDate(expiryDateStr);
  if (!target) return 0;

  const todayLocal = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0,
  );

  // Use UTC midnight on the extracted local Y/M/D components so DST transitions never cause +/-1 hour drift.
  const targetUtc = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const todayUtc = Date.UTC(todayLocal.getFullYear(), todayLocal.getMonth(), todayLocal.getDate());
  return Math.round((targetUtc - todayUtc) / MS_PER_DAY);
}

/**
 * Expiry status classification:
 * - expired: Expiry date has passed (< 0)
 * - today: Expires today (=== 0)
 * - soon: Expires within seven days (1..7)
 * - fresh: More than seven days remaining (> 7)
 */
export function getExpiryStatus(expiryDateStr: string, referenceDate?: Date): ExpiryState {
  const days = getDaysRemaining(expiryDateStr, referenceDate);
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  if (days <= 7) return 'soon';
  return 'fresh';
}

/**
 * Bucket for the dedicated Expiring Soon page:
 * - today: 0 days
 * - within3: 1..3 days
 * - within7: 4..7 days
 * - within30: 8..30 days
 */
export function getExpiringTier(expiryDateStr: string, referenceDate?: Date): ExpiringTier | null {
  const days = getDaysRemaining(expiryDateStr, referenceDate);
  if (days < 0 || days > 30) return null;
  if (days === 0) return 'today';
  if (days <= 3) return 'within3';
  if (days <= 7) return 'within7';
  return 'within30';
}

export function formatDisplayDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatLongToday(referenceDate: Date = new Date()): string {
  return referenceDate.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDaysRemainingLabel(expiryDateStr: string, referenceDate?: Date): string {
  const days = getDaysRemaining(expiryDateStr, referenceDate);
  if (days < -1) return `Expired ${Math.abs(days)} days ago`;
  if (days === -1) return 'Expired yesterday';
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function getStatusLabel(status: ExpiryState): string {
  switch (status) {
    case 'expired':
      return 'Expired';
    case 'today':
      return 'Expiring Today';
    case 'soon':
      return 'Expiring Soon';
    case 'fresh':
      return 'Fresh';
  }
}

export function getTimeGreeting(referenceDate: Date = new Date()): string {
  const hour = referenceDate.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}
