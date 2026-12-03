import { expect, test } from '@playwright/test';

test('kind-app laadt op iPad: Nederlands, label "computer", geen hash, geen fouten', async ({ page }) => {
  const fouten: string[] = [];
  page.on('console', (bericht) => {
    if (bericht.type() === 'error') fouten.push(bericht.text());
  });
  page.on('pageerror', (fout) => fouten.push(fout.message));

  const antwoord = await page.goto('/kind/?intro=over');
  expect(antwoord?.status()).toBe(200);
  expect(antwoord?.headers()['content-security-policy']).toContain("default-src 'self'");

  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.getByTestId('label-computer')).toHaveText('computer');
  await expect(page.getByTestId('label-computer')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  expect(page.viewportSize()).toEqual({ width: 810, height: 1080 });
  expect(fouten).toEqual([]);
});

test('server draait in Thuis-modus en kent geen beheerscherm', async ({ request }) => {
  const gezondheid = await request.get('/api/gezondheid');
  expect(await gezondheid.json()).toMatchObject({ status: 'ok', modus: 'thuis' });
  expect((await request.get('/beheer/')).status()).toBe(404);
  expect((await request.get('/ouder/')).status()).toBe(200);
});
