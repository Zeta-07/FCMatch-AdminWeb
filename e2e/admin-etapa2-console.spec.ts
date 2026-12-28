import { test, expect } from '@playwright/test';

test.use({ locale: 'es-ES' });

const CASE_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const TOURNAMENT_ID = '33333333-3333-4333-8333-333333333333';
const MATCH_ID = '44444444-4444-4444-8444-444444444444';
const NOTIF_ID = '55555555-5555-4555-8555-555555555555';
const AUDIT_ID = '66666666-6666-4666-8666-666666666666';

test('Etapa 2: barra lateral Stitch, tablero enlazado, expedientes, solo lectura, auditoría, notificaciones y ambos temas', async ({
  page,
  context,
}) => {
  const future = new Date(Date.now() + 7 * 3_600_000).toISOString();
  const idle = new Date(Date.now() + 1_800_000).toISOString();
  const recent = new Date(Date.now() + 900_000).toISOString();
  const now = new Date().toISOString();

  let caseStatus: 'received' | 'in_review' | 'closed' = 'received';
  let caseVersion = 1;
  let resolutionOutcome: 'no_action' | 'insufficient_evidence' | null = null;
  let resolutionReason: string | null = null;
  let reopenedCount = 0;
  let unreadCount = 2;
  const latestSeq = 2;
  let lastReadAllSeq: number | null = null;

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
          'admin.users.suspend',
          'admin.content.moderate',
        ],
      },
    }),
  );

  await context.route('**/api/v1/admin/dashboard', (route) =>
    route.fulfill({
      json: {
        openReportsCount: 3,
        receivedReportsCount: 2,
        inReviewReportsCount: 1,
        inProgressTournamentsCount: 4,
        disputedMatchesCount: 1,
        totalUsersCount: 28,
        activeSuspensionsCount: 0,
        activeRestrictedUsersCount: 0,
        activeFullBlockUsersCount: 0,
        unreadNotificationsCount: unreadCount,
        observedAt: now,
      },
    }),
  );

  await context.route('**/api/v1/admin/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount, latestSeq } }),
  );

  await context.route('**/api/v1/admin/notifications?**', (route) =>
    route.fulfill({
      json: {
        limit: 20,
        unreadCount,
        latestSeq,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: NOTIF_ID,
            seq: 2,
            type: 'safety_report_received',
            target: { kind: 'safety_case', id: CASE_ID },
            readAt: unreadCount === 0 ? now : null,
            createdAt: now,
          },
        ],
      },
    }),
  );

  await context.route('**/api/v1/admin/notifications/read-all', async (route) => {
    const body = route.request().postDataJSON() as { upToSeq: number };
    lastReadAllSeq = body.upToSeq;
    unreadCount = 0;
    await route.fulfill({
      json: { updatedCount: 2, unreadCount: 0, latestSeq },
    });
  });

  const buildCaseDetail = () => ({
    id: CASE_ID,
    caseRef: 'D-1042',
    status: caseStatus,
    version: caseVersion,
    projectionSource: 'live',
    targetType: 'profile',
    targetId: USER_ID,
    category: 'harassment_discrimination_threats',
    detail: 'Mensaje ofensivo en perfil público.',
    reporterRef: 'REP-A1B2C3D4E5F6',
    reportedUser: {
      id: USER_ID,
      publicId: USER_ID,
      publicNumber: '10004200',
      username: 'JugadorDemo',
      avatarUrl: null,
    },
    tournamentId: TOURNAMENT_ID,
    tournamentName: 'Copa Arena',
    matchId: MATCH_ID,
    reportedSnapshot: {
      targetType: 'profile',
      contentVersion: 'a'.repeat(64),
      username: 'JugadorDemo',
      publicNumber: '10004200',
      leagueName: 'Liga Sur',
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
      currentSummary: 'JugadorDemo · Liga Sur',
      evidenceAvailability: 'not_applicable',
    },
    resolutionOutcome,
    resolutionReason,
    linkedMeasureId: null,
    linkedMeasureRef: null,
    linkedMeasuresCount: 0,
    contentModeration: {
      supported: true,
      unsupportedReason: null,
      hideableScopes: [],
    },
    closedAt: caseStatus === 'closed' ? now : null,
    reopenedCount,
    reportCreatedAt: now,
    lastTransitionAt: now,
  });

  await context.route('**/api/v1/admin/reports?**', (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: 45,
        page: 1,
        totalPages: 3,
        nextCursor: 'cursor-p2',
        hasNext: true,
        items: [buildCaseDetail()],
      },
    }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}`, (route) =>
    route.fulfill({ json: buildCaseDetail() }),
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
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/history?**`, (route) =>
    route.fulfill({
      json: {
        limit: 10,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: '77777777-7777-4777-8777-777777777777',
            eventType: 'created',
            fromStatus: null,
            toStatus: 'received',
            versionAfter: 1,
            resolutionOutcome: null,
            linkedMeasureId: null,
            linkedMeasureRef: null,
            reason: null,
            actorType: 'system',
            createdAt: now,
          },
        ],
      },
    }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/start-review`, async (route) => {
    caseStatus = 'in_review';
    caseVersion += 1;
    await route.fulfill({ json: buildCaseDetail() });
  });
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/close`, async (route) => {
    const body = route.request().postDataJSON() as {
      outcome: 'no_action' | 'insufficient_evidence';
      reason: string;
    };
    caseStatus = 'closed';
    caseVersion += 1;
    resolutionOutcome = body.outcome;
    resolutionReason = body.reason;
    await route.fulfill({ json: buildCaseDetail() });
  });
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/reopen`, async (route) => {
    caseStatus = 'in_review';
    caseVersion += 1;
    reopenedCount += 1;
    resolutionOutcome = null;
    resolutionReason = null;
    await route.fulfill({ json: buildCaseDetail() });
  });

  await context.route('**/api/v1/admin/users?**', (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: 1,
        page: 1,
        totalPages: 1,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: USER_ID,
            publicId: USER_ID,
            publicNumber: '10004200',
            username: 'JugadorDemo',
            leagueName: 'Liga Sur',
            avatarUrl: null,
            accountStatus: 'active',
            activeMeasure: null,
            emailVerified: true,
            openReportsCount: 1,
            tournamentsCount: 1,
            createdAt: now,
          },
        ],
      },
    }),
  );
  await context.route(`**/api/v1/admin/users/${USER_ID}`, (route) =>
    route.fulfill({
      json: {
        id: USER_ID,
        publicId: USER_ID,
        publicNumber: '10004200',
        username: 'JugadorDemo',
        leagueName: 'Liga Sur',
        avatarUrl: null,
        accountStatus: 'active',
        emailVerified: true,
        openReportsCount: 1,
        totalReportsCount: 1,
        tournamentsCount: 1,
        organizedTournamentsCount: 1,
        createdAt: now,
        updatedAt: now,
      },
    }),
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
        total: 0,
        page: 1,
        totalPages: 0,
        nextCursor: null,
        hasNext: false,
        items: [],
      },
    }),
  );

  await context.route('**/api/v1/admin/tournaments?**', (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: 1,
        page: 1,
        totalPages: 1,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: TOURNAMENT_ID,
            name: 'Copa Arena',
            format: 'knockout',
            status: 'in_progress',
            maxParticipants: 8,
            activeParticipantsCount: 8,
            disputedMatchesCount: 1,
            openReportsCount: 1,
            organizer: {
              id: USER_ID,
              publicId: USER_ID,
              publicNumber: '10004200',
              username: 'JugadorDemo',
              avatarUrl: null,
            },
            createdAt: now,
            updatedAt: now,
          },
        ],
      },
    }),
  );
  await context.route('**/api/v1/admin/matches?**', (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: 1,
        page: 1,
        totalPages: 1,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: MATCH_ID,
            tournamentId: TOURNAMENT_ID,
            tournamentName: 'Copa Arena',
            status: 'disputed',
            leg: 1,
            homeUser: {
              id: USER_ID,
              publicId: USER_ID,
              publicNumber: '10004200',
              username: 'JugadorDemo',
              avatarUrl: null,
            },
            awayUser: null,
            confirmedHomeScore: null,
            confirmedAwayScore: null,
            reportedHomeScore: 2,
            reportedAwayScore: 1,
            hasActiveDispute: true,
            disputeReason: 'Diferencia en marcador',
            confirmedAt: null,
            createdAt: now,
          },
        ],
      },
    }),
  );

  await context.route('**/api/v1/admin/audit?**', (route) =>
    route.fulfill({
      json: {
        limit: 20,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: AUDIT_ID,
            occurredAt: now,
            actorType: 'owner',
            action: 'safety_case_closed',
            resourceType: 'safety_case',
            resourceId: CASE_ID,
            caseId: CASE_ID,
            caseRef: 'D-1042',
            outcome: 'success',
            reason: 'Sin infracción verificada.',
            correlationId: AUDIT_ID,
            metadata: { caseRef: 'D-1042' },
          },
        ],
      },
    }),
  );

  await context.route('**/api/v1/admin/system', (route) =>
    route.fulfill({
      json: {
        observedAt: now,
        services: {
          api: {
            status: 'operational',
            source: 'live_check',
            detail: 'API operativa.',
            observedAt: now,
          },
          database: {
            status: 'operational',
            source: 'live_check',
            detail: 'PostgreSQL operativo.',
            observedAt: now,
          },
          storage: {
            status: 'not_configured',
            source: 'configuration',
            detail: 'Almacenamiento deshabilitado.',
            observedAt: now,
          },
          mail: {
            status: 'configured_unverified',
            source: 'configuration',
            detail: 'SMTP configurado sin verificación en vivo.',
            observedAt: now,
          },
        },
        jobs: [
          { job: 'auto_confirm', status: 'ok', lastRunAt: now, succeeded: true, processed: 2 },
        ],
        reconciliation: {
          pendingReportsCount: 0,
          legacyBackfilledCount: 3,
          lastReconciledAt: now,
        },
      },
    }),
  );

  // 1) Inicio: barra lateral definitiva + campana + KPIs enlazados
  await page.goto('/inicio');
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Denuncias', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Usuarios', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Torneos', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Auditoría', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sistema', exact: true })).toBeVisible();
  await expect(page.getByLabel(/Notificaciones administrativas, 2 sin leer/)).toBeVisible();

  // Textos limpios sin referencias internas al desarrollo
  const homeText = await page.locator('main').innerText();
  expect(homeText).not.toMatch(/Etapa\s+[1-4]|Fase\s+10|RF-08C/i);

  // 2) Navegar desde KPI Denuncias abiertas -> Bandeja (Página X de Y + Antigüedad) -> Detalle D-1042
  await page.getByRole('link', { name: /Denuncias abiertas/i }).click();
  await expect(page).toHaveURL(/\/denuncias\?status=open/);
  await expect(page.getByText('Página 1 de 3 · Mostrando 1–1 de 45')).toBeVisible();
  await page.getByRole('link', { name: 'D-1042' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-1042' })).toBeVisible();
  // Referencia opaca del denunciante (D3)
  await expect(page.getByText('REP-A1B2C3D4E5F6')).toBeVisible();

  // Flujo Recibida -> En revisión -> Cerrada -> Reabierta (sin opción de medida indisponible en UI)
  await page.getByRole('button', { name: 'Iniciar revisión' }).click();
  await expect(page.getByText('Revisión v2')).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar expediente' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cerrar diálogo' })).toBeVisible();
  await expect(page.getByText('Medida aplicada')).toHaveCount(0);
  await page
    .locator('ion-textarea textarea')
    .fill('Revisado por completo sin infracción acreditada.');
  await page.getByRole('button', { name: 'Confirmar cierre' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText('Revisión v3')).toBeVisible();

  await page.getByRole('button', { name: 'Reabrir expediente' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.locator('ion-textarea textarea').fill('Reapertura motivada por nuevos antecedentes.');
  await page.getByRole('button', { name: 'Confirmar reapertura' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page.getByText('Revisión v4')).toBeVisible();

  // 3) Usuarios y Torneos en solo lectura
  await page.getByRole('link', { name: 'Usuarios', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeVisible();
  await page.locator('table').getByRole('link', { name: 'JugadorDemo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'JugadorDemo' })).toBeVisible();

  await page.getByRole('link', { name: 'Torneos', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Torneos' })).toBeVisible();
  await page.getByRole('link', { name: 'Partidos en disputa' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Partidos' })).toBeVisible();

  // 4) Auditoría (etiquetas en español + identificadores técnicos en desplegable) y Notificaciones (read-all con upToSeq)
  await page
    .locator('fc-admin-matches-list-page')
    .getByRole('link', { name: 'Auditoría', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Auditoría' })).toBeVisible();
  await expect(page.locator('table').getByText('Expediente cerrado')).toBeVisible();
  await page.getByRole('button', { name: 'Ver detalle' }).first().click();
  await page.getByText('Identificadores técnicos').click();
  await expect(page.getByText('safety_case_closed')).toBeVisible();

  await page.goto('/notificaciones');
  await expect(page.getByRole('heading', { level: 1, name: 'Notificaciones' })).toBeVisible();
  await page.getByRole('button', { name: 'Marcar todas como leídas' }).click();
  expect(lastReadAllSeq).toBe(2);

  // 5) Sistema verídico + comprobación 390px sin desbordamiento en claro y nombre accesible logout móvil
  await page.goto('/sistema');
  await expect(page.getByText('No verificado')).toBeVisible();
  await page.getByRole('button', { name: 'Activar tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('Regresiones AUD2-01..AUD2-12: expiración inmediata, draft/applied, página 500 -> cursor natural, fase/jornada deportiva y focus', async ({
  context,
  page,
}) => {
  const now = new Date().toISOString();
  const futureSession = new Date(Date.now() + 6 * 3_600_000).toISOString();
  const futureIdle = new Date(Date.now() + 1_800_000).toISOString();
  const futureRecent = new Date(Date.now() + 900_000).toISOString();
  const futureCsrf = new Date(Date.now() + 3_600_000).toISOString();
  const sessionView = {
    admin: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      displayName: 'Propietario',
      role: 'platform_owner',
    },
    sessionExpiresAt: futureSession,
    idleExpiresAt: futureIdle,
    recentAuthExpiresAt: futureRecent,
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
    ],
  };

  let expireNextRefresh = false;
  let reportsRequestCount = 0;
  const capturedReportsUrls: string[] = [];
  let unreadCalls = 0;
  let failHistoryReload = false;

  await context.route('**/api/v1/admin/auth/csrf', (route) =>
    route.fulfill({ json: { csrfToken: 'csrf-aud2', csrfExpiresAt: futureCsrf } }),
  );
  await context.route('**/api/v1/admin/auth/refresh', (route) => {
    if (expireNextRefresh) {
      return route.fulfill({
        status: 401,
        json: {
          error: {
            code: 'ADMIN_SESSION_EXPIRED',
            message: 'La sesión administrativa ha expirado.',
            details: [],
          },
        },
      });
    }
    return route.fulfill({
      json: {
        accessToken: 'jwt-aud2-1',
        tokenType: 'Bearer',
        expiresIn: 600,
        sessionExpiresAt: futureSession,
        idleExpiresAt: futureIdle,
        recentAuthExpiresAt: futureRecent,
        csrfToken: 'csrf-aud2',
        csrfExpiresAt: futureCsrf,
      },
    });
  });
  await context.route('**/api/v1/admin/auth/session', (route) =>
    route.fulfill({ json: sessionView }),
  );
  await context.route('**/api/v1/admin/notifications/unread-count', (route) => {
    unreadCalls += 1;
    if (expireNextRefresh) {
      return route.fulfill({
        status: 401,
        json: {
          error: {
            code: 'ADMIN_SESSION_EXPIRED',
            message: 'La sesión administrativa ha expirado.',
            details: [],
          },
        },
      });
    }
    return route.fulfill({ json: { unreadCount: 1, latestSeq: 5 } });
  });

  // D6 + AUD2-07: página 500 -> cursor natural y filtro borrador sin Aplicar
  await context.route('**/api/v1/admin/reports?**', (route) => {
    reportsRequestCount += 1;
    const url = new URL(route.request().url());
    capturedReportsUrls.push(url.search);
    const cursor = url.searchParams.get('cursor');
    if (cursor === 'cursor-after-500') {
      return route.fulfill({
        json: {
          mode: 'cursor',
          limit: 20,
          total: null,
          page: null,
          totalPages: null,
          nextCursor: 'cursor-after-501',
          hasNext: true,
          items: [
            {
              id: CASE_ID,
              caseRef: 'D-2001',
              status: 'received',
              version: 1,
              projectionSource: 'live',
              targetType: 'user',
              category: 'spam_or_other',
              reportedUser: null,
              tournamentId: null,
              tournamentName: null,
              matchId: null,
              resolutionOutcome: null,
              reopenedCount: 0,
              reportCreatedAt: now,
              lastTransitionAt: now,
            },
          ],
        },
      });
    }
    return route.fulfill({
      json: {
        mode: 'page',
        limit: 20,
        total: 10020,
        page: 500,
        totalPages: 501,
        nextCursor: 'cursor-after-500',
        hasNext: true,
        items: [
          {
            id: CASE_ID,
            caseRef: 'D-1999',
            status: 'received',
            version: 1,
            projectionSource: 'live',
            targetType: 'user',
            category: 'spam_or_other',
            reportedUser: null,
            tournamentId: null,
            tournamentName: null,
            matchId: null,
            resolutionOutcome: null,
            reopenedCount: 0,
            reportCreatedAt: now,
            lastTransitionAt: now,
          },
        ],
      },
    });
  });

  await context.route(`**/api/v1/admin/reports/${CASE_ID}`, (route) =>
    route.fulfill({
      json: {
        id: CASE_ID,
        caseRef: 'D-1999',
        status: 'received',
        version: 1,
        projectionSource: 'live',
        targetType: 'user',
        targetId: USER_ID,
        category: 'spam_or_other',
        detail: 'Detalle confidencial de prueba para limpieza inmediata.',
        reporterRef: 'REP-112233445566',
        reportedUser: null,
        tournamentId: null,
        tournamentName: null,
        matchId: null,
        reportedSnapshot: {
          targetType: 'user',
          contentVersion: 'a'.repeat(64),
          username: 'UsuarioPrivado',
          publicNumber: '10009999',
          leagueName: null,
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
          currentSummary: 'UsuarioPrivado',
          evidenceAvailability: 'not_applicable',
        },
        resolutionOutcome: null,
        resolutionReason: null,
        linkedMeasureId: null,
        linkedMeasureRef: null,
        linkedMeasuresCount: 0,
        contentModeration: {
          supported: false,
          unsupportedReason: 'La moderación directa no está disponible para este tipo de denuncia.',
          hideableScopes: [],
        },
        reopenedCount: 0,
        reportCreatedAt: now,
        lastTransitionAt: now,
        closedAt: null,
      },
    }),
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

  await context.route(`**/api/v1/admin/reports/${CASE_ID}/history?**`, (route) => {
    if (failHistoryReload) {
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Temporalmente no disponible',
            details: [],
          },
        },
      });
    }
    return route.fulfill({ json: { limit: 10, nextCursor: null, hasNext: false, items: [] } });
  });

  await context.route(`**/api/v1/admin/reports/${CASE_ID}/start-review`, (route) => {
    failHistoryReload = true;
    return route.fulfill({
      json: {
        id: CASE_ID,
        caseRef: 'D-1999',
        status: 'in_review',
        version: 2,
        projectionSource: 'live',
        targetType: 'user',
        targetId: USER_ID,
        category: 'spam_or_other',
        detail: 'Detalle confidencial de prueba para limpieza inmediata.',
        reporterRef: 'REP-112233445566',
        reportedUser: null,
        tournamentId: null,
        tournamentName: null,
        matchId: null,
        reportedSnapshot: {
          targetType: 'user',
          contentVersion: 'a'.repeat(64),
          username: 'UsuarioPrivado',
          publicNumber: '10009999',
          leagueName: null,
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
          currentSummary: 'UsuarioPrivado',
          evidenceAvailability: 'not_applicable',
        },
        resolutionOutcome: null,
        resolutionReason: null,
        linkedMeasureId: null,
        linkedMeasureRef: null,
        linkedMeasuresCount: 0,
        contentModeration: {
          supported: false,
          unsupportedReason: 'La moderación directa no está disponible para este tipo de denuncia.',
          hideableScopes: [],
        },
        reopenedCount: 0,
        reportCreatedAt: now,
        lastTransitionAt: now,
        closedAt: null,
      },
    });
  });

  // Torneo de Grupos para AUD2-04 (selector de jornada deshabilitado hasta elegir fase; máx 3 jornadas regular)
  await context.route(`**/api/v1/admin/tournaments/${TOURNAMENT_ID}`, (route) =>
    route.fulfill({
      json: {
        id: TOURNAMENT_ID,
        name: 'Copa Grupos Test',
        description: null,
        badge: 'trophy',
        format: 'groups',
        advanceMode: 'rounds',
        status: 'in_progress',
        maxParticipants: 16,
        activeParticipantsCount: 16,
        collaboratorsCount: 0,
        matchesCount: 24,
        disputedMatchesCount: 0,
        openReportsCount: 0,
        organizer: {
          id: USER_ID,
          publicId: USER_ID,
          publicNumber: '10004200',
          username: 'OrgDemo',
          avatarUrl: null,
        },
        collaborators: [],
        createdAt: now,
        updatedAt: now,
      },
    }),
  );
  await context.route(`**/api/v1/admin/tournaments/${TOURNAMENT_ID}/matches?**`, (route) =>
    route.fulfill({
      json: {
        mode: 'page',
        limit: 10,
        total: 1,
        page: 1,
        totalPages: 1,
        nextCursor: null,
        hasNext: false,
        items: [
          {
            id: MATCH_ID,
            tournamentId: TOURNAMENT_ID,
            tournamentName: 'Copa Grupos Test',
            status: 'pending',
            leg: 3,
            phase: 'knockout',
            roundNumber: 1,
            groupNumber: null,
            homeUser: null,
            awayUser: null,
            confirmedHomeScore: null,
            confirmedAwayScore: null,
            reportedHomeScore: null,
            reportedAwayScore: null,
            hasActiveDispute: false,
            disputeReason: null,
            confirmedAt: null,
            createdAt: now,
          },
        ],
      },
    }),
  );
  await context.route(`**/api/v1/admin/tournaments/${TOURNAMENT_ID}/members?**`, (route) =>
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
  await context.route(`**/api/v1/admin/tournaments/${TOURNAMENT_ID}/reports?**`, (route) =>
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
  await context.route(`**/api/v1/admin/matches/${MATCH_ID}`, (route) =>
    route.fulfill({
      json: {
        id: MATCH_ID,
        tournamentId: TOURNAMENT_ID,
        tournamentName: 'Copa Grupos Test',
        tournamentFormat: 'groups',
        tournamentStatus: 'in_progress',
        status: 'pending',
        leg: 3,
        phase: 'knockout',
        roundNumber: 1,
        groupNumber: null,
        homeUser: null,
        awayUser: null,
        confirmedHomeScore: null,
        confirmedAwayScore: null,
        reportedHomeScore: null,
        reportedAwayScore: null,
        reportedAt: null,
        hasActiveDispute: false,
        disputeReason: null,
        disputeOpenedAt: null,
        disputeResolvedAt: null,
        evidenceCount: 0,
        relatedReportsCount: 0,
        confirmedAt: null,
        createdAt: now,
      },
    }),
  );

  // 1) D6 página 500 -> cursor con texto natural (sin "Navegación por cursor") y AUD2-07 draft vs applied
  await page.goto('/denuncias?page=500');
  await expect(page.getByText('D-1999')).toBeVisible();
  // Editar filtro en borrador sin pulsar Aplicar
  await page.locator('ion-input input').first().fill('D-9999');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText('D-2001')).toBeVisible();
  // Verificar que el último request usó cursor sin mezclar el borrador q=D-9999
  expect(capturedReportsUrls.at(-1)).toContain('cursor=cursor-after-500');
  expect(capturedReportsUrls.at(-1)).not.toContain('D-9999');
  // Verificar texto natural sin jerga técnica "Navegación por cursor"
  await expect(page.getByText(/Mostrando 1 elemento · Hay más resultados/)).toBeVisible();
  await expect(page.getByText(/Navegación por cursor/i)).toHaveCount(0);
  expect(reportsRequestCount).toBeGreaterThanOrEqual(2);

  // 2) AUD2-04 y AUD2-12: torneo de Grupos deshabilita jornada con Fase=Todas y muestra Desempate
  await page.goto(`/torneos/${TOURNAMENT_ID}`);
  await expect(page.getByText('Copa Grupos Test')).toBeVisible();
  await expect(
    page.getByRole('cell', { name: 'Eliminatorias · Ronda 1 · Desempate' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Jornada, Elige primero una fase/i }),
  ).toBeDisabled();

  await page.goto(`/torneos/${TOURNAMENT_ID}/partidos/${MATCH_ID}`);
  await expect(page.getByText(/Eliminatorias · Ronda 1\s*·\s*Desempate/)).toBeVisible();

  // 3) AUD2-05: fallo de recarga de historial tras startReview NO revierte confirmación ni muestra fallo de transición
  await page.goto(`/denuncias/${CASE_ID}`);
  await expect(
    page.getByText('Detalle confidencial de prueba para limpieza inmediata.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar revisión' }).click();
  await expect(page.getByText('Expediente pasado a En revisión.')).toBeVisible();
  await expect(page.getByText(/API no disponible temporalmente/i)).toBeVisible();

  // 4) AUD2-01 + AUD2-06: evento focus dispara refresh pasivo; al expirar sesión (401 ADMIN_SESSION_EXPIRED)
  //    redirige de inmediato a /iniciar-sesion y limpia los datos privados del DOM.
  const callsBeforeFocus = unreadCalls;
  expireNextRefresh = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page).toHaveURL(/\/iniciar-sesion/);
  expect(unreadCalls).toBeGreaterThan(callsBeforeFocus);
  await expect(
    page.getByText('Detalle confidencial de prueba para limpieza inmediata.'),
  ).toHaveCount(0);
});
