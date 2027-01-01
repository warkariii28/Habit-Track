import { CheckIn, Habit } from './habit';

const DAY_MS = 86_400_000;

/** Today as yyyy-mm-dd in the given IANA time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Monday = 0 up to Sunday = 6. */
export function weekdayIndex(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** The Monday of the week the date falls in. */
export function weekStart(date: string): string {
  const time = Date.parse(`${date}T00:00:00Z`) - weekdayIndex(date) * DAY_MS;
  return new Date(time).toISOString().slice(0, 10);
}

/** A count below the target is progress, not a completed day. */
export function isComplete(habit: Habit, checkIn: CheckIn | undefined): boolean {
  return checkIn?.status === 'Done' && checkIn.value >= (habit.targetCount ?? 1);
}

/** Completed days from Monday up to and including the date. */
export function completedThisWeek(habit: Habit, checkIns: CheckIn[], date: string): number {
  const monday = weekStart(date);
  return checkIns.filter(
    (c) => c.habitId === habit.id && c.date >= monday && c.date <= date && isComplete(habit, c),
  ).length;
}

/**
 * Whether the habit belongs on the Today screen. A times-per-week habit leaves
 * it once the week's target was met on earlier days. A day that already has a
 * check-in always shows, so it can be undone.
 */
export function isDue(habit: Habit, checkIns: CheckIn[], date: string): boolean {
  if (habit.archivedAt || habit.startDate > date) {
    return false;
  }
  if (checkIns.some((c) => c.habitId === habit.id && c.date === date)) {
    return true;
  }
  switch (habit.scheduleType) {
    case 'Daily':
      return true;
    case 'Weekdays':
      return ((habit.weekdaysMask ?? 0) & (1 << weekdayIndex(date))) !== 0;
    case 'TimesPerWeek':
      return completedThisWeek(habit, checkIns, date) < (habit.timesPerWeek ?? 0);
  }
}

/** How much one press of plus or minus changes a count. */
export function countStep(target: number): number {
  return target <= 20 ? 1 : target <= 60 ? 5 : 10;
}
