import { Routes } from '@angular/router';
import {
  adminAuthMatchGuard,
  adminGuestGuard,
  adminMfaGuard,
  adminSessionGuard,
} from './core/session/admin-guards';

const protectedGuards = {
  canMatch: [adminAuthMatchGuard],
  canActivate: [adminSessionGuard],
};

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
    ...protectedGuards,
    loadComponent: () => import('./features/home/admin-home-page').then((m) => m.AdminHomePage),
  },
  {
    path: 'denuncias',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/reports/admin-reports-list-page').then((m) => m.AdminReportsListPage),
  },
  {
    path: 'denuncias/:id',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/reports/admin-report-detail-page').then((m) => m.AdminReportDetailPage),
  },
  {
    path: 'usuarios',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/users/admin-users-list-page').then((m) => m.AdminUsersListPage),
  },
  {
    path: 'usuarios/:id',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/users/admin-user-detail-page').then((m) => m.AdminUserDetailPage),
  },
  {
    path: 'torneos',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/tournaments/admin-tournaments-list-page').then(
        (m) => m.AdminTournamentsListPage,
      ),
  },
  {
    path: 'torneos/:id',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/tournaments/admin-tournament-detail-page').then(
        (m) => m.AdminTournamentDetailPage,
      ),
  },
  {
    path: 'torneos/:id/partidos/:matchId',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/tournaments/admin-match-detail-page').then((m) => m.AdminMatchDetailPage),
  },
  {
    path: 'partidos',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/tournaments/admin-matches-list-page').then((m) => m.AdminMatchesListPage),
  },
  {
    path: 'auditoria',
    ...protectedGuards,
    loadComponent: () => import('./features/audit/admin-audit-page').then((m) => m.AdminAuditPage),
  },
  {
    path: 'notificaciones',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/notifications/admin-notifications-page').then(
        (m) => m.AdminNotificationsPage,
      ),
  },
  {
    path: 'seguridad',
    ...protectedGuards,
    loadComponent: () =>
      import('./features/security/admin-security-page').then((m) => m.AdminSecurityPage),
  },
  {
    path: 'sistema',
    ...protectedGuards,
    loadComponent: () => import('./features/infrastructure/status-page').then((m) => m.StatusPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: '**', redirectTo: 'inicio' },
];
