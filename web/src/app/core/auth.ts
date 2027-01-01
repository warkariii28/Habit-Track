import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';

export interface User {
  id: string;
  email: string;
  displayName: string;
  /** IANA id. Decides what "today" means. */
  timeZone: string;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);

  readonly user = signal<User | null>(null);
  /** The last check couldn't reach the server, so sign-in state is unknown. */
  readonly unreachable = signal(false);

  async load(): Promise<void> {
    try {
      this.user.set(await firstValueFrom(this.http.get<User>('/api/me')));
      this.unreachable.set(false);
    } catch (error) {
      this.user.set(null);
      this.unreachable.set(!(error instanceof HttpErrorResponse && error.status === 401));
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    this.user.set(
      await firstValueFrom(this.http.post<User>('/api/auth/login', { email, password })),
    );
    this.unreachable.set(false);
  }

  async register(displayName: string, email: string, password: string): Promise<void> {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const body = { displayName, email, password, timeZone };
    this.user.set(await firstValueFrom(this.http.post<User>('/api/auth/register', body)));
    this.unreachable.set(false);
  }

  async signOut(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout', null));
    this.user.set(null);
  }
}

export const signedInGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (!auth.user()) {
    await auth.load();
  }
  return auth.user() ? true : router.parseUrl('/sign-in');
};

/** Sends the person to sign in when their session has ended. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && auth.user()) {
        auth.user.set(null);
        void router.navigateByUrl('/sign-in');
      }
      return throwError(() => error);
    }),
  );
};
