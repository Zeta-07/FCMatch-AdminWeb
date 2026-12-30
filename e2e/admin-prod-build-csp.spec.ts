import http from 'node:http';
import { access, readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import { test, expect } from '@playwright/test';
import type { BrowserContext, Route } from '@playwright/test';

test.use({ locale: 'es-ES' });

const DIST_DIR = resolve(process.cwd(), 'dist', 'fcmatch-admin', 'browser');
const CASE_ID = '11111111-1111-4111-8111-111111111111';
const EVIDENCE_ID = '77777777-7777-4777-8777-777777777777';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

interface CspViolation {
  effectiveDirective: string;
  violatedDirective: string;
  blockedURI: string;
  lineNumber: number;
}

async function startProdBuildServer(): Promise<{ server: http.Server; origin: string }> {
  const indexPath = join(DIST_DIR, 'index.html');
  try {
    await access(indexPath);
  } catch {
    throw new Error(
      `No existe el build real en ${indexPath}. Ejecuta "npm run build" antes de correr esta prueba.`,
    );
  }
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = (req.url ?? '/').split('?')[0] ?? '/';
      const candidate = resolve(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath.slice(1));
      if (!candidate.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end();
        return;
      }
      let target = candidate;
      let body: Buffer;
      try {
        body = await readFile(target);
      } catch {
        target = indexPath;
        body = await readFile(target);
      }
      const contentType = MIME_TYPES[extname(target)] ?? 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end('Error interno sirviendo dist.');
    }
  });
  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
  const { port } = server.address() as AddressInfo;
  return { server, origin: `http://127.0.0.1:${port}` };
}

async function installStage4StubRoutes(context: BrowserContext, evidenceUrl: string) {
  const future = new Date(Date.now() + 7 * 3_600_000).toISOString();
  const idle = new Date(Date.now() + 1_800_000).toISOString();
  const recent = new Date(Date.now() + 900_000).toISOString();
  const now = new Date().toISOString();

  await context.route('**/mock-prod-evidence.png', (route: Route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'Cache-Control': 'no-store' },
      body: PNG_1X1,
    }),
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
  await context.route('**/api/v1/admin/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount: 0, latestSeq: 1 } }),
  );
  await context.route(`**/api/v1/admin/reports/${CASE_ID}`, (route) =>
    route.fulfill({
      json: {
        id: CASE_ID,
        caseRef: 'D-4099',
        status: 'in_review',
        version: 2,
        projectionSource: 'live',
        targetType: 'avatar',
        targetId: USER_ID,
        category: 'spam_or_other',
        detail: 'Verificación de build de producción bajo CSP estricta.',
        reporterRef: 'REP-prod',
        reportedUser: {
          id: USER_ID,
          publicId: USER_ID,
          publicNumber: '10004299',
          username: 'JugadorBuildProd',
          avatarUrl: null,
        },
        tournamentId: null,
        tournamentName: null,
        matchId: null,
        reportedSnapshot: {
          targetType: 'avatar',
          contentVersion: 'a'.repeat(64),
          username: 'JugadorBuildProd',
          publicNumber: '10004299',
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
        retainedEvidence: { state: 'available', canView: true },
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
      },
    }),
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
  await context.route(`**/api/v1/admin/reports/${CASE_ID}/evidences?**`, (route) =>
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
            id: EVIDENCE_ID,
            kind: 'avatar',
            state: 'available',
            createdAt: now,
            retentionExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            contentType: 'image/webp',
            sizeBytes: 1024,
            canAccess: true,
          },
        ],
      },
    }),
  );
  await context.route(
    `**/api/v1/admin/reports/${CASE_ID}/evidences/${EVIDENCE_ID}/access`,
    (route) =>
      route.fulfill({
        json: {
          url: evidenceUrl,
          expiresAt: new Date(Date.now() + 45_000).toISOString(),
          ttlSeconds: 45,
        },
      }),
  );
}

