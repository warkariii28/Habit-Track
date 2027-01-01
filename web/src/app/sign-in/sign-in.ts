import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../core/auth';
import { errorText } from '../core/errors';

@Component({
  selector: 'app-sign-in',
  imports: [ReactiveFormsModule],
  templateUrl: './sign-in.html',
})
export class SignIn {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly creating = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal(this.auth.unreachable() ? errorText(null) : '');
  protected readonly form = inject(NonNullableFormBuilder).group({
    displayName: '',
    email: '',
    password: '',
  });

  protected switchMode(): void {
    this.creating.update((creating) => !creating);
    this.error.set('');
  }

  protected async submit(): Promise<void> {
    const { displayName, email, password } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    try {
      await (this.creating()
        ? this.auth.register(displayName, email, password)
        : this.auth.signIn(email, password));
      await this.router.navigateByUrl('/today');
    } catch (error) {
      this.error.set(errorText(error));
    } finally {
      this.busy.set(false);
    }
  }
}
