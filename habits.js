// The rules: dates, schedules and streaks. No page or storage code in here.
//
// Dates are 'yyyy-mm-dd' strings in the computer's own time zone.
// A habit's days map a date to a number (how much was done) or to 'rest'.

const Rules = {
  today(now = new Date()) {
    const two = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  },

  addDays(date, days) {
    const time = new Date(`${date}T00:00:00Z`);
    time.setUTCDate(time.getUTCDate() + days);
    return time.toISOString().slice(0, 10);
  },

  daysBetween(from, to) {
    return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  },

  /** Monday = 0 up to Sunday = 6. */
  weekday(date) {
    return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  },

  isDone(habit, day) {
    return typeof day === 'number' && day >= (habit.target ?? 1);
  },

  /** Days done and rested from Monday up to and including the date. */
  week(habit, days, date) {
    const counts = { done: 0, rest: 0 };
    for (let i = Rules.weekday(date); i >= 0; i--) {
      const day = days[Rules.addDays(date, -i)];
      if (Rules.isDone(habit, day)) counts.done++;
      if (day === 'rest') counts.rest++;
    }
    return counts;
  },

  /**
   * Whether the habit shows on the date. A times-a-week habit drops off once its
   * target was met on earlier days. A day with an entry always shows, so it can
   * be undone.
   */
  isDue(habit, days, date) {
    if (habit.start > date) return false;
    if (days[date] !== undefined) return true;
    if (Rules.isPaused(habit, date)) return false;
    if (habit.schedule === 'weekdays') return habit.weekdays.includes(Rules.weekday(date));
    if (habit.schedule === 'weekly') return Rules.week(habit, days, date).done < habit.times;
    return true;
  },

  /**
   * The habits due on a date, the ones asked for and the ones done. Rest days
   * aren't asked for, so they don't count towards the total.
   */
  progress(habits, days, date) {
    const day = (habit) => days[habit.id]?.[date];
    const due = habits.filter((h) => Rules.isDue(h, days[h.id] ?? {}, date));
    const asked = due.filter((h) => day(h) !== 'rest');
    return { due, asked, done: asked.filter((h) => Rules.isDone(h, day(h))) };
  },

  /**
   * Current and best streak, in days, or in weeks for a times-a-week habit.
   * Rest, unscheduled and paused days neither add nor break. Today only counts
   * once it's done.
   */
  streaks(habit, days, today) {
    let current = 0;
    let best = 0;
    const weekly = habit.schedule === 'weekly';
    const thisWeek = Rules.addDays(today, -Rules.weekday(today));
    let date = weekly ? Rules.addDays(habit.start, -Rules.weekday(habit.start)) : habit.start;
    for (; date <= today; date = Rules.addDays(date, weekly ? 7 : 1)) {
      let done, missed;
      if (weekly) {
        const end = Rules.addDays(date, 6);
        const week = Rules.week(habit, days, end);
        done = week.done >= habit.times;
        missed =
          date !== thisWeek &&
          week.done + week.rest < habit.times &&
          !(habit.pauses ?? []).some((p) => p.from <= end && (!p.to || p.to > date));
      } else {
        done = Rules.isDone(habit, days[date]);
        missed = date !== today && days[date] !== 'rest' && Rules.isDue(habit, {}, date);
      }
      if (done) current++;
      else if (missed) current = 0;
      best = Math.max(best, current);
    }
    return { current, best };
  },

  /**
   * Share of the last 30 days' target that was met, 0 to 100, or null if nothing
   * was due. Today only counts once it's done.
   */
  completion(habit, days, today) {
    let active = 0;
    let due = 0;
    let done = 0;
    for (let i = 29; i >= 0; i--) {
      const date = Rules.addDays(today, -i);
      const isDone = Rules.isDone(habit, days[date]);
      if (isDone) done++;
      if (date < habit.start || days[date] === 'rest' || Rules.isPaused(habit, date)) continue;
      if (date === today && !isDone) continue;
      active++;
      if (isDone || Rules.isDue(habit, {}, date)) due++;
    }
    if (habit.schedule === 'weekly') due = (active * habit.times) / 7;
    return due ? Math.min(100, Math.round((100 * done) / due)) : null;
  },

  /** A pause runs from its first day up to, not including, the day it ended. */
  isPaused(habit, date) {
    return (habit.pauses ?? []).some((p) => p.from <= date && (!p.to || p.to > date));
  },

  /** Habits counted in minutes can use the timer. */
  isTimed(habit) {
    return habit.target != null && /^min(ute)?s?$/i.test(habit.unit ?? '');
  },

  /** How much one press of plus or minus changes a count. */
  step(target) {
    return target <= 20 ? 1 : target <= 60 ? 5 : 10;
  },
};

if (typeof module !== 'undefined') module.exports = Rules;
