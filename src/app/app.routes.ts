import { Routes } from '@angular/router';
import {
  adminAuthMatchGuard,
  adminGuestGuard,
  adminMfaGuard,
  adminSessionGuard,
} from './core/session/admin-guards';

export const routes: Routes = [
  {
    path: 'iniciar-sesion',
    canActivate: [adminGuestGuard],
    loadComponent: () => import('./features/auth/admin-login-page').then((m) => m.AdminLoginPage),
  },
  {
    path: 'verificacion-mfa',
    canActivate: [adminMfaGuard],
    loadComponent: () => import('./features/auth/admin-mfa-page').then((m) => m.AdminMfaPage),
  },
  {
    path: 'servicio-no-disponible',
    loadComponent: () =>
      import('./features/auth/admin-unavailable-page').then((m) => m.AdminUnavailablePage),
  },
  {
    path: 'inicio',
    canMatch: [adminAuthMatchGuard],
    canActivate: [adminSessionGuard],
    loadComponent: () => import('./features/home/admin-home-page').then((m) => m.AdminHomePage),
  },
  {
    path: 'seguridad',
    canMatch: [adminAuthMatchGuard],
    canActivate: [adminSessionGuard],
    loadComponent: () =>
      import('./features/security/admin-security-page').then((m) => m.AdminSecurityPage),
  },
  {
    path: 'sistema',
    canMatch: [adminAuthMatchGuard],
    canActivate: [adminSessionGuard],
    loadComponent: () => import('./features/infrastructure/status-page').then((m) => m.StatusPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: '**', redirectTo: 'inicio' },
];
