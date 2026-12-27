import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { AdminSession } from './admin-session';

const SAFE_ADMIN_PATH =
  /^\/(?:inicio|seguridad|sistema|auditoria|notificaciones|denuncias(?:\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|usuarios(?:\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?|torneos(?:\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:\/partidos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?)?|partidos)(?:\?[^\s#]*)?$/i;

function safeReturnPath(url: string): string {
  if (SAFE_ADMIN_PATH.test(url)) {
    return url;
  }
  return '/inicio';
}

export const adminAuthMatchGuard: CanMatchFn = async (_route, segments) => {
  const session = inject(AdminSession);
  const router = inject(Router);
  const navUrl = router.currentNavigation()?.extractedUrl.toString();
  const target = navUrl || `/${segments.map((s) => s.path).join('/')}`;
  const result = await session.ensureAuthenticated();
  if (result === 'authenticated') return true;
  session.returnUrl.set(safeReturnPath(target));
  if (result === 'unavailable') {
    return router.parseUrl('/servicio-no-disponible');
  }
  return router.parseUrl('/iniciar-sesion');
};

export const adminSessionGuard: CanActivateFn = async (_route, state) => {
  const session = inject(AdminSession);
  const router = inject(Router);
  const result = await session.ensureAuthenticated();
  if (result === 'authenticated') return true;
  session.returnUrl.set(safeReturnPath(state.url));
  if (result === 'unavailable') {
    return router.parseUrl('/servicio-no-disponible');
  }
  return router.parseUrl('/iniciar-sesion');
};

export const adminGuestGuard: CanActivateFn = async () => {
  const session = inject(AdminSession);
  const router = inject(Router);
  if (session.authenticated()) {
    return router.parseUrl('/inicio');
  }
  return true;
};

export const adminMfaGuard: CanActivateFn = () => {
  const session = inject(AdminSession);
  const router = inject(Router);
  if (session.authenticated()) return router.parseUrl('/inicio');
  if (session.state() === 'mfa_required' && session.challengeExpiresAt()) return true;
  return router.parseUrl('/iniciar-sesion');
};
