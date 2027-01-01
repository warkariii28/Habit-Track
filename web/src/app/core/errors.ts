import { HttpErrorResponse } from '@angular/common/http';

/** Turns a failed request into a line the person can act on. */
export function errorText(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 429) {
      return 'Too many tries. Wait a minute, then try again.';
    }
    if (error.status > 0 && error.status < 500) {
      const fields = Object.values<string[]>(error.error?.errors ?? {}).flat();
      return fields[0] ?? error.error?.detail ?? 'That didn’t work. Check what you entered.';
    }
  }
  return 'Can’t reach the server. Check your connection, then try again.';
}
