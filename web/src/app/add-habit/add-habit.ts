import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { errorText } from '../core/errors';
import { HabitKind, ScheduleType } from '../habits/habit';
import { HabitsApi } from '../habits/habits-api';
import { todayIn } from '../habits/schedule';

const EVERY_DAY = 127;

@Component({
  selector: 'app-add-habit',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './add-habit.html',
  styleUrl: './add-habit.css',
})
export class AddHabit {
  private readonly api = inject(HabitsApi);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly icons = [
    { icon: '📚', label: 'Books' },
    { icon: '🏋️', label: 'Weights' },
    { icon: '🏃', label: 'Running' },
    { icon: '🧘', label: 'Meditation' },
    { icon: '💧', label: 'Water' },
    { icon: '🥗', label: 'Food' },
    { icon: '😴', label: 'Sleep' },
    { icon: '💻', label: 'Computer' },
    { icon: '✍️', label: 'Writing' },
    { icon: '🎸', label: 'Music' },
    { icon: '🧹', label: 'Cleaning' },
    { icon: '⭐', label: 'Star' },
  ];
  protected readonly colors = [
    { color: '#2F6FDB', label: 'Blue' },
    { color: '#0B7285', label: 'Teal' },
    { color: '#2E7D5B', label: 'Green' },
    { color: '#B77900', label: 'Amber' },
    { color: '#D9480F', label: 'Orange' },
    { color: '#C2255C', label: 'Pink' },
    { color: '#6741D9', label: 'Violet' },
    { color: '#5C677D', label: 'Grey' },
  ];
  protected readonly weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
    (label, index) => ({ label, bit: 1 << index }),
  );

  protected readonly weekdaysMask = signal(EVERY_DAY);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: '',
    icon: this.icons[0].icon,
    color: this.colors[0].color,
    kind: 'Check' as HabitKind,
    targetCount: 30,
    unit: 'minutes',
    scheduleType: 'Daily' as ScheduleType,
    timesPerWeek: 3,
  });

  // Made once, so trying again after a lost reply can't add the habit twice.
  private readonly id = crypto.randomUUID();

  protected hasWeekday(bit: number): boolean {
    return (this.weekdaysMask() & bit) !== 0;
  }

  protected toggleWeekday(bit: number): void {
    this.weekdaysMask.update((mask) => mask ^ bit);
  }

  protected async submit(): Promise<void> {
    const value = this.form.getRawValue();
    const counts = value.kind === 'Count';
    if (value.scheduleType === 'Weekdays' && !this.weekdaysMask()) {
      this.error.set('Choose at least one day.');
      return;
    }

    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.create({
        id: this.id,
        name: value.name,
        icon: value.icon,
        color: value.color,
        kind: value.kind,
        targetCount: counts ? value.targetCount : null,
        unit: counts ? value.unit : null,
        scheduleType: value.scheduleType,
        weekdaysMask: value.scheduleType === 'Weekdays' ? this.weekdaysMask() : null,
        timesPerWeek: value.scheduleType === 'TimesPerWeek' ? value.timesPerWeek : null,
        startDate: todayIn(this.auth.user()!.timeZone),
      });
      await this.router.navigateByUrl('/today');
    } catch (error) {
      this.error.set(errorText(error));
    } finally {
      this.busy.set(false);
    }
  }
}
