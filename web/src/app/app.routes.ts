import { Routes } from '@angular/router';
import { signedInGuard } from './core/auth';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  {
    path: 'sign-in',
    title: 'Sign in · Habit Tracker',
    loadComponent: () => import('./sign-in/sign-in').then((m) => m.SignIn),
  },
  {
    path: 'today',
    title: 'Today · Habit Tracker',
    canActivate: [signedInGuard],
    loadComponent: () => import('./today/today').then((m) => m.Today),
  },
  {
    path: 'habits/new',
    title: 'Add habit · Habit Tracker',
    canActivate: [signedInGuard],
    loadComponent: () => import('./add-habit/add-habit').then((m) => m.AddHabit),
  },
  { path: '**', redirectTo: 'today' },
];
