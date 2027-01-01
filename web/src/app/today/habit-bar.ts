import { Component, computed, input, output } from '@angular/core';
import { CheckIn, Habit } from '../habits/habit';
import { countStep, isComplete } from '../habits/schedule';

const LONG_PRESS_MS = 500;

/** One habit on Today. The bar is the button and fills as the day's target is met. */
@Component({
  selector: 'app-habit-bar',
  templateUrl: './habit-bar.html',
  styleUrl: './habit-bar.css',
  host: {
    '[style.--habit]': 'habit().color',
    '[class.done]': 'done()',
    '[class.rest]': 'resting()',
  },
})
export class HabitBar {
  readonly habit = input.required<Habit>();
  readonly checkIn = input<CheckIn>();
  readonly weekCount = input(0);

  /** The day's new count, 0 to clear it. */
  readonly valueChange = output<number>();
  readonly restToggle = output<void>();

  protected readonly target = computed(() => this.habit().targetCount ?? 1);
  protected readonly step = computed(() => countStep(this.target()));
  protected readonly resting = computed(() => this.checkIn()?.status === 'Rest');
  protected readonly value = computed(() => this.checkIn()?.value ?? 0);
  protected readonly done = computed(() => isComplete(this.habit(), this.checkIn()));
  protected readonly progress = computed(() => Math.min(1, this.value() / this.target()));
  protected readonly detail = computed(() => {
    const habit = this.habit();
    if (this.resting()) {
      return 'Rest day';
    }
    const lines: string[] = [];
    if (habit.kind === 'Count') {
      lines.push(`${this.value()} of ${this.target()} ${habit.unit ?? ''}`.trim());
    }
    if (habit.scheduleType === 'TimesPerWeek') {
      lines.push(`${this.weekCount()} of ${habit.timesPerWeek} this week`);
    }
    return lines.join(', ');
  });

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** This press already became a long press, so its click must not count as a tap. */
  private longPressed = false;

  protected tap(): void {
    if (!this.longPressed) {
      this.valueChange.emit(this.done() ? 0 : this.target());
    }
  }

  protected change(by: number): void {
    this.valueChange.emit(Math.min(100_000, Math.max(0, this.value() + by)));
  }

  protected pressStart(event: PointerEvent): void {
    this.longPressed = false;
    if (event.button === 0) {
      this.timer = setTimeout(() => this.longPress(), LONG_PRESS_MS);
    }
  }

  protected pressEnd(): void {
    this.stopTimer();
    // The click arrives right after the pointer is released.
    setTimeout(() => (this.longPressed = false));
  }

  /** Right-click, the keyboard's menu key, and Android's own long press. */
  protected menu(event: Event): void {
    event.preventDefault();
    if (this.timer !== undefined) {
      this.longPress();
    } else if (!this.longPressed) {
      this.restToggle.emit();
    }
  }

  private longPress(): void {
    this.stopTimer();
    this.longPressed = true;
    this.restToggle.emit();
  }

  private stopTimer(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
}
