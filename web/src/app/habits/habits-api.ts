import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CheckIn, Habit, NewHabit } from './habit';

@Injectable({ providedIn: 'root' })
export class HabitsApi {
  private readonly http = inject(HttpClient);

  habits(): Promise<Habit[]> {
    return firstValueFrom(this.http.get<Habit[]>('/api/habits'));
  }

  create(habit: NewHabit): Promise<Habit> {
    return firstValueFrom(this.http.post<Habit>('/api/habits', habit));
  }

  checkIns(from: string, to: string): Promise<CheckIn[]> {
    return firstValueFrom(this.http.get<CheckIn[]>('/api/checkins', { params: { from, to } }));
  }

  mark({ id, habitId, date, value, status }: CheckIn): Promise<CheckIn> {
    const body = status === 'Rest' ? { id, status } : { id, status, value };
    return firstValueFrom(this.http.put<CheckIn>(`/api/habits/${habitId}/checkins/${date}`, body));
  }

  async clear(habitId: string, date: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/habits/${habitId}/checkins/${date}`));
  }
}
