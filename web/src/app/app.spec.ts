import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { sessionInterceptor } from './core/auth';

describe('routes', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
  });

  it.each(['/', '/today', '/habits/new', '/does-not-exist'])(
    'asks a signed-out person at %s to sign in',
    async (url) => {
      const http = TestBed.inject(HttpTestingController);
      const navigation = RouterTestingHarness.create(url);
      await vi.waitFor(() =>
        http.expectOne('/api/me').flush(null, { status: 401, statusText: 'Unauthorized' }),
      );
      const harness = await navigation;

      expect(TestBed.inject(Router).url).toBe('/sign-in');
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Sign in');
      expect(harness.routeNativeElement?.querySelector('[role=alert]')).toBeNull();
    },
  );
});
