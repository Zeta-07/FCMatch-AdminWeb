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

  const dialog = page.getByRole('dialog', { name: 'Confirmar identidad reciente' });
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

// Pure ISO 18004 QR decoder (Versions 1..10, EC L/M/Q/H, Numeric/Alphanumeric/Byte/ECI)
// used to decode the actual rendered <svg class="admin-totp-qr"> pixels back to its exact otpauth:// URI.
function decodeQrMatrix(matrix: boolean[][]): string {
  const size = matrix.length;
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 10) {
    throw new Error(`Unexpected QR size: ${size}`);
  }

  const formatCoords: readonly (readonly [number, number])[] = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  let formatRaw = 0;
  for (const [r, c] of formatCoords) {
    formatRaw = (formatRaw << 1) | (matrix[r]![c] ? 1 : 0);
  }
  const format = formatRaw ^ 0x5412;
  const ecBits = (format >> 13) & 0x3; // 1=L, 0=M, 3=Q, 2=H
  const maskId = (format >> 10) & 0x7;
  const ecMap: Record<number, 'L' | 'M' | 'Q' | 'H'> = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' };
  const ec = ecMap[ecBits]!;

  const alignTable: Record<number, readonly number[]> = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const markRect = (r0: number, c0: number, h: number, w: number) => {
    for (let r = r0; r < r0 + h; r++) {
      for (let c = c0; c < c0 + w; c++) {
        if (r >= 0 && r < size && c >= 0 && c < size) isFunc[r]![c] = true;
      }
    }
  };
  // Finder + separator + format areas
  markRect(0, 0, 9, 9);
  markRect(0, size - 8, 9, 8);
  markRect(size - 8, 0, 8, 9);
  // Timing patterns
  for (let i = 0; i < size; i++) {
    isFunc[6]![i] = true;
    isFunc[i]![6] = true;
  }
  // Alignment patterns
  const centers = alignTable[version]!;
  for (const cr of centers) {
    for (const cc of centers) {
      if (
        (cr === 6 && cc === 6) ||
        (cr === 6 && cc === size - 7) ||
        (cr === size - 7 && cc === 6)
      ) {
        continue;
      }
      markRect(cr - 2, cc - 2, 5, 5);
    }
  }
  // Version info areas (versions >= 7)
  if (version >= 7) {
    markRect(0, size - 11, 6, 3);
    markRect(size - 11, 0, 3, 6);
  }

  const maskBit = (r: number, c: number): boolean => {
    switch (maskId) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7:
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        throw new Error(`Invalid mask: ${maskId}`);
    }
  };

  const rawBits: number[] = [];
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!isFunc[r]![c]) {
          const dark = matrix[r]![c]!;
          rawBits.push(dark !== maskBit(r, c) ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  const rawBytes: number[] = [];
  for (let i = 0; i + 8 <= rawBits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | rawBits[i + b]!;
    rawBytes.push(byte);
  }

  // ISO 18004 Table 9 data block specs: [g1Count, g1DataLen, g2Count, g2DataLen]
  const blockTable: Record<
    number,
    Record<'L' | 'M' | 'Q' | 'H', [number, number, number, number]>
  > = {
    1: { L: [1, 19, 0, 0], M: [1, 16, 0, 0], Q: [1, 13, 0, 0], H: [1, 9, 0, 0] },
    2: { L: [1, 34, 0, 0], M: [1, 28, 0, 0], Q: [1, 22, 0, 0], H: [1, 16, 0, 0] },
    3: { L: [1, 55, 0, 0], M: [1, 44, 0, 0], Q: [2, 17, 0, 0], H: [2, 13, 0, 0] },
    4: { L: [1, 80, 0, 0], M: [2, 32, 0, 0], Q: [2, 24, 0, 0], H: [4, 9, 0, 0] },
    5: { L: [1, 108, 0, 0], M: [2, 43, 0, 0], Q: [2, 15, 2, 16], H: [2, 11, 2, 12] },
    6: { L: [2, 68, 0, 0], M: [4, 27, 0, 0], Q: [4, 19, 0, 0], H: [4, 15, 0, 0] },
    7: { L: [2, 78, 0, 0], M: [4, 31, 0, 0], Q: [2, 14, 4, 15], H: [4, 13, 1, 14] },
    8: { L: [2, 97, 0, 0], M: [2, 38, 2, 39], Q: [4, 18, 2, 19], H: [4, 14, 2, 15] },
    9: { L: [2, 116, 0, 0], M: [3, 36, 2, 37], Q: [4, 16, 4, 17], H: [4, 12, 4, 13] },
    10: { L: [2, 68, 2, 69], M: [4, 43, 1, 44], Q: [6, 19, 2, 20], H: [6, 15, 2, 16] },
  };
  const [g1Count, g1Len, g2Count, g2Len] = blockTable[version]![ec];
  const blockLengths = [
    ...Array.from({ length: g1Count }, () => g1Len),
    ...Array.from({ length: g2Count }, () => g2Len),
  ];
  const blocks: number[][] = blockLengths.map(() => []);
  const maxLen = Math.max(...blockLengths);
  let pos = 0;
  for (let i = 0; i < maxLen; i++) {
    for (let b = 0; b < blocks.length; b++) {
      if (i < blockLengths[b]!) {
        blocks[b]!.push(rawBytes[pos++]!);
      }
    }
  }
  const dataBytes = blocks.flat();
  const dataBits: number[] = [];
  for (const byte of dataBytes) {
    for (let bit = 7; bit >= 0; bit--) dataBits.push((byte >> bit) & 1);
  }

  let cursor = 0;
  const readBits = (n: number): number => {
    let val = 0;
    for (let i = 0; i < n; i++) val = (val << 1) | (dataBits[cursor++] ?? 0);
    return val;
  };

  const ALPHANUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  const outBytes: number[] = [];
  while (cursor + 4 <= dataBits.length) {
    const mode = readBits(4);
    if (mode === 0) break;
    if (mode === 7) {
      // ECI assignment
      const first = readBits(8);
      if ((first & 0x80) !== 0) {
        readBits((first & 0xc0) === 0x80 ? 8 : 16);
      }
    } else if (mode === 1) {
      // Numeric
      let count = readBits(version <= 9 ? 10 : 12);
      while (count >= 3) {
        const s = String(readBits(10)).padStart(3, '0');
        for (const ch of s) outBytes.push(ch.charCodeAt(0));
        count -= 3;
      }
      if (count === 2) {
        const s = String(readBits(7)).padStart(2, '0');
        for (const ch of s) outBytes.push(ch.charCodeAt(0));
      } else if (count === 1) {
        outBytes.push(String(readBits(4)).charCodeAt(0));
      }
    } else if (mode === 2) {
      // Alphanumeric
      let count = readBits(version <= 9 ? 9 : 11);
      while (count >= 2) {
        const v = readBits(11);
        outBytes.push(ALPHANUM.charCodeAt(Math.floor(v / 45)));
        outBytes.push(ALPHANUM.charCodeAt(v % 45));
        count -= 2;
      }
      if (count === 1) {
        outBytes.push(ALPHANUM.charCodeAt(readBits(6)));
      }
    } else if (mode === 4) {
      // Byte
      const count = readBits(version <= 9 ? 8 : 16);
      for (let i = 0; i < count; i++) outBytes.push(readBits(8));
    } else {
      throw new Error(`Unsupported QR segment mode: ${mode}`);
    }
  }
  return new TextDecoder().decode(new Uint8Array(outBytes));
}

test('QR TOTP local: decodificación real ISO 18004 del SVG renderizado en claro y oscuro sin red externa', async ({
  page,
}) => {
  const expectedUri =
    'otpauth://totp/FCMatch%20Admin:owner%40fcmatch.test?secret=JBSWY3DPEHPK3PXP&issuer=FCMatch%20Admin&algorithm=SHA1&digits=6&period=30';
  const externalHosts: string[] = [];
  let cancelCalled = false;

  page.on('request', (req) => {
    const url = new URL(req.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
      externalHosts.push(url.href);
    }
  });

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
        recentAuthExpiresAt: RECENT(),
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
        recentAuthExpiresAt: RECENT(),
        authMethod: 'totp',
        totpConfigured: true,
        remainingRecoveryCodes: 10,
        capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/totp/setup/start', (route) =>
    route.fulfill({
      json: {
        otpauthUri: expectedUri,
        manualSecret: 'JBSWY3DPEHPK3PXP',
        digits: 6,
        periodSeconds: 30,
        algorithm: 'SHA1',
      },
    }),
  );
  await page.route('**/api/v1/admin/auth/totp/setup/cancel', (route) => {
    cancelCalled = true;
    return route.fulfill({ status: 204 });
  });

  await page.goto('/seguridad');
  await page.getByRole('button', { name: 'Iniciar rotación de TOTP' }).click();
  await expect(
    page.getByRole('img', { name: 'Código QR para configurar tu aplicación autenticadora TOTP' }),
  ).toBeVisible();

  const extractAndCheckQr = async () =>
    page.evaluate(() => {
      const svg = document.querySelector('svg.admin-totp-qr') as SVGSVGElement | null;
      const rect = svg?.querySelector('rect.admin-totp-qr-bg') as SVGRectElement | null;
      const path = svg?.querySelector('path.admin-totp-qr-fg') as SVGPathElement | null;
      const group = svg?.querySelector('g') as SVGGElement | null;
      if (!svg || !rect || !path || !group) throw new Error('QR SVG missing');

      const vb = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
      const total = vb[2]!;
      const transform = group.getAttribute('transform') ?? '';
      const padMatch = /translate\((\d+),(\d+)\)/.exec(transform);
      const pad = padMatch ? Number(padMatch[1]) : 0;
      const size = total - pad * 2;

      const bgColor = getComputedStyle(rect).fill;
      const fgColor = getComputedStyle(path).fill;

      const scale = 4;
      const canvas = document.createElement('canvas');
      canvas.width = total * scale;
      canvas.height = total * scale;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(pad, pad);
      ctx.fillStyle = fgColor;
      ctx.fill(new Path2D(path.getAttribute('d') ?? ''));
      ctx.restore();

      const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const luminanceAt = (mx: number, my: number) => {
        const px = mx * scale + Math.floor(scale / 2);
        const py = my * scale + Math.floor(scale / 2);
        const idx = (py * canvas.width + px) * 4;
        return 0.2126 * img[idx]! + 0.7152 * img[idx + 1]! + 0.0722 * img[idx + 2]!;
      };

      const bgLum = luminanceAt(0, 0);
      let quietZoneClean = true;
      for (let y = 0; y < total; y++) {
        for (let x = 0; x < total; x++) {
          if (x < pad || y < pad || x >= pad + size || y >= pad + size) {
            if (Math.abs(luminanceAt(x, y) - bgLum) > 2) quietZoneClean = false;
          }
        }
      }

      const matrix: boolean[][] = [];
      let minFgLum = 255;
      for (let r = 0; r < size; r++) {
        const row: boolean[] = [];
        for (let c = 0; c < size; c++) {
          const lum = luminanceAt(pad + c, pad + r);
          const dark = lum < 128;
          if (dark && lum < minFgLum) minFgLum = lum;
          row.push(dark);
        }
        matrix.push(row);
      }
      return { pad, size, quietZoneClean, bgLum, minFgLum, matrix };
    });

  // Dark theme verification
  const darkQr = await extractAndCheckQr();
  expect(darkQr.pad).toBeGreaterThanOrEqual(4);
  expect(darkQr.quietZoneClean).toBe(true);
  expect(darkQr.bgLum).toBeGreaterThan(240);
  expect(darkQr.minFgLum).toBeLessThan(40);
  expect(decodeQrMatrix(darkQr.matrix)).toBe(expectedUri);

  // Light theme verification
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const lightQr = await extractAndCheckQr();
  expect(lightQr.quietZoneClean).toBe(true);
  expect(lightQr.bgLum).toBeGreaterThan(240);
  expect(lightQr.minFgLum).toBeLessThan(40);
  expect(decodeQrMatrix(lightQr.matrix)).toBe(expectedUri);

  // Zero external requests for QR generation
  expect(externalHosts).toEqual([]);

  // SEC-08: Cancel rotation calls Backend /totp/setup/cancel
  await page.getByRole('button', { name: 'Cancelar rotación' }).click();
  expect(cancelCalled).toBe(true);
  await expect(page.getByText(/Rotación cancelada en el servidor/i)).toBeVisible();
});

