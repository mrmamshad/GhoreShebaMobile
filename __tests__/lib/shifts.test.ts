import {
  formatShiftHours,
  formatShiftRange,
  getShiftHours,
  getShiftStatus,
  getTotalShiftHours,
  parseShiftTime,
} from '../../src/shared/lib/shifts';

const day = {
  shift_start: '2026-12-19 08:00:00',
  shift_end: '2026-12-19 16:00:00',
};
const overnight = {
  shift_start: '2026-12-19 16:00:00',
  shift_end: '2026-12-20 00:00:00',
};

describe('parseShiftTime', () => {
  it('parses wall-clock strings as local time', () => {
    const d = parseShiftTime('2026-12-19 08:30:00')!;
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(19);
    expect(d.getHours()).toBe(8);
    expect(d.getMinutes()).toBe(30);
  });

  it('accepts T separator and missing seconds', () => {
    expect(parseShiftTime('2026-12-19T08:30')!.getHours()).toBe(8);
  });

  it('returns null for empty or invalid input', () => {
    expect(parseShiftTime(null)).toBeNull();
    expect(parseShiftTime('')).toBeNull();
    expect(parseShiftTime('garbage')).toBeNull();
  });
});

describe('durations', () => {
  it('computes hours, including across midnight', () => {
    expect(getShiftHours(day)).toBe(8);
    expect(getShiftHours(overnight)).toBe(8);
  });

  it('sums a 24h split and ignores invalid ranges', () => {
    const third = {
      shift_start: '2026-12-20 00:00:00',
      shift_end: '2026-12-20 08:00:00',
    };
    expect(getTotalShiftHours([day, overnight, third])).toBe(24);
    expect(
      getShiftHours({ shift_start: day.shift_end, shift_end: day.shift_start }),
    ).toBe(0);
  });

  it('formats hours', () => {
    expect(formatShiftHours(8)).toBe('8 h');
    expect(formatShiftHours(1.5)).toBe('1.5 h');
    expect(formatShiftHours(8, true)).toBe('৮ ঘণ্টা');
  });
});

describe('getShiftStatus', () => {
  it('is upcoming before start', () => {
    expect(getShiftStatus(day, new Date(2026, 11, 19, 7, 59))).toBe(
      'upcoming',
    );
  });
  it('is active from start until end (end exclusive)', () => {
    expect(getShiftStatus(day, new Date(2026, 11, 19, 8, 0))).toBe('active');
    expect(getShiftStatus(day, new Date(2026, 11, 19, 15, 59))).toBe('active');
    expect(getShiftStatus(day, new Date(2026, 11, 19, 16, 0))).toBe('done');
  });
  it('handles shifts crossing midnight', () => {
    expect(getShiftStatus(overnight, new Date(2026, 11, 19, 23, 30))).toBe(
      'active',
    );
    expect(getShiftStatus(overnight, new Date(2026, 11, 20, 0, 0))).toBe(
      'done',
    );
  });
});

describe('formatShiftRange', () => {
  it('shows one date for same-day shifts', () => {
    expect(formatShiftRange(day)).toBe('19 Dec, 8:00 AM – 4:00 PM');
  });
  it('shows the end date when the shift ends on another day', () => {
    expect(formatShiftRange(overnight)).toBe(
      '19 Dec, 4:00 PM – 20 Dec, 12:00 AM',
    );
  });
  it('localises to Bangla', () => {
    expect(formatShiftRange(day, true)).toBe(
      '১৯ ডিসে, ৮:০০ পূর্বাহ্ণ – ৪:০০ অপরাহ্ণ',
    );
  });
  it('falls back for bad data', () => {
    expect(formatShiftRange({ shift_start: 'x', shift_end: 'y' })).toBe('—');
  });
});
