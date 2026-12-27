import { effect, inject } from '@angular/core';
import { AdminSession } from '../../core/session/admin-session';

/**
 * Limpia de inmediato los datos privados en memoria (incluso en vistas cacheadas por Ionic)
 * en cuanto la sesión administrativa expira, se revoca o cambia de revisión.
 */
export function bindAdminSessionCleanup(clear: () => void): void {
  const session = inject(AdminSession);
  let lastRevision = session.revision();
  effect(() => {
    const authenticated = session.authenticated();
    const rev = session.revision();
    if (!authenticated || rev !== lastRevision) {
      lastRevision = rev;
      clear();
    }
  });
}
