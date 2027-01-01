import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  {
    path: 'today',
    title: 'Today · Habit Tracker',
    loadComponent: () => import('./today/today').then((m) => m.Today),
  },
  { path: '**', redirectTo: 'today' },
];