test('Regresión SEC-01, SEC-02, SEC-09 y SEC-11: reauth/logout-all con access vencido, no revocar ante 401/503/422 y multi-pestaña', async ({
  context,
}) => {
  const page = await context.newPage();
  let refreshCount = 0;
  let logoutAllAuthHeader = '';
  let logoutAllMode: 'fail401_generic' | 'fail503' | 'ok' = 'fail401_generic';
  let recentExpires: string | null = null;
  let reauthCount = 0;

  await context.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: FUTURE() } }),
  );
  await context.route('**/api/v1/admin/auth/refresh', (route) => {
    refreshCount++;
    // Issue an access token with expiresIn=5s (< 15s safety margin -> immediately expired in memory!)
    // so reauthenticate() and logout(true) MUST call token() -> /refresh cleanly without deadlocking navigator.locks!
    return route.fulfill({
      json: {
        accessToken: `fresh-access-${refreshCount}-${'x'.repeat(24)}`,
        tokenType: 'Bearer',
        expiresIn: 5,
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: recentExpires,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: FUTURE(),
      },
    });
  });
  await context.route('**/api/v1/admin/auth/session', (route) =>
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
        remainingRecoveryCodes: 9,
        capabilities: ['admin.session.manage', 'admin.security.manage', 'admin.system.read'],
      },
    }),
  );
  await context.route('**/api/v1/admin/auth/reauthenticate', (route) => {
    reauthCount++;
    recentExpires = RECENT();
    return route.fulfill({
      json: {
        accessToken: `reauth-access-${'y'.repeat(24)}`,
        tokenType: 'Bearer',
        expiresIn: 5, // Keep expired in memory to also exercise logout-all refresh path!
        sessionExpiresAt: FUTURE(),
        idleExpiresAt: IDLE(),
        recentAuthExpiresAt: recentExpires,
      },
    });
  });
  await context.route('**/api/v1/admin/auth/change-password', (route) =>
    route.fulfill({
      status: 422,
      json: {
        error: {
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'La contraseña actual no es correcta.',
          details: [],
        },
      },
    }),
  );
  await context.route('**/api/v1/admin/auth/logout-all', (route) => {
    logoutAllAuthHeader = route.request().headers()['authorization'] ?? '';
    if (logoutAllMode === 'fail401_generic') {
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
    if (logoutAllMode === 'fail503') {
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'El servicio no está disponible.',
            details: [],
          },
        },
      });
    }
    return route.fulfill({ status: 204 });
  });

  // Open two tabs on the same origin to test multi-tab BroadcastChannel coordination.
  await page.goto('/seguridad');
  await expect(page.getByRole('heading', { level: 1, name: 'Seguridad' })).toBeVisible();
  const tab2 = await context.newPage();
  await tab2.goto('/inicio');
  await expect(
    tab2.getByRole('heading', { level: 1, name: 'Base administrativa protegida' }),
  ).toBeVisible();

  // SEC-02: Reauthenticate with expired in-memory access token completes cleanly (no navigator.locks deadlock!).
  const beforeReauthRefreshes = refreshCount;
  await page.getByRole('button', { name: 'Confirmar identidad ahora' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirmar identidad reciente' });
  await dialog.getByLabel('Contraseña actual', { exact: true }).fill('OwnerPassword#2026!');
  await dialog.getByLabel('Código TOTP (6 dígitos)', { exact: true }).fill('123456');
  await dialog.getByRole('button', { name: 'Confirmar identidad' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Reautenticación vigente')).toBeVisible();
  expect(reauthCount).toBe(1);
  expect(refreshCount).toBeGreaterThan(beforeReauthRefreshes);

  // SEC-09: Wrong current password returns 422 INVALID_CURRENT_PASSWORD without kicking user or closing tab2!
  const passwordCard = page.getByRole('region', { name: 'Cambiar contraseña' });
  await passwordCard.getByLabel('Contraseña actual', { exact: true }).fill('WrongCurrent#2026!');
  await passwordCard.getByLabel('Nueva contraseña', { exact: true }).fill('NextPassword#2026!');
  await passwordCard
    .getByLabel('Confirmar nueva contraseña', { exact: true })
    .fill('NextPassword#2026!');
  await passwordCard.getByRole('button', { name: 'Actualizar contraseña y cerrar sesión' }).click();
  await expect(passwordCard.getByText('La contraseña actual no es correcta.')).toBeVisible();
  await expect(page).toHaveURL(/\/seguridad$/);
  await expect(tab2).toHaveURL(/\/inicio$/);

  // SEC-01 (shell logout): 503 on /logout MUST NOT redirect or falsely confirm closure!
  await context.route('**/api/v1/admin/auth/logout', (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'El servicio no está disponible.',
          details: [],
        },
      },
    }),
  );
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/seguridad$/);
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(tab2).toHaveURL(/\/inicio$/);

  // SEC-01: logout-all with expired access token MUST refresh first AND carry Authorization: Bearer,
  // and when server returns non-termination 401 ADMIN_UNAUTHENTICATED or 503, MUST NOT claim closed or close tab2!
  const sessionCard = page.getByRole('region', {
    name: 'Sesión única y recuperación excepcional',
  });
  await sessionCard
    .getByRole('button', { name: 'Revocar sesión y cerrar en todas las pestañas' })
    .click();
  await expect.poll(() => logoutAllAuthHeader).toMatch(/^Bearer fresh-access-/);
  await expect(
    sessionCard.getByText('No se pudo autenticar la solicitud administrativa.'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/seguridad$/);
  await expect(tab2).toHaveURL(/\/inicio$/);

  logoutAllMode = 'fail503';
  await sessionCard
    .getByRole('button', { name: 'Revocar sesión y cerrar en todas las pestañas' })
    .click();
  await expect(sessionCard.getByText(/API no disponible temporalmente/i)).toBeVisible();
  await expect(page).toHaveURL(/\/seguridad$/);
  await expect(tab2).toHaveURL(/\/inicio$/);

  // When server confirms 204, BOTH tabs close cleanly via BroadcastChannel!
  logoutAllMode = 'ok';
  await sessionCard
    .getByRole('button', { name: 'Revocar sesión y cerrar en todas las pestañas' })
    .click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByText('Sesión administrativa cerrada.')).toBeVisible();
  await expect(tab2).toHaveURL(/\/iniciar-sesion$/);

  await tab2.close();
  await page.close();
});

test('Regresión SEC-11: sin navigator.locks AdminSession falla cerrado sin enviar /refresh sin coordinación', async ({
  page,
}) => {
  let refreshCalled = false;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'locks', {
      value: undefined,
      configurable: true,
    });
  });
  await page.route('**/api/v1/admin/auth/refresh', (route) => {
    refreshCalled = true;
    return route.fulfill({ status: 500 });
  });

  await page.goto('/inicio');
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  expect(refreshCalled).toBe(false);
  await expect(
    page.getByText('Tu navegador no admite coordinación segura de sesión entre pestañas.'),
  ).toBeVisible();
});
