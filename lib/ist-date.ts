// Timezone utilities for Asia/Kolkata (India Standard Time)

export const TIMEZONE_IST = 'Asia/Kolkata';

/**
 * Returns today's date string in Asia/Kolkata timezone: YYYY-MM-DD
 */
export function getTodayIST(referenceDate?: Date): string {
  const d = referenceDate || new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE_IST,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(d); // en-CA gives YYYY-MM-DD
}

/**
 * Returns current time string in Asia/Kolkata timezone: HH:mm
 */
export function getCurrentTimeIST(referenceDate?: Date): string {
  const d = referenceDate || new Date();
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE_IST,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(d);
}

/**
 * Returns formatted long date for Asia/Kolkata: "Monday, 23 November 2026"
 */
export function formatTodayHeaderIST(referenceDate?: Date): string {
  const d = referenceDate || new Date();
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: TIMEZONE_IST,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return formatter.format(d);
}

/**
 * Formats a YYYY-MM-DD string into friendly date: "23 Nov 2026"
 */
export function formatFriendlyDate(dateStr: string): string {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Converts IST date string "YYYY-MM-DD" and time string "HH:mm" into a UTC Date object
 * IST is fixed at UTC+05:30.
 */
export function istToUtcDate(dateStr: string, timeStr = '12:00'): Date {
  // IST offset is +05:30
  const [hours, minutes] = (timeStr || '12:00').split(':').map((s) => s.padStart(2, '0'));
  const isoString = `${dateStr}T${hours}:${minutes}:00+05:30`;
  return new Date(isoString);
}

/**
 * Converts a UTC Date object into IST date string ("YYYY-MM-DD") and time string ("HH:mm")
 */
export function utcToIstStrings(utcDate: Date): { dateStr: string; timeStr: string } {
  const dateStr = getTodayIST(utcDate);
  const timeStr = getCurrentTimeIST(utcDate);
  return { dateStr, timeStr };
}

/**
 * Check if a date string is before today in IST (Overdue)
 */
export function isOverdueIST(dateStr: string, todayStr?: string): boolean {
  const today = todayStr || getTodayIST();
  return dateStr < today;
}

/**
 * Check if a date string is today in IST
 */
export function isTodayIST(dateStr: string, todayStr?: string): boolean {
  const today = todayStr || getTodayIST();
  return dateStr === today;
}
