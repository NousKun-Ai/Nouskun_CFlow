import { getTodayIST } from './ist-date';

export interface CalendarDay {
  dateStr: string; // "YYYY-MM-DD"
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  isFutureMonth: boolean; // is in a month strictly after the current real-world month
}

export interface MonthData {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  monthName: string;
  days: CalendarDay[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Checks if a date string is in the current month or a future month relative to real-world today in IST
 */
export function isDateInFutureMonth(dateStr: string): boolean {
  const today = getTodayIST();
  const [todayYear, todayMonth] = today.split('-').map(Number);
  const [targetYear, targetMonth] = dateStr.split('-').map(Number);

  if (targetYear > todayYear) return true;
  if (targetYear === todayYear && targetMonth > todayMonth) return true;
  return false;
}

/**
 * Generates month grid days (Monday through Sunday)
 */
export function getMonthDays(year: number, month: number): MonthData {
  const today = getTodayIST();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  // Day of week for first day (0 = Sun, 1 = Mon... convert to Monday = 0)
  const firstDayOfWeek = (firstDay.getDay() + 6) % 7;
  const daysInMonth = lastDay.getDate();

  // Days from previous month to fill the first row
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  const days: CalendarDay[] = [];

  // Previous month padding
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const prevMonthDate = new Date(year, month - 1, dayNum);
    const dateStr = formatDateString(prevMonthDate);
    days.push({
      dateStr,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isToday: dateStr === today,
      isPast: dateStr < today,
      isFutureMonth: isDateInFutureMonth(dateStr),
    });
  }

  // Current month days
  for (let i = 1; i <= daysInMonth; i++) {
    const currentDate = new Date(year, month, i);
    const dateStr = formatDateString(currentDate);
    days.push({
      dateStr,
      dayNumber: i,
      isCurrentMonth: true,
      isToday: dateStr === today,
      isPast: dateStr < today,
      isFutureMonth: isDateInFutureMonth(dateStr),
    });
  }

  // Next month padding to fill out complete 7-day rows
  const remainingDays = (7 - (days.length % 7)) % 7;
  for (let i = 1; i <= remainingDays; i++) {
    const nextMonthDate = new Date(year, month + 1, i);
    const dateStr = formatDateString(nextMonthDate);
    days.push({
      dateStr,
      dayNumber: i,
      isCurrentMonth: false,
      isToday: dateStr === today,
      isPast: dateStr < today,
      isFutureMonth: isDateInFutureMonth(dateStr),
    });
  }

  return {
    year,
    month,
    monthName: MONTH_NAMES[month],
    days,
  };
}

function formatDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
