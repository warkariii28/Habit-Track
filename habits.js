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
   * Current streak, in days, or in weeks for a times-a-week habit. Rest and
   * unscheduled days neither add nor break. Today only counts once it's done.
   */
  streak(habit, days, today) {
    let streak = 0;
    if (habit.schedule === 'weekly') {
      let end = Rules.addDays(today, 6 - Rules.weekday(today));
      for (let current = true; end >= habit.start; end = Rules.addDays(end, -7)) {
        const { done, rest } = Rules.week(habit, days, end);
        if (done >= habit.times) streak++;
        else if (!current && done + rest < habit.times) break;
        current = false;
      }
      return streak;
    }
    for (let date = today; date >= habit.start; date = Rules.addDays(date, -1)) {
      if (Rules.isDone(habit, days[date])) streak++;
      else if (date !== today && days[date] !== 'rest' && Rules.isDue(habit, {}, date)) break;
    }
    return streak;
  },

  /** How much one press of plus or minus changes a count. */
  step(target) {
    return target <= 20 ? 1 : target <= 60 ? 5 : 10;
  },
};

if (typeof module !== 'undefined') module.exports = Rules;
