import { CheckIn, Habit } from './habit';
import { countStep, isComplete, isDue, todayIn, weekStart, weekdayIndex } from './schedule';

const habit = (changes: Partial<Habit> = {}): Habit => ({
  id: 'h',
  name: 'Workout',
  icon: '🏋️',
  color: '#2F6FDB',
  kind: 'Check',
  targetCount: null,
  unit: null,
  scheduleType: 'Daily',
  weekdaysMask: null,
  timesPerWeek: null,
  startDate: '2026-12-01',
  archivedAt: null,
  ...changes,
});
const checkIn = (date: string, changes: Partial<CheckIn> = {}): CheckIn => ({
  id: date,
  habitId: 'h',
  date,
  value: 1,
  status: 'Done',
  ...changes,
});

// 2027-01-01 is a Friday.
const FRIDAY = '2027-01-01';

describe('dates', () => {
  it('uses the person’s time zone, not UTC', () => {
    const now = new Date('2026-12-31T20:00:00Z');
    expect(todayIn('Asia/Kolkata', now)).toBe('2027-01-01');
    expect(todayIn('America/New_York', now)).toBe('2026-12-31');
  });

  it('starts weeks on Monday', () => {
    expect(weekdayIndex(FRIDAY)).toBe(4);
    expect(weekStart(FRIDAY)).toBe('2026-12-28');
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(weekStart('2027-01-04')).toBe('2027-01-04');
  });
});

describe('isComplete', () => {
  it('needs the full target for a count habit', () => {
    const study = habit({ kind: 'Count', targetCount: 120 });
    expect(isComplete(study, checkIn(FRIDAY, { value: 110 }))).toBe(false);
    expect(isComplete(study, checkIn(FRIDAY, { value: 120 }))).toBe(true);
  });

  it('is false for rest and for no check-in', () => {
    expect(isComplete(habit(), checkIn(FRIDAY, { status: 'Rest', value: 0 }))).toBe(false);
    expect(isComplete(habit(), undefined)).toBe(false);
  });
});

describe('isDue', () => {
  it('skips archived habits and ones that haven’t started', () => {
    expect(isDue(habit(), [], FRIDAY)).toBe(true);
    expect(isDue(habit({ archivedAt: '2027-01-01T00:00:00Z' }), [], FRIDAY)).toBe(false);
    expect(isDue(habit({ startDate: '2027-01-02' }), [], FRIDAY)).toBe(false);
  });

  it('follows the weekday mask', () => {
    expect(isDue(habit({ scheduleType: 'Weekdays', weekdaysMask: 16 }), [], FRIDAY)).toBe(true);
    expect(isDue(habit({ scheduleType: 'Weekdays', weekdaysMask: 127 - 16 }), [], FRIDAY)).toBe(
      false,
    );
  });

  it('drops a times-per-week habit once the week’s target is met', () => {
    const twice = habit({ scheduleType: 'TimesPerWeek', timesPerWeek: 2 });
    const monday = checkIn('2026-12-28');
    const tuesday = checkIn('2026-12-29');
    const sundayBefore = checkIn('2026-12-27');
    expect(isDue(twice, [sundayBefore, monday], FRIDAY)).toBe(true);
    expect(isDue(twice, [monday, tuesday], FRIDAY)).toBe(false);
    expect(isDue(twice, [monday, checkIn(FRIDAY)], FRIDAY)).toBe(true);
  });
});

it('steps counts by an amount that suits the target', () => {
  expect([8, 30, 120].map(countStep)).toEqual([1, 5, 10]);
});
