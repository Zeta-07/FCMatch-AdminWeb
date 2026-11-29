import { test, expect } from '@playwright/test';

// Pruebas visuales deterministas: no certifican la conexión con la API real.
test.beforeEach(async ({ context }) => {
  await context.route('**/api/v1/health', (route) =>
    route.fulfill({ json: { status: 'ok', service: 'fcmatch-api', database: 'connected' } }),
  );
});

for (const theme of ['dark', 'light']) {
  test(`Arena AdminWeb ${theme}: reflow, identidad, objetivos y zoom`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
    await page.goto('/sistema');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Base técnica de AdminWeb');
    await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const logo = page.getByRole('img', { name: 'FCMatch', exact: true });
      await expect(logo).toHaveCount(1);
      await expect(logo).toBeVisible();
      const dimensions = await logo.evaluate((element) => {
        const image = element as HTMLImageElement;
        const box = image.getBoundingClientRect();
        return {
          natural: image.naturalWidth / image.naturalHeight,
          rendered: box.width / box.height,
        };
      });
      expect(dimensions.rendered).toBeCloseTo(dimensions.natural, 2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(
        await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      for (const button of await page.getByRole('button').all()) {
        await button.scrollIntoViewIfNeeded();
        const box = await button.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
      }
      await page.screenshot({
        path: testInfo.outputPath(`synthetic-health-${theme}-${width}.png`),
      });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => (document.documentElement.style.zoom = '2'));
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
      true,
    );
    await page.screenshot({ path: testInfo.outputPath(`synthetic-health-${theme}-zoom200.png`) });
    const check = page.getByRole('button', { name: 'Comprobar conexión', exact: true });
    await check.scrollIntoViewIfNeeded();
    await expect(check).toBeVisible();
    await check.click();
    await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
    await page.evaluate(() => (document.documentElement.style.zoom = ''));
    expect(errors).toEqual([]);
  });
}

test('Arena AdminWeb: teclado, tema persistente y favicon con un único logo', async ({ page }) => {
  await page.goto('/sistema');
  await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  await page.keyboard.press('Tab');
  const toggle = page.getByRole('button', { name: 'Activar tema claro' });
  await expect(toggle).toBeFocused();
  expect(
    await toggle.evaluate((element) => {
      const button = element.shadowRoot?.querySelector('button') ?? element;
      return getComputedStyle(button).outlineStyle;
    }),
  ).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Comprobar conexión', exact: true })).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('img', { name: 'FCMatch', exact: true })).toHaveCount(1);
  await expect(page.getByRole('img', { name: 'FCMatch', exact: true })).toHaveAttribute(
    'src',
    'assets/branding/Logo.png',
  );
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    'href',
    'assets/branding/Logo.png',
  );
});

test('Arena AdminWeb: fallo, reintento y estado ocupado conservan semántica', async ({ page }) => {
  await page.route('**/api/v1/health', (route) => route.abort());
  await page.goto('/sistema');
  await expect(page.getByRole('status')).toHaveText('No se pudo conectar con la API.');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.unroute('**/api/v1/health');
  await page.route('**/api/v1/health', async (route) => {
    await gate;
    await route.fulfill({ status: 503, json: { status: 'error', database: 'disconnected' } });
  });
  try {
    const check = page.getByRole('button', { name: 'Comprobar conexión', exact: true });
    await check.click();
    await expect(check).toBeDisabled();
    release();
    await expect(page.getByRole('status')).toHaveText(
      'La API responde, pero PostgreSQL no está disponible.',
    );
    await expect(check).toBeEnabled();
    await page.unroute('**/api/v1/health');
    await check.click();
    await expect(page.getByRole('status')).toHaveText('API y PostgreSQL conectados.');
  } finally {
    release();
  }
});
