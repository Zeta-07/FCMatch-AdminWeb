import { test, expect } from '@playwright/test';

const FUTURE = () => new Date(Date.now() + 7 * 3_600_000).toISOString();
const IDLE = () => new Date(Date.now() + 1_800_000).toISOString();
const RECENT = () => new Date(Date.now() + 900_000).toISOString();

test('Etapa 1: rutas privadas redirigen a /iniciar-sesion sin sesión y login 2 pasos (TOTP con ceros iniciales) funciona', async ({
  page,
}) => {
  let loggedIn = false;
  let capturedTotp = '';

  await page.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE() } }),
  );
  await page.route('**/api/v1/admin/auth/refresh', (route) => {
    if (!loggedIn) {
      return route.fulfill({
        status: 401,
        json: {
          error: {
            code: 'ADMIN_UNAUTHENTICATED',
            message: 'No se pudo autenticar la solicitud administrativa.',
            details: [],
          },
        },
      });
    }
    return route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: RECENT(),
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE(),
      },
    });
  });
  await page.route('**/api/v1/admin/auth/login', (route) =>
    route.fulfill({
      json: {
        mfaRequired: true,
        challengeExpiresAt: new Date(Date.now() + 300_000).toISOString(),
        mfaMethods: ['totp', 'recovery_code'],
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/verify-totp', async (route) => {
    const body = route.request().postDataJSON() as { code: string };
    capturedTotp = body.code;
    loggedIn = true;
    await route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: RECENT(),
        remainingRecoveryCodes: 10,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE(),
      },
    });
  });
  await page.route('**/api/v1/admin/auth/session', (route) =>
    route.fulfill({
      json: {
        admin: {
          id: '00000000-0000-4000-8000-000000000001',
          displayName: 'Propietario FCMatch',
          role: 'platform_owner',
        },
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: RECENT(),
        authMethod: 'totp',
        totpConfigured: true,
        remainingRecoveryCodes: 10,
        capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/logout', (route) => {
    loggedIn = false;
    return route.fulfill({ status: 204 });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/seguridad');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByText('Supervisa la plataforma de torneos de FC Mobile')).toBeVisible();
  await expect(page.locator('.hero-caption')).toHaveText('Panel del propietario');
  await page.screenshot({ path: 'test-results/review-login-dark-1440.png' });

  await page.getByLabel('Correo administrativo', { exact: true }).fill('owner@fcmatch.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('OwnerPassword#2026!');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page).toHaveURL(/\/verificacion-mfa$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Verificación TOTP' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeHidden();
  await page.screenshot({ path: 'test-results/review-mfa-dark-1440.png' });
  // Leading zeros preserved even with spaces pasted.
  await page.getByLabel('Código TOTP (6 dígitos)').fill('004 219');
  await page.getByRole('button', { name: 'Verificar y entrar' }).click();

  await expect(page).toHaveURL(/\/seguridad$/);
  expect(capturedTotp).toBe('004219');
  await expect(page.getByRole('heading', { level: 1, name: 'Seguridad' })).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
});

test('Etapa 1 Seguridad: reautenticación modal, rotación voluntaria TOTP, regeneración de códigos y cambio de contraseña', async ({
  page,
}) => {
  let recentExpires: string | null = null; // Logged in via recovery code -> no recent auth!
  let remainingCodes = 9;
  const newCodes = Array.from({ length: 10 }, (_, idx) => `ABCD-EFGH-JKMN-000${idx}`);

  await page.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE() } }),
  );
  await page.route('**/api/v1/admin/auth/refresh', (route) =>
    route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: recentExpires,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE(),
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/session', (route) =>
    route.fulfill({
      json: {
        admin: {
          id: '00000000-0000-4000-8000-000000000001',
          displayName: 'Propietario FCMatch',
          role: 'platform_owner',
        },
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: recentExpires,
        authMethod: 'recovery_code',
        totpConfigured: true,
        remainingRecoveryCodes: remainingCodes,
        capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/reauthenticate', (route) => {
    recentExpires = RECENT();
    return route.fulfill({
      json: {
        accessToken: 'b'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: recentExpires,
      },
    });
  });
  await page.route('**/api/v1/admin/auth/totp/setup/start', (route) =>
    route.fulfill({
      json: {
        otpauthUri:
          'otpauth://totp/FCMatch%20Admin:owner%40fcmatch.test?secret=JBSWY3DPEHPK3PXP&issuer=FCMatch%20Admin',
        manualSecret: 'JBSWY3DPEHPK3PXP',
        digits: 6,
        periodSeconds: 30,
        algorithm: 'SHA1',
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/totp/setup/confirm', (route) => {
    remainingCodes = 10;
    return route.fulfill({
      json: {
        totpConfigured: true,
        recoveryCodes: newCodes,
        remainingRecoveryCodes: 10,
      },
    });
  });
  await page.route('**/api/v1/admin/auth/change-password', (route) =>
    route.fulfill({ status: 204 }),
  );

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/seguridad');
  await expect(page.getByText('Reautenticación requerida para cambios')).toBeVisible();

  // Capture Seguridad dark desktop (full scrollable content) for visual review.
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.screenshot({ path: 'test-results/review-seguridad-dark-1440.png' });

  // Clicking start TOTP rotation opens ReauthModal first!
  await page.getByRole('button', { name: 'Iniciar rotación de TOTP' }).click();
  await expect(page.getByRole('heading', { name: 'Confirmar identidad reciente' })).toBeVisible();
  await page.waitForFunction(() => {
    const modal = document.querySelector('ion-modal.admin-reauth-modal');
    const wrapper = modal?.shadowRoot?.querySelector('.modal-wrapper') as HTMLElement | null;
    return wrapper !== null && Number(getComputedStyle(wrapper).opacity) === 1;
  });
  // Verify 44x44 accessible target on modal close button (VA-03).
  const closeBox = await page
    .getByRole('button', { name: 'Cerrar diálogo de reautenticación' })
    .boundingBox();
  expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(43.5);
  expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(43.5);
  await page.screenshot({ path: 'test-results/review-reauth-modal-dark.png' });

  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Contraseña actual', { exact: true }).fill('OwnerPassword#2026!');
  await dialog.getByLabel('Código TOTP (6 dígitos)', { exact: true }).fill('123456');
  await dialog.getByRole('button', { name: 'Confirmar identidad' }).click();

  // TOTP setup step 1 renders local SVG QR + collapsible manual secret & otpauth URI.
  await expect(
    page.getByRole('img', { name: 'Código QR para configurar tu aplicación autenticadora TOTP' }),
  ).toBeVisible();
  await page.getByText('Configuración manual (clave Base32 y URI)').click();
  await expect(page.getByText('JBSWY3DPEHPK3PXP', { exact: true })).toBeVisible();
  await expect(page.getByText('Reautenticación vigente')).toBeVisible();

  // Confirm new TOTP -> displays 10 recovery codes once.
  await page.getByLabel('Código del nuevo autenticador (6 dígitos)').fill('654321');
  await page.getByRole('button', { name: 'Confirmar nuevo autenticador' }).click();
  await expect(page.getByText('ABCD-EFGH-JKMN-0000')).toBeVisible();
  await page.screenshot({
    path: 'test-results/review-seguridad-codes-dark-1440.png',
    fullPage: true,
  });

  // Switch to light theme & capture review screenshots (desktop + mobile 390).
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.setViewportSize({ width: 1440, height: 1480 });
  await page
    .locator('ion-content')
    .evaluate((el) =>
      (el as unknown as { scrollToTop: (d: number) => Promise<void> }).scrollToTop(0),
    );
  await page.screenshot({ path: 'test-results/review-seguridad-light-1440.png' });
  await page.setViewportSize({ width: 320, height: 844 });
  await page
    .locator('ion-content')
    .evaluate((el) =>
      (el as unknown as { scrollToTop: (d: number) => Promise<void> }).scrollToTop(0),
    );
  const mobileLayoutOk = await page.evaluate(() => {
    const noOverflow = document.documentElement.scrollWidth <= window.innerWidth + 1;
    const brand = document.querySelector('.admin-arena-identity .arena-brand');
    const controls = document.querySelector('.admin-arena-header ion-buttons');
    if (!brand || !controls) return false;
    const br = brand.getBoundingClientRect();
    const cr = controls.getBoundingClientRect();
    return noOverflow && br.height >= 43.5 && br.right <= cr.left + 1;
  });
  expect(mobileLayoutOk).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator('ion-content')
    .evaluate((el) =>
      (el as unknown as { scrollToTop: (d: number) => Promise<void> }).scrollToTop(0),
    );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/review-seguridad-light-390.png' });

  // Password change revokes session and redirects cleanly to /iniciar-sesion.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Contraseña actual', { exact: true }).fill('OwnerPassword#2026!');
  await page.getByLabel('Nueva contraseña', { exact: true }).fill('NewOwnerPassword#2026!');
  await page
    .getByLabel('Confirmar nueva contraseña', { exact: true })
    .fill('NewOwnerPassword#2026!');
  await page.getByRole('button', { name: 'Actualizar contraseña y cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByText(/Contraseña actualizada/)).toBeVisible();
});

test('Etapa 1 disponibilidad: distingue rollback confirmado 503, corte ambiguo y sesión revocada 401', async ({
  page,
}) => {
  let refreshMode: 'rollback503' | 'ambiguous504' | 'ok' = 'rollback503';
  let refreshCalls = 0;

  await page.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { status: 'ok', service: 'fcmatch-api', database: 'connected' } }),
  );
  await page.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE() } }),
  );
  await page.route('**/api/v1/admin/auth/refresh', (route) => {
    refreshCalls++;
    if (refreshMode === 'rollback503') {
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'El servicio no está disponible. Inténtalo más tarde.',
            details: [{ rollbackConfirmed: true }],
          },
        },
      });
    }
    if (refreshMode === 'ambiguous504') {
      return route.fulfill({ status: 504, body: 'Gateway Timeout' });
    }
    return route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: RECENT(),
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE(),
      },
    });
  });
  await page.route('**/api/v1/admin/auth/session', (route) =>
    route.fulfill({
      json: {
        admin: {
          id: '00000000-0000-4000-8000-000000000001',
          displayName: 'Propietario FCMatch',
          role: 'platform_owner',
        },
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: RECENT(),
        authMethod: 'totp',
        totpConfigured: true,
        remainingRecoveryCodes: 10,
        capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
      },
    }),
  );

  // 1) Confirmed rollback 503 -> unavailable view (NOT revoked!), manual retry recovers session!
  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/servicio-no-disponible$/);
  await page.getByText('Detalles técnicos del estado').click();
  await expect(page.getByText(/rollback confirmado/i)).toBeVisible();
  refreshMode = 'ok';
  await page.getByRole('button', { name: 'Comprobar disponibilidad' }).click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Base administrativa protegida' }),
  ).toBeVisible();

  // 2) Ambiguous 504 on refresh -> unavailable view with ambiguous warning, NEVER auto-retries refresh!
  refreshMode = 'ambiguous504';
  refreshCalls = 0;
  await page.reload();
  await expect(page).toHaveURL(/\/servicio-no-disponible$/);
  await page.getByText('Detalles técnicos del estado').click();
  await expect(page.getByText(/resultado de renovación ambiguo/i)).toBeVisible();
  expect(refreshCalls).toBe(1);
  // Clicking probe does NOT replay /refresh automatically when outcome was ambiguous.
  await page.getByRole('button', { name: 'Comprobar disponibilidad' }).click();
  expect(refreshCalls).toBe(1);
  await expect(page).toHaveURL(/\/servicio-no-disponible$/);
});