test('AUD4-PV-01: build real de producción mantiene CSP estricta, carga estilos/tipografías/Etapa 4, temas claro/oscuro y visor de evidencias', async ({
  page,
  context,
}) => {
  // 1) Verificación estática del HTML real de producción: CSP estricta sin Beasties inline script.
  const prodHtml = await readFile(join(DIST_DIR, 'index.html'), 'utf8');
  expect(prodHtml).toContain('<meta name="referrer" content="no-referrer"');
  expect(prodHtml).toContain('http-equiv="Content-Security-Policy"');
  expect(prodHtml).toContain("script-src 'self'");
  expect(prodHtml).not.toContain('unsafe-eval');
  expect(prodHtml).not.toContain('data-beasties-media');
  expect(prodHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);

  const { server, origin } = await startProdBuildServer();
  try {
    await installStage4StubRoutes(context, `${origin}/mock-prod-evidence.png`);

    const consoleCspErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && /Content Security Policy|CSP/i.test(msg.text())) {
        consoleCspErrors.push(msg.text());
      }
    });

    await page.addInitScript(() => {
      const store: CspViolation[] = [];
      (window as unknown as { __prodCspViolations?: CspViolation[] }).__prodCspViolations = store;
      document.addEventListener('securitypolicyviolation', (event) => {
        store.push({
          effectiveDirective: event.effectiveDirective,
          violatedDirective: event.violatedDirective,
          blockedURI: event.blockedURI,
          lineNumber: event.lineNumber,
        });
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${origin}/denuncias/${CASE_ID}`, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: 'Expediente D-4099' })).toBeVisible();
    const evidenceCard = page.locator('.admin-evidence-card');
    await expect(evidenceCard.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();

    // 2) Cero violaciones CSP en carga inicial y estilos globales cargados sin bloqueo media="print".
    const initialState = await page.evaluate(async () => {
      await document.fonts.ready;
      const metaCsp =
        document
          .querySelector('meta[http-equiv="Content-Security-Policy"]')
          ?.getAttribute('content') ?? '';
      const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => ({
        href: link.getAttribute('href') ?? '',
        media: (link as HTMLLinkElement).media,
        beasties: link.getAttribute('data-beasties-media'),
      }));
      const inlineScripts = document.querySelectorAll('script:not([src])').length;
      const loadedSheets = [...document.styleSheets]
        .filter((sheet) => Boolean(sheet.href))
        .map((sheet) => {
          let rulesCount: number;
          try {
            rulesCount = sheet.cssRules.length;
          } catch {
            rulesCount = -1;
          }
          return {
            href: sheet.href ?? '',
            media: sheet.media.mediaText,
            rulesCount,
          };
        });
      const fontFamilies = [...new Set([...document.fonts].map((font) => font.family))];
      const evidenceRow = document.querySelector('.admin-evidence-row');
      const evidenceRowStyle = evidenceRow ? getComputedStyle(evidenceRow) : null;
      const heading = document.querySelector('h1');
      const headingFont = heading ? getComputedStyle(heading).fontFamily : '';
      const bodyFont = getComputedStyle(document.body).fontFamily;
      const darkTokens = {
        theme: document.documentElement.getAttribute('data-theme'),
        bgPrimary: getComputedStyle(document.documentElement)
          .getPropertyValue('--bg-primary')
          .trim()
          .toLowerCase(),
        bgSurface: getComputedStyle(document.documentElement)
          .getPropertyValue('--bg-surface')
          .trim()
          .toLowerCase(),
        bodyBg: getComputedStyle(document.body).backgroundColor,
      };
      return {
        metaCsp,
        links,
        inlineScripts,
        loadedSheets,
        fontFamilies,
        headingFont,
        bodyFont,
        evidenceRowDisplay: evidenceRowStyle?.display ?? '',
        evidenceRowDirection: evidenceRowStyle?.flexDirection ?? '',
        darkTokens,
        violations:
          (window as unknown as { __prodCspViolations?: CspViolation[] }).__prodCspViolations ?? [],
      };
    });

    expect(initialState.metaCsp).toContain("script-src 'self'");
    expect(initialState.metaCsp).not.toContain('*');
    expect(initialState.metaCsp).not.toContain('unsafe-eval');
    expect(initialState.inlineScripts).toBe(0);
    expect(initialState.violations).toEqual([]);
    expect(consoleCspErrors).toEqual([]);

    // Hoja global styles-*.css activa (nunca atascada en media="print") y con reglas cargadas.
    const globalLink = initialState.links.find((l) => /styles.*\.css/.test(l.href));
    expect(globalLink).toBeTruthy();
    expect(globalLink?.media).not.toBe('print');
    expect(globalLink?.beasties).toBeNull();
    const globalSheet = initialState.loadedSheets.find((s) => /styles.*\.css/.test(s.href));
    expect(globalSheet).toBeTruthy();
    expect(globalSheet?.media).not.toBe('print');
    expect(globalSheet?.rulesCount ?? 0).toBeGreaterThan(100);

    // Tipografías locales Manrope Variable y Barlow Condensed activas en el build real.
    expect(initialState.bodyFont).toMatch(/Manrope Variable/i);
    expect(initialState.headingFont).toMatch(/Barlow Condensed/i);
    expect(initialState.fontFamilies.some((f) => /Manrope Variable/i.test(f))).toBe(true);
    expect(initialState.fontFamilies.some((f) => /Barlow Condensed/i.test(f))).toBe(true);

    // Estilos de Etapa 4 aplicados en escritorio.
    expect(initialState.evidenceRowDisplay).toBe('flex');
    expect(initialState.evidenceRowDirection).toBe('row');

    // 3) Temas oscuro y claro efectivos en el build real (alternancia mediante el control real).
    expect(initialState.darkTokens.theme).toBe('dark');
    expect(initialState.darkTokens.bgPrimary).toBe('#18212d');
    expect(initialState.darkTokens.bgSurface).toBe('#253141');
    expect(initialState.darkTokens.bodyBg).toBe('rgb(24, 33, 45)');

    await page.getByRole('button', { name: 'Activar tema claro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightTokens = await page.evaluate(() => ({
      bgPrimary: getComputedStyle(document.documentElement)
        .getPropertyValue('--bg-primary')
        .trim()
        .toLowerCase(),
      bgSurface: getComputedStyle(document.documentElement)
        .getPropertyValue('--bg-surface')
        .trim()
        .toLowerCase(),
      bodyBg: getComputedStyle(document.body).backgroundColor,
    }));
    expect(lightTokens.bgPrimary).toBe('#f3f4f6');
    expect(lightTokens.bgSurface).toBe('#ffffff');
    expect(lightTokens.bodyBg).toBe('rgb(243, 244, 246)');

    await page.getByRole('button', { name: 'Activar tema oscuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const restoredDarkBg = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--bg-primary')
        .trim()
        .toLowerCase(),
    );
    expect(restoredDarkBg).toBe('#18212d');

    // 4) Estilos responsivos de Etapa 4 a 320 px efectivos en el build real.
    await page.setViewportSize({ width: 320, height: 640 });
    const mobileMetrics = await page.evaluate(() => {
      const row = document.querySelector('.admin-evidence-row');
      const info = document.querySelector('.admin-evidence-info');
      const actions = document.querySelector('.admin-evidence-actions');
      const rowRect = row?.getBoundingClientRect();
      const infoRect = info?.getBoundingClientRect();
      const actionsRect = actions?.getBoundingClientRect();
      return {
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        direction: row ? getComputedStyle(row).flexDirection : '',
        rowHeight: rowRect?.height ?? 0,
        infoHeight: infoRect?.height ?? 0,
        gap: actionsRect && infoRect ? actionsRect.top - infoRect.bottom : 999,
      };
    });
    expect(mobileMetrics.overflowX).toBe(false);
    expect(mobileMetrics.direction).toBe('column');
    expect(mobileMetrics.infoHeight).toBeLessThan(180);
    expect(mobileMetrics.gap).toBeLessThanOrEqual(20);
    expect(mobileMetrics.rowHeight).toBeLessThan(260);

    // 5) Visor de evidencias operativo bajo CSP estricta + bloqueo real de origen no autorizado.
    await page.setViewportSize({ width: 1280, height: 800 });
    await evidenceCard.getByRole('button', { name: 'Ver imagen', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: /Evidencia denunciada/ });
    await expect(dialog).toBeVisible();
    const img = dialog.locator('img.admin-evidence-image');
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    const violationsAfterViewer = await page.evaluate(
      () =>
        (window as unknown as { __prodCspViolations?: CspViolation[] }).__prodCspViolations ?? [],
    );
    expect(violationsAfterViewer).toEqual([]);

    await dialog.getByRole('button', { name: 'Cerrar vista de imagen' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);

    // Sonda CSP activa en el build real: un origen externo no configurado debe ser bloqueado por img-src.
    const blockedDirective = await page.evaluate(
      () =>
        new Promise<string>((resolveDirective) => {
          const timer = setTimeout(() => resolveDirective('timeout'), 3000);
          document.addEventListener(
            'securitypolicyviolation',
            (event) => {
              clearTimeout(timer);
              resolveDirective(event.effectiveDirective);
            },
            { once: true },
          );
          const probe = document.createElement('img');
          probe.src = 'https://untrusted.example/probe-prod.png';
          document.body.append(probe);
          setTimeout(() => probe.remove(), 200);
        }),
    );
    expect(blockedDirective).toBe('img-src');
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
});
