import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { errorText } from '../core/errors';
import { CheckIn, Habit } from '../habits/habit';
import { HabitsApi } from '../habits/habits-api';
import { completedThisWeek, isComplete, isDue, todayIn, weekStart } from '../habits/schedule';
import { HabitBar } from './habit-bar';

@Component({
  selector: 'app-today',
  imports: [HabitBar, RouterLink],
  templateUrl: './today.html',
  styleUrl: './today.css',
  host: { '(document:visibilitychange)': 'refreshWhenVisible()' },
})
export class Today {
  private readonly api = inject(HabitsApi);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly date = signal(this.currentDate());
  protected readonly habits = signal<Habit[] | null>(null);
  protected readonly checkIns = signal<CheckIn[]>([]);
  protected readonly error = signal('');

  protected readonly heading = computed(() =>
    new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${this.date()}T00:00:00Z`)),
  );

  protected readonly rows = computed(() => {
    const checkIns = this.checkIns();
    const date = this.date();
    return (this.habits() ?? [])
      .filter((habit) => isDue(habit, checkIns, date))
      .map((habit) => ({
        habit,
        checkIn: checkIns.find((c) => c.habitId === habit.id && c.date === date),
        weekCount: completedThisWeek(habit, checkIns, date),
      }));
  });

  /** Rest days aren't asked for, so they don't count towards the total. */
  protected readonly summary = computed(() => {
    const asked = this.rows().filter((row) => row.checkIn?.status !== 'Rest');
    const done = asked.filter((row) => isComplete(row.habit, row.checkIn)).length;
    return asked.length ? `${done} of ${asked.length} done` : 'Resting today';
  });

  /** Each habit's writes go out one at a time, so the server ends on the last tap. */
  private readonly queue = new Map<string, Promise<void>>();
  /** What the server last confirmed, to go back to when a save fails. */
  private saved: CheckIn[] = [];
  private changes = 0;

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    const date = this.currentDate();
    try {
      let changes: number;
      let habits: Habit[];
      let checkIns: CheckIn[];
      // Start again if something was tapped meanwhile, or it would be overwritten.
      do {
        changes = this.changes;
        await Promise.all(this.queue.values());
        [habits, checkIns] = await Promise.all([
          this.api.habits(),
          this.api.checkIns(weekStart(date), date),
        ]);
      } while (changes !== this.changes);

      this.date.set(date);
      this.habits.set(habits);
      this.checkIns.set(checkIns);
      this.saved = checkIns;
      this.error.set('');
    } catch (error) {
      this.error.set(errorText(error));
    }
  }

  protected setValue(habit: Habit, value: number): void {
    this.save(habit, value > 0 ? { value, status: 'Done' } : null);
  }

  protected toggleRest(habit: Habit): void {
    const resting = find(this.checkIns(), habit.id, this.date())?.status === 'Rest';
    this.save(habit, resting ? null : { value: 0, status: 'Rest' });
  }

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
      await this.router.navigateByUrl('/sign-in');
    } catch (error) {
      this.error.set(errorText(error));
    }
  }

  protected refreshWhenVisible(): void {
    if (document.visibilityState === 'visible' && this.auth.user()) {
      void this.load();
    }
  }

  /** Shows the change at once, then sends it. */
  private save(habit: Habit, change: Pick<CheckIn, 'value' | 'status'> | null): void {
    const date = this.date();
    const id = find(this.checkIns(), habit.id, date)?.id ?? crypto.randomUUID();
    const next = change && { id, habitId: habit.id, date, ...change };
    this.changes++;
    this.checkIns.update((all) => replace(all, habit.id, date, next));

    const sent = (this.queue.get(habit.id) ?? Promise.resolve()).then(async () => {
      try {
        const confirmed = next
          ? await this.api.mark(next)
          : (await this.api.clear(habit.id, date), null);
        this.saved = replace(this.saved, habit.id, date, confirmed);
        this.error.set('');
      } catch (error) {
        this.error.set(`${habit.name} wasn’t saved. ${errorText(error)}`);
      }
      if (this.queue.get(habit.id) === sent) {
        const settled = find(this.saved, habit.id, date) ?? null;
        this.checkIns.update((all) => replace(all, habit.id, date, settled));
      }
    });
    this.queue.set(habit.id, sent);
  }

  private currentDate(): string {
    return todayIn(this.auth.user()!.timeZone);
  }
}

function find(all: CheckIn[], habitId: string, date: string): CheckIn | undefined {
  return all.find((c) => c.habitId === habitId && c.date === date);
}

function replace(all: CheckIn[], habitId: string, date: string, next: CheckIn | null): CheckIn[] {
  const others = all.filter((c) => c.habitId !== habitId || c.date !== date);
  return next ? [...others, next] : others;
}
