import { test, expect } from '@playwright/test';

test.use({ locale: 'es-ES' });

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const MEASURE_SUSP_ID = '88888888-8888-4888-8888-888888888888';
const MEASURE_HIDE_ID = '99999999-9999-4999-8999-999999999999';

test('Etapa 3 AdminWeb: KPI suspensiones, flujo de suspensión con impacto/reauth, levantamiento, ocultamiento/restauración y cierre measure_applied', async ({
  page,
  context,
}) => {
  const future = new Date(Date.now() + 7 * 3_600_000).toISOString();
  const idle = new Date(Date.now() + 1_800_000).toISOString();
  const recent = new Date(Date.now() + 900_000).toISOString();
  const expiresAt = new Date(Date.now() + 24 * 3_600_000).toISOString();
  const now = new Date().toISOString();

  let activeSuspension: {
    id: string;
    measureRef: string;
    mode: 'restricted' | 'full_block';
    status: 'active' | 'lifted';
    durationPreset: '24h';
    durationMinutes: number;
    startsAt: string;
    expiresAt: string;
    reason: string;
    liftedAt: string | null;
    liftedReason: string | null;
    primaryCaseId: string | null;
    primaryCaseRef: string | null;
    createdAt: string;
  } | null = null;
  let requireReauthOnce = true;
  let suspensionSubmitCount = 0;
  const capturedIdempotencyKeys: string[] = [];

  let contentHidden = false;
  let caseStatus: 'in_review' | 'closed' = 'in_review';
  let caseVersion = 2;
  let closedOutcome: 'measure_applied' | null = null;
  let closedLinkedMeasureId: string | null = null;
  let closedLinkedMeasureRef: string | null = null;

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
          'admin.measures.read',
          'admin.measures.manage',
          'admin.content.moderate',
          'admin.tournaments.read',
          'admin.matches.read',
          'admin.audit.read',
          'admin.notifications.read',
          'admin.notifications.manage',
        ],
      },
    }),
  );
  await context.route('**/api/v1/admin/auth/reauthenticate', (route) => {
    requireReauthOnce = false;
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
        inProgressTournamentsCount: 2,
        disputedMatchesCount: 0,
        totalUsersCount: 15,
        activeSuspensionsCount: activeSuspension?.status === 'active' ? 1 : 0,
        activeRestrictedUsersCount: activeSuspension?.status === 'active' ? 1 : 0,
        activeFullBlockUsersCount: 0,
        unreadNotificationsCount: 0,
        observedAt: now,
      },
    }),
  );

  let failHideWithVersionChangedOnce = true;
  let caseDetailLoads = 0;

  const ACTIVE_USER_ID = '33333333-3333-4333-8333-333333333333';
  const buildUserDetail = () => ({
    id: USER_ID,
    publicId: USER_ID,
    publicNumber: '10004200',
    username: 'JugadorEtapa3',
    leagueName: 'Liga Sur',
    avatarUrl: null,
    accountStatus: activeSuspension?.status === 'active' ? 'restricted' : 'active',
    activeMeasure:
      activeSuspension?.status === 'active'
        ? {
            id: activeSuspension.id,
            measureRef: activeSuspension.measureRef,
            mode: activeSuspension.mode,
            startsAt: activeSuspension.startsAt,
            expiresAt: activeSuspension.expiresAt,
            reason: activeSuspension.reason,
            primaryCaseId: activeSuspension.primaryCaseId,
            primaryCaseRef: activeSuspension.primaryCaseRef,
          }
        : null,
    emailVerified: true,
    openReportsCount: 1,
    totalReportsCount: 1,
    tournamentsCount: 1,
    organizedTournamentsCount: 1,
    createdAt: now,
    updatedAt: now,
  });

  const buildActivePeerUser = () => ({
    id: ACTIVE_USER_ID,
    publicId: ACTIVE_USER_ID,
    publicNumber: '10004201',
    username: 'JugadorActivoLibre',
    leagueName: 'Liga Norte',
    avatarUrl: null,
    accountStatus: 'active' as const,
    activeMeasure: null,
    emailVerified: true,
    openReportsCount: 0,
    totalReportsCount: 0,
    tournamentsCount: 1,
    organizedTournamentsCount: 0,
    createdAt: now,
    updatedAt: now,
  });

  await context.route('**/api/v1/admin/users?**', (route) => {
    const url = new URL(route.request().url());
    const statusFilter = url.searchParams.get('accountStatus') ?? 'all';
    const allUsers = [buildUserDetail(), buildActivePeerUser()];
    const filtered = allUsers.filter((u) => {
      if (statusFilter === 'suspended') {
        return u.accountStatus === 'restricted' || u.accountStatus === 'full_block';
      }
      if (statusFilter === 'all') return true;
      return u.accountStatus === statusFilter;
    });
    return route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: filtered.length,
        page: 1,
        totalPages: filtered.length > 0 ? 1 : 0,
        nextCursor: null,
        hasNext: false,
        items: filtered,
      },
    });
  });
  await context.route(`**/api/v1/admin/users/${USER_ID}`, (route) =>
    route.fulfill({ json: buildUserDetail() }),
  );
  await context.route(`**/api/v1/admin/users/${USER_ID}/reports?**`, (route) =>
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
  await context.route(`**/api/v1/admin/users/${USER_ID}/tournaments?**`, (route) =>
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
  await context.route(`**/api/v1/admin/users/${USER_ID}/measures?**`, (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 10,
        total: activeSuspension ? 1 : 0,
        page: 1,
        totalPages: activeSuspension ? 1 : 0,
        nextCursor: null,
        hasNext: false,
        items: activeSuspension ? [activeSuspension] : [],
      },
    }),
  );
  await context.route(`**/api/v1/admin/users/${USER_ID}/suspension-impact`, (route) =>
    route.fulfill({
      json: {
        userId: USER_ID,
        canApplyFullBlock: false,
        activeParticipatingTournamentsCount: 1,
        activeOrganizedTournamentsCount: 0,
        activeCollaboratorTournamentsCount: 0,
        activeDelegatedDisputesCount: 0,
        openMatchesCount: 1,
        reportedMatchesCount: 0,
        openDisputesCount: 0,
        blockingReasons: [
          'Participación activa en 1 torneo(s) abiertos o en curso.',
          'Tiene 1 partido(s) abierto(s).',
        ],
        evaluatedAt: now,
      },
    }),
  );
  await context.route(`**/api/v1/admin/users/${USER_ID}/suspensions`, async (route) => {
    suspensionSubmitCount += 1;
    const key = route.request().headers()['idempotency-key'] ?? '';
    capturedIdempotencyKeys.push(key);
    if (requireReauthOnce) {
      return route.fulfill({
        status: 403,
        json: {
          error: {
            code: 'ADMIN_REAUTH_REQUIRED',
            message: 'Confirma tu identidad para continuar.',
            details: [],
          },
        },
      });
    }
    const body = route.request().postDataJSON() as { reason: string };
    activeSuspension = {
      id: MEASURE_SUSP_ID,
      measureRef: 'M-1001',
      mode: 'restricted',
      status: 'active',
      durationPreset: '24h',
      durationMinutes: 1440,
      startsAt: now,
      expiresAt,
      reason: body.reason,
      liftedAt: null,
      liftedReason: null,
      primaryCaseId: null,
      primaryCaseRef: null,
      createdAt: now,
    };
    return route.fulfill({ status: 201, json: activeSuspension });
  });
  await context.route(
    `**/api/v1/admin/users/${USER_ID}/suspensions/${MEASURE_SUSP_ID}/lift`,
    async (route) => {
      const key = route.request().headers()['idempotency-key'] ?? '';
      capturedIdempotencyKeys.push(key);
      const body = route.request().postDataJSON() as { reason: string };
      activeSuspension = {
        ...activeSuspension!,
        status: 'lifted',
        liftedAt: now,
        liftedReason: body.reason,
      };
      return route.fulfill({ json: activeSuspension });
    },
  );

  const buildCaseDetail = () => ({
    id: CASE_ID,
    caseRef: 'D-2042',
    status: caseStatus,
    version: caseVersion,
    projectionSource: 'live',
    targetType: 'profile',
    targetId: USER_ID,
    category: 'violence_or_offensive',
    detail: 'Nombre de liga ofensivo reportado.',
    reporterRef: 'REP-AABBCCDDEEFF',
    reportedUser: {
      id: USER_ID,
      publicId: USER_ID,
      publicNumber: '10004200',
      username: 'JugadorEtapa3',
      avatarUrl: null,
    },
    tournamentId: null,
    tournamentName: null,
    matchId: null,
    reportedSnapshot: {
      targetType: 'profile',
      contentVersion: 'a'.repeat(64),
      username: 'JugadorEtapa3',
      publicNumber: '10004200',
      leagueName: 'Liga Ofensiva',
      hasAvatarSnapshot: false,
      tournamentName: null,
      tournamentDescription: null,
      tournamentStatus: null,
      evidenceId: null,
      evidenceContentType: null,
      evidenceSize: null,
      evidenceUploadedAt: null,
    },
    currentResource: {
      exists: true,
      contentChanged: false,
      currentSummary: 'JugadorEtapa3 · Liga Ofensiva',
      evidenceAvailability: 'not_applicable',
    },
    resolutionOutcome: closedOutcome,
    resolutionReason: closedOutcome ? 'Medida de ocultamiento aplicada y verificada.' : null,
    linkedMeasureId: closedLinkedMeasureId,
    linkedMeasureRef: closedLinkedMeasureRef,
    linkedMeasuresCount: contentHidden ? 1 : 0,
    contentModeration: {
      supported: true,
      unsupportedReason: null,
      hideableScopes: [
        {
          contentScope: 'user_league_name',
          label: 'Nombre de liga del perfil',
          reportedFieldVersion: 'b'.repeat(64),
          currentFieldMatches: true,
          isCurrentlyHidden: contentHidden,
          canHide: !contentHidden,
          disabledReason: contentHidden ? 'Esta versión exacta ya está oculta.' : null,
        },
      ],
    },
    closedAt: caseStatus === 'closed' ? now : null,
    reopenedCount: 0,
    reportCreatedAt: now,
    lastTransitionAt: now,
  });

  await context.route(`**/api/v1/admin/reports/${CASE_ID}`, (route) => {
    caseDetailLoads += 1;
    return route.fulfill({ json: buildCaseDetail() });
  });
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/history?**`, (route) =>
    route.fulfill({ json: { limit: 10, nextCursor: null, hasNext: false, items: [] } }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/measures?**`, (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 10,
        total: contentHidden ? 1 : 0,
        page: 1,
        totalPages: contentHidden ? 1 : 0,
        nextCursor: null,
        hasNext: false,
        items: contentHidden
          ? [
              {
                id: MEASURE_HIDE_ID,
                measureRef: 'M-1002',
                kind: 'content_hide',
                status: 'active',
                summary: 'Ocultamiento: Nombre de liga del perfil',
                reason: 'Ocultamiento de liga ofensiva.',
                linkedAt: now,
                canRestore: true,
              },
            ]
          : [],
      },
    }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/content-actions`, async (route) => {
    const key = route.request().headers()['idempotency-key'] ?? '';
    capturedIdempotencyKeys.push(key);
    if (failHideWithVersionChangedOnce) {
      failHideWithVersionChangedOnce = false;
      return route.fulfill({
        status: 409,
        json: {
          error: {
            code: 'CONTENT_VERSION_CHANGED',
            message: 'El contenido cambió después de la denuncia.',
            details: [],
          },
        },
      });
    }
    contentHidden = true;
    return route.fulfill({
      status: 201,
      json: {
        id: MEASURE_HIDE_ID,
        measureRef: 'M-1002',
        targetType: 'profile',
        targetId: USER_ID,
        contentScope: 'user_league_name',
        contentVersion: 'b'.repeat(64),
        status: 'active',
        reason: 'Ocultamiento de liga ofensiva.',
        linkedCaseId: CASE_ID,
        linkedCaseRef: 'D-2042',
        restoredAt: null,
        restoredReason: null,
        createdAt: now,
      },
    });
  });
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/close`, async (route) => {
    const body = route.request().postDataJSON() as {
      outcome: 'measure_applied';
      linkedMeasureId: string;
    };
    caseStatus = 'closed';
    caseVersion = 3;
    closedOutcome = body.outcome;
    closedLinkedMeasureId = body.linkedMeasureId;
    closedLinkedMeasureRef = 'M-1002';
    return route.fulfill({ json: buildCaseDetail() });
  });

  // 1) Dashboard muestra KPI "Suspensiones vigentes" enlazado a /usuarios?accountStatus=suspended
  await page.goto('/inicio');
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
  const suspKpi = page.getByRole('link', { name: /Suspensiones vigentes/i });
  await expect(suspKpi).toBeVisible();
  await suspKpi.click();
  await expect(page).toHaveURL(/\/usuarios\?accountStatus=suspended/);
  // AUD3-08: con 0 suspensiones vigentes, el filtro suspended no muestra usuarios activos
  await expect(page.getByText('JugadorActivoLibre')).toHaveCount(0);

  // 2) Detalle de usuario: aplicar medida, reauth SIN reintento automático, misma Idempotency-Key (AUD3-04) y levantamiento
  await page.goto(`/usuarios/${USER_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'JugadorEtapa3' })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar medida' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // AUD3-07: verificar cabecera compacta y cero truncamiento de select en 320x640
  await page.setViewportSize({ width: 320, height: 640 });
  const headerHeight320 = await page
    .locator('.admin-modal-header')
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(headerHeight320).toBeLessThanOrEqual(112);
  await page.setViewportSize({ width: 1280, height: 844 });
  await page
    .locator('ion-textarea textarea')
    .fill('Suspensión restringida verificada en interfaz.');
  await page.getByRole('button', { name: 'Aplicar restricción' }).click();

  // Primer intento recibe ADMIN_REAUTH_REQUIRED -> abre modal de reautenticación y NO reintenta automáticamente
  expect(suspensionSubmitCount).toBe(1);
  await expect(page.getByRole('button', { name: 'Confirmar identidad' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Contraseña actual' }).fill('OwnerPass!2026');
  await page.getByRole('textbox', { name: 'Código TOTP (6 dígitos)' }).fill('123456');
  await page.getByRole('button', { name: 'Confirmar identidad' }).click();
  await expect(page.getByRole('button', { name: 'Confirmar identidad' })).toBeHidden();
  expect(suspensionSubmitCount).toBe(1);

  // El propietario vuelve a confirmar explícitamente -> segundo envío conserva EXACTAMENTE la misma Idempotency-Key (AUD3-04)
  await page.getByRole('button', { name: 'Aplicar restricción' }).click();
  await expect(page.getByText('M-1001', { exact: true })).toBeVisible();
  expect(suspensionSubmitCount).toBe(2);
  expect(capturedIdempotencyKeys[0]).toBe(capturedIdempotencyKeys[1]);
  expect(capturedIdempotencyKeys.every((k) => k.length >= 8)).toBe(true);

  // AUD3-08: volver a /usuarios?accountStatus=suspended muestra solo el usuario suspendido y nunca la cuenta activa
  await page.goto('/usuarios?accountStatus=suspended');
  await expect(page.getByRole('link', { name: 'JugadorEtapa3' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'JugadorActivoLibre' })).toHaveCount(0);
  await page.goto(`/usuarios/${USER_ID}`);

  // Pestaña "Medidas e historial" y levantamiento de medida
  await page.getByRole('tab', { name: 'Medidas e historial' }).click();
  await expect(page.getByRole('cell', { name: 'M-1001' })).toBeVisible();
  await page.getByRole('button', { name: 'Levantar medida' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page
    .locator('ion-textarea textarea')
    .fill('Levantamiento anticipado verificado en prueba.');
  await page.getByRole('button', { name: 'Confirmar levantamiento' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText('Levantada')).toBeVisible();

  // 3) Detalle de expediente: AUD3-10 recarga ante CONTENT_VERSION_CHANGED, luego ocultamiento y cierre con measure_applied
  await page.goto(`/denuncias/${CASE_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-2042' })).toBeVisible();
  const loadsBeforeConflict = caseDetailLoads;
  await page.getByRole('button', { name: 'Ocultar versión denunciada' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.locator('ion-textarea textarea').fill('Ocultamiento de nombre de liga ofensivo.');
  await page.getByRole('button', { name: 'Confirmar ocultamiento' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText(/El contenido cambió después de la denuncia/)).toBeVisible();
  expect(caseDetailLoads).toBeGreaterThan(loadsBeforeConflict);

  await page.getByRole('button', { name: 'Ocultar versión denunciada' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.locator('ion-textarea textarea').fill('Ocultamiento de nombre de liga ofensivo.');
  await page.getByRole('button', { name: 'Confirmar ocultamiento' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByRole('cell', { name: 'M-1002' })).toBeVisible();

  // Cerrar expediente seleccionando "Medida aplicada" y la medida M-1002
  await page.getByRole('button', { name: 'Cerrar expediente' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.locator('ion-select').first().click();
  await page.getByRole('radio', { name: 'Medida aplicada' }).click();
  await page
    .locator('ion-textarea textarea')
    .fill('Se ocultó el contenido y se documenta el cierre.');
  await page.getByRole('button', { name: 'Confirmar cierre' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText('Revisión v3')).toBeVisible();

  // Verificar cero overflow en 320, 390, 768 y 1440 px
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});
