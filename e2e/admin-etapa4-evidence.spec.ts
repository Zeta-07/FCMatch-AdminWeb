import { test, expect } from '@playwright/test';
import type { BrowserContext, Route } from '@playwright/test';

test.use({ locale: 'es-ES' });

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const EVIDENCE_ID = '77777777-7777-4777-8777-777777777777';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const E2E_PORT = process.env['FCMATCH_E2E_PORT'] ?? '4300';
const MOCK_IMAGE_URL = `http://localhost:${E2E_PORT}/mock-evidence.png`;
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

type DetailMode = 'available' | 'legacy' | 'text' | 'old_backend' | 'partial_backend' | 'pending';

interface MockState {
  mode: DetailMode;
  evidenceError: boolean;
  evidenceAvailable: boolean;
  requireReauth: boolean;
  accessCalls: number;
  accessTtlMs: number;
  accessTtlSeconds?: number;
  reauthCalls: number;
}

async function installRoutes(context: BrowserContext, state: MockState) {
  const future = new Date(Date.now() + 7 * 3_600_000).toISOString();
  const idle = new Date(Date.now() + 1_800_000).toISOString();
  const recent = new Date(Date.now() + 900_000).toISOString();
  const now = new Date().toISOString();

  await context.route('**/mock-evidence.png', (route: Route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1X1 }),
  );
  await context.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { status: 'ok', service: 'fcmatch-api', database: 'connected' } }),
  );
  await context.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'c'.repeat(43), csrfExpiresAt: future } }),
  );
  await context.route('**/api/v1/admin/auth/refresh', (route) =>
    route.fulfill({
      json: {
        accessToken: 'a'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: future,
        idleExpiresAt: idle,
        recentAuthExpiresAt: recent,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: future,
      },
    }),
  );
  await context.route('**/api/v1/admin/auth/session', (route) =>
    route.fulfill({
      json: {
        admin: {
          id: '00000000-0000-4000-8000-000000000001',
          displayName: 'Propietario FCMatch',
          role: 'platform_owner',
        },
        sessionExpiresAt: future,
        idleExpiresAt: idle,
        recentAuthExpiresAt: recent,
        authMethod: 'totp',
        totpConfigured: true,
        remainingRecoveryCodes: 10,
        capabilities: [
          'admin.session.manage',
          'admin.security.manage',
          'admin.system.read',
          'admin.dashboard.read',
          'admin.reports.read',
          'admin.reports.review',
          'admin.users.read',
          'admin.tournaments.read',
          'admin.matches.read',
          'admin.audit.read',
          'admin.notifications.read',
          'admin.notifications.manage',
          'admin.evidence.access',
        ],
      },
    }),
  );
  await context.route('**/api/v1/admin/auth/reauthenticate', (route) => {
    state.reauthCalls += 1;
    return route.fulfill({
      json: {
        accessToken: 'b'.repeat(40),
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: future,
        idleExpiresAt: idle,
        recentAuthExpiresAt: recent,
        csrfToken: 'c'.repeat(43),
        csrfExpiresAt: future,
      },
    });
  });
  await context.route('**/api/v1/admin/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount: 0, latestSeq: 1 } }),
  );
  await context.route('**/api/v1/admin/dashboard', (route) =>
    route.fulfill({
      json: {
        openReportsCount: 1,
        receivedReportsCount: 0,
        inReviewReportsCount: 1,
        inProgressTournamentsCount: 0,
        disputedMatchesCount: 0,
        totalUsersCount: 1,
        activeSuspensionsCount: 0,
        activeRestrictedUsersCount: 0,
        activeFullBlockUsersCount: 0,
        unreadNotificationsCount: 0,
        observedAt: now,
      },
    }),
  );

  const buildDetail = () => {
    const targetType =
      state.mode === 'text'
        ? 'tournament_name'
        : state.mode === 'old_backend'
          ? 'avatar'
          : 'avatar';
    const retainedEvidence =
      state.mode === 'available' || state.mode === 'pending' || state.mode === 'partial_backend'
        ? {
            state: state.mode === 'pending' ? 'pending' : 'available',
            canView: state.mode !== 'pending',
          }
        : state.mode === 'legacy'
          ? { state: 'not_retained', canView: false }
          : state.mode === 'text'
            ? null
            : undefined;
    const detail: Record<string, unknown> = {
      id: CASE_ID,
      caseRef: 'D-4042',
      status: 'in_review',
      version: 2,
      projectionSource: 'live',
      targetType,
      targetId: USER_ID,
      category: 'spam_or_other',
      detail: 'Detalle sintético de prueba.',
      reporterRef: 'REP-prueba',
      reportedUser: {
        id: USER_ID,
        publicId: USER_ID,
        publicNumber: '10004200',
        username: 'JugadorEvidencia',
        avatarUrl: null,
      },
      tournamentId: null,
      tournamentName: null,
      matchId: null,
      reportedSnapshot: {
        targetType,
        contentVersion: 'a'.repeat(64),
        username: 'JugadorEvidencia',
        publicNumber: '10004200',
        leagueName: null,
        hasAvatarSnapshot: true,
        tournamentName: null,
        tournamentDescription: null,
        tournamentStatus: null,
        evidenceId: null,
        evidenceContentType: 'image/webp',
        evidenceSize: 1024,
        evidenceUploadedAt: now,
      },
      currentResource: {
        exists: true,
        contentChanged: false,
        currentSummary: 'Avatar activo configurado',
        evidenceAvailability: 'not_applicable',
      },
      resolutionOutcome: null,
      resolutionReason: null,
      linkedMeasureId: null,
      linkedMeasureRef: null,
      linkedMeasuresCount: 0,
      contentModeration: {
        supported: true,
        unsupportedReason: null,
        hideableScopes: [],
        activeHides: [],
      },
      closedAt: null,
      reopenedCount: 0,
      reportCreatedAt: now,
      lastTransitionAt: now,
    };
    if (retainedEvidence !== undefined) detail['retainedEvidence'] = retainedEvidence;
    return detail;
  };

  await context.route(`**/api/v1/admin/reports/${CASE_ID}`, (route) =>
    route.fulfill({ json: buildDetail() }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/history?**`, (route) =>
    route.fulfill({ json: { limit: 10, nextCursor: null, hasNext: false, items: [] } }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/measures?**`, (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 10,
        total: 0,
        page: 1,
        totalPages: 0,
        nextCursor: null,
        hasNext: false,
        items: [],
      },
    }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/evidences?**`, (route) => {
    if (state.mode === 'old_backend' || state.mode === 'partial_backend') {
      return route.fulfill({
        status: 404,
        json: { error: { code: 'NOT_FOUND', message: 'Recurso no encontrado.', details: [] } },
      });
    }
    if (state.evidenceError) {
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'El servicio no está disponible. Inténtalo más tarde.',
            details: [],
          },
        },
      });
    }
    const items =
      state.mode === 'available' || state.mode === 'pending'
        ? [
            {
              id: EVIDENCE_ID,
              kind: 'avatar',
              state: state.mode === 'available' ? 'available' : 'pending',
              createdAt: now,
              retentionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
              contentType: 'image/webp',
              sizeBytes: 1024,
              canAccess: state.mode === 'available',
            },
          ]
        : [];
    return route.fulfill({
      json: {
        mode: 'page',
        limit: 10,
        total: items.length,
        page: 1,
        totalPages: items.length > 0 ? 1 : 0,
        nextCursor: null,
        hasNext: false,
        items,
      },
    });
  });
  await context.route(
    `**/api/v1/admin/reports/${CASE_ID}/evidences/${EVIDENCE_ID}/access`,
    (route) => {
      state.accessCalls += 1;
      if (state.requireReauth) {
        state.requireReauth = false;
        return route.fulfill({
          status: 403,
          json: {
            error: {
              code: 'ADMIN_REAUTH_REQUIRED',
              message:
                'Se requiere reautenticación reciente para completar esta operación sensible.',
              details: [{ maxAgeSeconds: 900, reauthRequired: true }],
            },
          },
        });
      }
      return route.fulfill({
        json: {
          url: MOCK_IMAGE_URL,
          expiresAt: new Date(Date.now() + state.accessTtlMs).toISOString(),
          ...(state.accessTtlSeconds !== undefined ? { ttlSeconds: state.accessTtlSeconds } : {}),
        },
      });
    },
  );
  await context.route('**/api/v1/admin/audit?**', (route) =>
    route.fulfill({
      json: {
        limit: 20,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: '99999999-9999-4999-8999-999999999999',
            occurredAt: now,
            actorType: 'owner',
            actorAdminId: '00000000-0000-4000-8000-000000000001',
            action: 'admin_evidence_access_granted',
            resourceType: 'retained_evidence',
            resourceId: EVIDENCE_ID,
            caseId: CASE_ID,
            caseRef: 'D-4042',
            outcome: 'success',
            reason: null,
            correlationId: '88888888-8888-4888-8888-888888888888',
            metadata: { evidenceKind: 'avatar', ttlSeconds: 60 },
          },
        ],
      },
    }),
  );
}

test('Etapa 4 AdminWeb: evidencia disponible, reautenticación explícita, visor temporal, expiración y Auditoría', async ({
  page,
  context,
}) => {
  const state: MockState = {
    mode: 'available',
    evidenceError: false,
    evidenceAvailable: true,
    requireReauth: true,
    accessCalls: 0,
    accessTtlMs: 60_000,
    reauthCalls: 0,
  };
  await installRoutes(context, state);

  await page.goto(`/denuncias/${CASE_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();
  const evidenceCard = page.locator('.admin-evidence-card');
  await expect(evidenceCard.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
  await expect(evidenceCard.getByText('Disponible', { exact: true })).toBeVisible();
  await expect(evidenceCard.getByText('image/webp')).toBeVisible();
  const viewButton = evidenceCard.getByRole('button', { name: 'Ver imagen', exact: true });
  await expect(viewButton).toBeVisible();
  await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);

  // Primer clic: backend exige step-up; no se abre el visor ni se reintenta automáticamente.
  await viewButton.click();
  await expect(page.getByRole('button', { name: 'Confirmar identidad' })).toBeVisible();
  expect(state.accessCalls).toBe(1);
  await page.getByRole('textbox', { name: 'Contraseña actual' }).fill('OwnerPass!2026');
  await page.getByRole('textbox', { name: 'Código TOTP (6 dígitos)' }).fill('123456');
  await page.getByRole('button', { name: 'Confirmar identidad' }).click();
  await expect(page.getByRole('button', { name: 'Confirmar identidad' })).toBeHidden();
  expect(state.reauthCalls).toBe(1);
  expect(state.accessCalls).toBe(1);
  await expect(
    page.getByText('Identidad confirmada. Pulsa de nuevo «Ver imagen» para continuar.'),
  ).toBeVisible();
  await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);

  // Segundo clic explícito: concede URL temporal y abre el visor con imagen completa.
  await viewButton.click();
  expect(state.accessCalls).toBe(2);
  const dialog = page.getByRole('dialog', { name: /Evidencia denunciada/ });
  await expect(dialog).toBeVisible();
  const img = dialog.locator('img.admin-evidence-image');
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('alt', /Avatar denunciado/);
  await expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  await expect
    .poll(() => img.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  // Cierre: limpia URL/imagen/overlay y restaura foco.
  await dialog.getByRole('button', { name: 'Cerrar vista de imagen' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
  await expect(page.locator('[src*="mock-evidence"]')).toHaveCount(0);
  await expect(evidenceCard.getByRole('heading', { name: 'Evidencia denunciada' })).toBeFocused();

  // Expiración del permiso: cierra el visor y conserva el contexto del expediente.
  state.accessTtlMs = 1_200;
  await viewButton.click();
  await expect(dialog).toBeVisible();
  await expect(
    page.getByText(
      'La autorización temporal expiró. Vuelve a solicitar «Ver imagen» si lo necesitas.',
    ),
  ).toBeVisible({ timeout: 4000 });
  await expect(dialog).toBeHidden();
  await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
  await expect(page.locator('[src*="mock-evidence"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();

  // Ambos temas y anchos sin desbordamiento horizontal.
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(evidenceCard.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
  await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Auditoría: el evento nuevo se traduce sin enlaces ni contenido.
  await page.goto('/auditoria');
  await expect(
    page.getByRole('cell', { name: 'Acceso a evidencia retenida concedido' }),
  ).toBeVisible();
  await expect(page.getByRole('cell', { name: /Evidencia retenida · D-4042/ })).toBeVisible();
  const auditText = await page.locator('body').innerText();
  expect(auditText).not.toContain('mock-evidence.png');
  expect(auditText).not.toContain('X-Amz');
});

test('Etapa 4 AdminWeb: legado, expediente textual, error con reintento y backend previo sin ruta', async ({
  page,
  context,
}) => {
  const state: MockState = {
    mode: 'legacy',
    evidenceError: false,
    evidenceAvailable: true,
    requireReauth: false,
    accessCalls: 0,
    accessTtlMs: 60_000,
    reauthCalls: 0,
  };
  await installRoutes(context, state);

  // Legado de imagen sin copia: muestra estado sin acción.
  await page.goto(`/denuncias/${CASE_ID}`);
  await expect(page.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
  await expect(page.getByText('No se pudo conservar', { exact: true })).toBeVisible();
  await expect(page.getByText(/Se conservan únicamente los metadatos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver imagen' })).toHaveCount(0);

  // Expediente textual: sin tarjeta de evidencia y lista vacía.
  state.mode = 'text';
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Evidencia denunciada' })).toHaveCount(0);
  await expect(page.getByText('Ver imagen', { exact: true })).toHaveCount(0);

  // Error del subrecurso: conserva el contexto del expediente y permite reintentar.
  state.mode = 'pending';
  state.evidenceError = true;
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('API no disponible temporalmente');
  state.evidenceError = false;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('Conservación pendiente', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ver imagen' })).toHaveCount(0);

  // Backend previo sin ruta ni proyección: degrada el bloque sin afectar el expediente.
  state.mode = 'old_backend';
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Evidencia denunciada' })).toHaveCount(0);
  await expect(page.getByText('JugadorEvidencia').first()).toBeVisible();

  // AUD4-09: Backend parcialmente desplegado (retainedEvidence presente pero GET /evidences -> 404).
  state.mode = 'partial_backend';
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Evidencia denunciada' })).toHaveCount(0);
});

test('Etapa 4 AdminWeb AUD4-07/AUD4-R3/visual: CSP efectiva, reloj desfasado y ajustes móviles 320px', async ({
  page,
  context,
}) => {
  const state: MockState = {
    mode: 'available',
    evidenceError: false,
    evidenceAvailable: true,
    requireReauth: false,
    accessCalls: 0,
    // Simula desfase negativo de reloj (+10 min en expiresAt), acotado por ttlSeconds=1 (AUD4-R3).
    accessTtlMs: 600_000,
    accessTtlSeconds: 1,
    reauthCalls: 0,
  };
  await installRoutes(context, state);

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/denuncias/${CASE_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4042' })).toBeVisible();

  // AUD4-07: CSP efectiva en documento y referrer no-referrer, sin comodines ni unsafe-eval.
  const cspMeta = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(cspMeta).toBeTruthy();
  expect(cspMeta).not.toContain('*');
  expect(cspMeta).not.toContain('unsafe-eval');
  expect(cspMeta).toContain("script-src 'self'");
  expect(cspMeta).toContain("object-src 'none'");
  const referrerMeta = await page.locator('meta[name="referrer"]').getAttribute('content');
  expect(referrerMeta).toBe('no-referrer');

  // Comprueba bloqueo real por navegador de un origen de imagen externo no autorizado.
  const blockedDirective = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const timer = setTimeout(() => resolve('not-blocked'), 2000);
        document.addEventListener(
          'securitypolicyviolation',
          (event) => {
            clearTimeout(timer);
            resolve(event.effectiveDirective);
          },
          { once: true },
        );
        const probe = document.createElement('img');
        probe.src = 'https://untrusted.example/probe.png';
        document.body.appendChild(probe);
        setTimeout(() => probe.remove(), 300);
      }),
  );
  expect(blockedDirective).toBe('img-src');

  // Ajuste visual móvil 1: tarjeta de evidencia compacta en 320px (sin flex-basis vertical de 256px).
  const rowBox = await page.locator('.admin-evidence-row').boundingBox();
  const infoBox = await page.locator('.admin-evidence-info').boundingBox();
  const actionsBox = await page.locator('.admin-evidence-actions').boundingBox();
  expect(rowBox && infoBox && actionsBox).toBeTruthy();
  expect(infoBox!.height).toBeLessThan(180);
  expect(actionsBox!.y - (infoBox!.y + infoBox!.height)).toBeLessThanOrEqual(20);
  expect(rowBox!.height).toBeLessThan(260);

  // AUD4-R3: el visor cierra ~1s por ttlSeconds=1 aunque expiresAt marque +10 min.
  await page.getByRole('button', { name: 'Ver imagen', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: /Evidencia denunciada/ });
  await expect(dialog).toBeVisible();
  await expect(
    page.getByText(
      'La autorización temporal expiró. Vuelve a solicitar «Ver imagen» si lo necesitas.',
    ),
  ).toBeVisible({ timeout: 4000 });
  await expect(dialog).toBeHidden();

  // Ajuste visual móvil 2: en Auditoría a 320px sin overflow horizontal y con identificador legible.
  await context.route('**/api/v1/admin/audit/99999999-9999-4999-8999-999999999999', (route) =>
    route.fulfill({
      json: {
        id: '99999999-9999-4999-8999-999999999999',
        occurredAt: new Date().toISOString(),
        actorType: 'owner',
        actorAdminId: '00000000-0000-4000-8000-000000000001',
        action: 'admin_evidence_access_granted',
        resourceType: 'retained_evidence',
        resourceId: EVIDENCE_ID,
        caseId: CASE_ID,
        caseRef: 'D-4042',
        outcome: 'success',
        reason: null,
        correlationId: '88888888-8888-4888-8888-888888888888',
        metadata: { evidenceKind: 'avatar', ttlSeconds: 60 },
      },
    }),
  );
  await page.goto('/auditoria');
  await page.getByRole('button', { name: 'Ver detalle' }).first().click();
  await page.locator('.admin-audit-detail-card summary').click();
  const actionCode = page.locator('.admin-audit-detail-card .admin-details dd', {
    hasText: 'admin_evidence_access_granted',
  });
  await expect(actionCode).toBeVisible();
  const metrics = await actionCode.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const card = el.closest('.admin-audit-detail-card');
    const cardRect = card?.getBoundingClientRect();
    const fontSize = Number.parseFloat(style.fontSize);
    const parsedLineHeight = Number.parseFloat(style.lineHeight);
    const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : fontSize * 1.35;
    return {
      text: (el.textContent ?? '').trim(),
      fontSize,
      lineHeight,
      height: rect.height,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      clippedX:
        el.scrollWidth > el.clientWidth + 1 || (cardRect ? rect.right > cardRect.right + 1 : false),
    };
  });
  expect(metrics.text).toBe('admin_evidence_access_granted');
  expect(metrics.overflowX).toBe(false);
  expect(metrics.clippedX).toBe(false);
  expect(metrics.fontSize).toBeGreaterThanOrEqual(12);
  expect(metrics.fontSize).toBeLessThanOrEqual(14.5);
  expect(metrics.height).toBeLessThanOrEqual(metrics.lineHeight * 2.15);
});
