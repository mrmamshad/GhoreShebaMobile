/**
 * Helpers for admin-defined shift schedules (one service request split into
 * time slots across several providers).
 *
 * The API sends local (Asia/Dhaka) wall-clock strings such as
 * `"2026-12-19 08:00:00"` with no timezone. `new Date("YYYY-MM-DD HH:mm:ss")`
 * is unreliable on Hermes, so we split the string and build the Date from its
 * numeric parts (device-local time, which matches the wall clock the admin set).
 */

export interface ShiftTimes {
  shift_start: string;
  shift_end: string;
}

export type ShiftStatus = 'upcoming' | 'active' | 'done';

const PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;

export function parseShiftTime(value?: string | null): Date | null {
  if (!value) return null;
  const m = PATTERN.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h = '0', mi = '0', s = '0'] = m;
  const date = new Date(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getShiftStatus(
  shift: ShiftTimes,
  now: Date = new Date(),
): ShiftStatus {
  const start = parseShiftTime(shift.shift_start);
  const end = parseShiftTime(shift.shift_end);
  // Never claim "on duty now" for a shift whose times can't be read.
  if (!start || !end) return 'upcoming';
  const t = now.getTime();
  if (t >= end.getTime()) return 'done';
  if (t < start.getTime()) return 'upcoming';
  return 'active';
}

/** Duration in hours (may be fractional); 0 when unparsable / non-positive. */
export function getShiftHours(shift: ShiftTimes): number {
  const start = parseShiftTime(shift.shift_start);
  const end = parseShiftTime(shift.shift_end);
  if (!start || !end) return 0;
  const ms = end.getTime() - start.getTime();
  return ms > 0 ? ms / 3_600_000 : 0;
}

export function getTotalShiftHours(shifts: ShiftTimes[]): number {
  return shifts.reduce((sum, s) => sum + getShiftHours(s), 0);
}

const EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const BN_MONTHS = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const digits = (s: string, isBn: boolean) =>
  isBn ? s.replace(/\d/g, d => BN_DIGITS[Number(d)] ?? d) : s;

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export function formatShiftDate(d: Date, isBn = false): string {
  const month = (isBn ? BN_MONTHS : EN_MONTHS)[d.getMonth()];
  return `${digits(String(d.getDate()), isBn)} ${month}`;
}

export function formatShiftClock(d: Date, isBn = false): string {
  const h24 = d.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mm = String(d.getMinutes()).padStart(2, '0');
  const suffix = isBn
    ? h24 < 12
      ? 'পূর্বাহ্ণ'
      : 'অপরাহ্ণ'
    : h24 < 12
    ? 'AM'
    : 'PM';
  return `${digits(`${h12}:${mm}`, isBn)} ${suffix}`;
}

/**
 * "19 Dec, 8:00 AM – 4:00 PM"; when the shift ends on another day the end
 * date is shown too: "19 Dec, 4:00 PM – 20 Dec, 12:00 AM".
 */
export function formatShiftRange(shift: ShiftTimes, isBn = false): string {
  const start = parseShiftTime(shift.shift_start);
  const end = parseShiftTime(shift.shift_end);
  if (!start || !end) return '—';
  const left = `${formatShiftDate(start, isBn)}, ${formatShiftClock(
    start,
    isBn,
  )}`;
  const right = sameDay(start, end)
    ? formatShiftClock(end, isBn)
    : `${formatShiftDate(end, isBn)}, ${formatShiftClock(end, isBn)}`;
  return `${left} – ${right}`;
}

/** "8 h", "1.5 h" / "৮ ঘণ্টা". */
export function formatShiftHours(hours: number, isBn = false): string {
  const rounded = Math.round(hours * 10) / 10;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1);
  return `${digits(text, isBn)} ${isBn ? 'ঘণ্টা' : 'h'}`;
}
