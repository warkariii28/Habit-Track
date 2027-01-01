import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../core/auth';
import { todayIn } from '../habits/schedule';
import { Today } from './today';

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('Today', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<Today>;
  let page: HTMLElement;
  const date = todayIn('UTC');
  const url = `/api/habits/h/checkins/${date}`;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(Auth).user.set({ id: 'u', email: 'e', displayName: 'Me', timeZone: 'UTC' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Today);
    page = fixture.nativeElement;
    await settle();
    http.expectOne('/api/habits').flush([
      {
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
        startDate: '2020-01-01',
        archivedAt: null,
      },
    ]);
    http.expectOne((r) => r.url === '/api/checkins').flush([]);
    await settle();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const bar = () => page.querySelector<HTMLButtonElement>('.bar')!;
  const summary = () => page.querySelector('.summary')!.textContent;

  it('shows a tap at once and sends taps in order', async () => {
    expect(summary()).toBe('0 of 1 done');

    bar().click();
    await fixture.whenStable();
    expect(summary()).toBe('1 of 1 done');

    bar().click();
    await fixture.whenStable();
    expect(summary()).toBe('0 of 1 done');

    // The undo waits for the first save, whose reply must not bring the tick back.
    const mark = http.expectOne(url);
    expect(mark.request.method).toBe('PUT');
    mark.flush({ ...mark.request.body, habitId: 'h', date });
    await settle();
    await fixture.whenStable();
    expect(summary()).toBe('0 of 1 done');

    const clear = http.expectOne(url);
    expect(clear.request.method).toBe('DELETE');
    clear.flush(null);
  });

  it('undoes a tap that couldn’t be saved and says so', async () => {
    bar().click();
    await settle();
    http.expectOne(url).error(new ProgressEvent('error'));
    await settle();
    await fixture.whenStable();

    expect(summary()).toBe('0 of 1 done');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Workout wasn’t saved');
  });

  it('marks a rest day from the context menu', async () => {
    bar().dispatchEvent(new Event('contextmenu', { cancelable: true }));
    await settle();
    await fixture.whenStable();

    expect(summary()).toBe('Resting today');
    const mark = http.expectOne(url);
    expect(mark.request.body.status).toBe('Rest');
    mark.flush({ ...mark.request.body, habitId: 'h', date, value: 0 });
  });
});
