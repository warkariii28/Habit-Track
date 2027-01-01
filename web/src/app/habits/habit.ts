export type HabitKind = 'Check' | 'Count';
export type ScheduleType = 'Daily' | 'Weekdays' | 'TimesPerWeek';

export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  kind: HabitKind;
  targetCount: number | null;
  unit: string | null;
  scheduleType: ScheduleType;
  /** Bit flag, Monday = 1 up to Sunday = 64. */
  weekdaysMask: number | null;
  timesPerWeek: number | null;
  startDate: string;
  archivedAt: string | null;
}

export type NewHabit = Omit<Habit, 'archivedAt'>;

export interface CheckIn {
  id: string;
  habitId: string;
  /** yyyy-mm-dd in the person's time zone. */
  date: string;
  value: number;
  status: 'Done' | 'Rest';
}
