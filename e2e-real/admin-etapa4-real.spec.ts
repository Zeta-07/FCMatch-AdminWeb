import { createHmac } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { test, expect, type Page } from '@playwright/test';

test.use({ trace: 'off', video: 'off' });

const backendRoot = process.env['FCMATCH_STAGE4_BACKEND_ROOT'] ?? '';
const backendEnv = process.env['FCMATCH_STAGE4_BACKEND_ENV'] ?? '';
const runnerPath = backendRoot ? resolve(backendRoot, 'scripts/stage4-browser-fixture.ts') : '';
const enabled = Boolean(backendRoot && backendEnv && existsSync(runnerPath));

interface ReadyPayload {
  type: 'ready';
  api: string;
  admin: {
    email: string;
    password: string;
    totpSecret: string;
    recoveryCodes: string[];
  };
}

interface ReportPayload {
  reportId: string;
  caseId: string;
  caseRef: string;
  avatarSha256: string;
  avatarWidth: number;
  avatarHeight: number;
}

function base32Decode(secret: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secret.replace(/=+$/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error('Secreto TOTP inválido.');
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function totpCode(secret: string, timestampMs = Date.now()) {
  const step = Math.floor(timestampMs / 30_000);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return { code: String(binary % 1_000_000).padStart(6, '0'), step };
}

async function fillAdminLogin(page: Page, email: string, password: string) {
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Correo administrativo' }).fill(email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: /Verificación TOTP|Código de recuperación/ }),
  ).toBeVisible();
}

async function loginWithRecoveryCode(page: Page, admin: ReadyPayload['admin'], code: string) {
  await page.goto('/iniciar-sesion');
  await fillAdminLogin(page, admin.email, admin.password);
  await page.getByRole('button', { name: 'Usar código de recuperación' }).click();
  await expect(page.getByRole('textbox', { name: 'Código de recuperación' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Código de recuperación' }).fill(code);
  await page.getByRole('button', { name: 'Usar código de recuperación' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
}

test.describe('Etapa 4 real AdminWeb (PostgreSQL 18.6 + SeaweedFS aislados)', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!enabled, 'Requiere FCMATCH_STAGE4_BACKEND_ROOT y FCMATCH_STAGE4_BACKEND_ENV.');

  let child: ChildProcess | undefined;
  let ready: ReadyPayload | undefined;
  let seq = 0;

  function command<T>(name: string): Promise<T> {
    return new Promise((resolvePromise, reject) => {
      const id = ++seq;
      const onMsg = (msg: unknown) => {
        if (!msg || typeof msg !== 'object') return;
        const reply = msg as {
          type?: string;
          id?: number;
          ok?: boolean;
          value?: T;
          error?: string;
        };
        if (reply.type === 'reply' && reply.id === id) {
          child?.off('message', onMsg);
          if (reply.ok) resolvePromise(reply.value as T);
          else reject(new Error(reply.error ?? 'Error del fixture E2E.'));
        }
      };
      child?.on('message', onMsg);
      child?.send({ type: 'command', id, command: name });
    });
  }

  test.beforeAll(async () => {
    const env = { ...process.env };
    delete env['DATABASE_URL'];
    delete env['TEST_DATABASE_URL'];
    env['NODE_ENV'] = 'test';
    child = spawn(process.execPath, [`--env-file=${backendEnv}`, '--import', 'tsx', runnerPath], {
      cwd: backendRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    ready = await new Promise<ReadyPayload>((resolveReady, reject) => {
      const stderr: string[] = [];
      child!.stderr?.on('data', (chunk) => stderr.push(String(chunk)));
      child!.once('exit', (code) => {
        reject(new Error(`Fixture E2E salió con código ${code}: ${stderr.join('')}`));
      });
      child!.on('message', (msg: unknown) => {
        if (!msg || typeof msg !== 'object') return;
        const payload = msg as { type?: string };
        if (payload.type === 'ready') resolveReady(msg as ReadyPayload);
        if (payload.type === 'failed') reject(new Error(stderr.join('')));
      });
    });
  });

  test.afterAll(async () => {
    if (child?.connected) {
      await command('stop').catch(() => undefined);
    }
    child?.kill();
    child = undefined;
    ready = undefined;
  });

  test('TOTP/step-up reales, denuncia RF-08C real, copia verificada en Chromium, auditoría, purga y limpieza tras revocación', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const active = ready!;
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'es-ES',
    });
    const page = await context.newPage();
    const origin = 'http://localhost:4400';

    try {
      // 1) Acceso real con TOTP y reloj actual (siguiente paso tras el aprovisionamiento).
      await page.goto('/iniciar-sesion');
      await fillAdminLogin(page, active.admin.email, active.admin.password);
      const currentStep = Math.floor(Date.now() / 30_000);
      await page.waitForTimeout((currentStep + 1) * 30_000 - Date.now() + 500);
      const loginTotp = totpCode(active.admin.totpSecret);
      await page.getByRole('textbox', { name: 'Código TOTP (6 dígitos)' }).fill(loginTotp.code);
      await page.getByRole('button', { name: 'Verificar y entrar' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();

      // 2) Cerrar sesión TOTP y entrar con código de recuperación (sin recent_auth) para exigir step-up real.
      await page.getByRole('button', { name: 'Cerrar sesión' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
      await loginWithRecoveryCode(page, active.admin, active.admin.recoveryCodes[0]!);

      // 3) Denuncia RF-08C real (POST /api/v1/reports) sobre el avatar sintético exacto.
      const report = await command<ReportPayload>('create-report');
      expect(report.caseRef).toMatch(/^D-\d+$/);

      await page.goto(`/denuncias/${report.caseId}`);
      await expect(
        page.getByRole('heading', { level: 1, name: `Expediente ${report.caseRef}` }),
      ).toBeVisible();
      const card = page.locator('.admin-evidence-card');
      await expect(card.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
      await expect
        .poll(
          async () => {
            const refresh = card.getByRole('button', { name: 'Actualizar' });
            if ((await refresh.isVisible()) && (await refresh.isEnabled())) await refresh.click();
            await page.waitForTimeout(400);
            return await card.innerText();
          },
          { timeout: 25_000, intervals: [300] },
        )
        .toContain('Disponible');

      // 4) Clic expreso -> step-up real con TOTP (ventana siguiente para anti-replay) -> nuevo clic.
      await card.getByRole('button', { name: 'Ver imagen', exact: true }).click();
      await expect(
        page.getByRole('heading', { name: 'Confirmar identidad reciente' }),
      ).toBeVisible();
      await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
      const waitMs = Math.max(0, (loginTotp.step + 1) * 30_000 - Date.now() + 1200);
      await page.waitForTimeout(waitMs);
      const stepUpCode = totpCode(active.admin.totpSecret);
      await page.getByRole('textbox', { name: 'Contraseña actual' }).fill(active.admin.password);
      await page.getByRole('textbox', { name: 'Código TOTP (6 dígitos)' }).fill(stepUpCode.code);
      await page.getByRole('button', { name: 'Confirmar identidad' }).click();
      await expect(page.getByRole('button', { name: 'Confirmar identidad' })).toBeHidden();
      await expect(
        page.getByText('Identidad confirmada. Pulsa de nuevo «Ver imagen» para continuar.'),
      ).toBeVisible();
      await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);

      await card.getByRole('button', { name: 'Ver imagen', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: /Evidencia denunciada/ });
      await expect(dialog).toBeVisible();
      const img = dialog.locator('img.admin-evidence-image');
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBe(report.avatarWidth);
      expect(await img.evaluate((el) => (el as HTMLImageElement).naturalHeight)).toBe(
        report.avatarHeight,
      );
      const signedUrl = await img.getAttribute('src');
      expect(signedUrl).toBeTruthy();
      expect(signedUrl).toMatch(/X-Amz-Signature=/);
      const evidenceSignature = new URL(signedUrl!).searchParams.get('X-Amz-Signature')!;
      const browserDigest = await page.evaluate(async (url) => {
        const response = await fetch(url!, { cache: 'no-store', referrerPolicy: 'no-referrer' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await response.arrayBuffer();
        const digest = await crypto.subtle.digest('SHA-256', buffer);
        return Array.from(new Uint8Array(digest))
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('');
      }, signedUrl);
      expect(browserDigest).toBe(report.avatarSha256);

      // Cierre y limpieza de DOM/URL.
      await dialog.getByRole('button', { name: 'Cerrar vista de imagen' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
      const cleanHtml = await page.content();
      expect(cleanHtml).not.toContain('admin-retained/');
      expect(cleanHtml).not.toContain(evidenceSignature);
      await expect(page.locator('fc-admin-evidence-viewer img')).toHaveCount(0);

      // 5) Evento en Auditoría, sin URL ni contenido.
      await page.goto('/auditoria');
      await expect(
        page.getByRole('cell', { name: 'Acceso a evidencia retenida concedido' }).first(),
      ).toBeVisible();
      await expect(
        page.getByText(new RegExp(`Evidencia retenida.*${report.caseRef}`)).first(),
      ).toBeVisible();
      const auditBody = await page.locator('body').innerText();
      expect(auditBody).not.toContain('X-Amz');
      expect(auditBody).not.toContain('admin-retained/');

      // 6) Revocación real de sesión con visor abierto desde otra pestaña: limpia DOM/overlay/URL.
      await page.goto(`/denuncias/${report.caseId}`);
      await expect(card.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
      await expect
        .poll(
          async () => {
            const refresh = card.getByRole('button', { name: 'Actualizar' });
            if ((await refresh.isVisible()) && (await refresh.isEnabled())) await refresh.click();
            await page.waitForTimeout(250);
            return await card.innerText();
          },
          { timeout: 20_000, intervals: [250] },
        )
        .toContain('Disponible');
      await card.getByRole('button', { name: 'Ver imagen', exact: true }).click();
      await expect(dialog).toBeVisible();
      await expect(img).toBeVisible();
      const secondPage = await context.newPage();
      await secondPage.goto('/inicio');
      await expect(secondPage.getByRole('heading', { level: 1, name: 'Inicio' })).toBeVisible();
      await secondPage.getByRole('button', { name: 'Cerrar sesión' }).click();
      await expect(
        secondPage.getByRole('heading', { level: 1, name: 'Iniciar sesión' }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();
      await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
      await expect(page.locator('.admin-evidence-modal')).toHaveCount(0);
      const revokedHtml = await page.content();
      expect(revokedHtml).not.toContain('admin-retained/');
      expect(revokedHtml).not.toContain(evidenceSignature);
      await expect(page.locator('fc-admin-evidence-viewer img')).toHaveCount(0);
      await secondPage.close();

      // 7) Nueva sesión (otro código de recuperación), espera acotada de expiración/purga y denegación.
      await loginWithRecoveryCode(page, active.admin, active.admin.recoveryCodes[1]!);
      await page.goto(`/denuncias/${report.caseId}`);
      await expect(card.getByRole('heading', { name: 'Evidencia denunciada' })).toBeVisible();
      await expect
        .poll(
          async () => {
            const refresh = card.getByRole('button', { name: 'Actualizar' });
            if ((await refresh.isVisible()) && (await refresh.isEnabled())) await refresh.click();
            await page.waitForTimeout(500);
            return await card.innerText();
          },
          { timeout: 90_000, intervals: [500] },
        )
        .toContain('Eliminada');
      await expect(card.getByRole('button', { name: 'Ver imagen' })).toHaveCount(0);
      await expect(page.locator('img.admin-evidence-image')).toHaveCount(0);
      const purgedHtml = await page.content();
      expect(purgedHtml).not.toContain('admin-retained/');
      expect(purgedHtml).not.toContain(evidenceSignature);
      await expect(page.locator('fc-admin-evidence-viewer img')).toHaveCount(0);
      void origin;
    } finally {
      await context.close();
    }
  });
});
