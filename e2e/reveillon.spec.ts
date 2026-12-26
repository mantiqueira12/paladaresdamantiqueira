import { expect, test } from '@playwright/test';

const ROUTE = '/jantar-de-reveillon-na-serra-da-mantiqueira/';

test('Réveillon esgotado agradece, preserva os menus e encerra pedidos', async ({ page }) => {
  await page.goto(ROUTE);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('esgotadas');
  await expect(page.locator('body')).not.toContainText('R$');
  await expect(page.locator('body')).not.toContainText('27/12');
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.locator('a[href="#pedido"]')).toHaveCount(0);
  await expect(page.locator('.menu-details')).toHaveCount(3);
  await page.locator('#classica summary').click();
  await expect(page.locator('#classica details')).toHaveAttribute('open', '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator('.opening-button').click();
  await expect(page).toHaveURL(/jantar-de-reveillon-na-serra-da-mantiqueira\/#menus$/);
});

test('campanha da home avisa que o Réveillon esgotou, sem chamada para pedido', async ({ page }) => {
  await page.goto('/');
  const campaign = page.getByRole('complementary', { name: 'Campanha em destaque' });
  await expect(campaign).toContainText('Ceias de Réveillon esgotadas');
  await expect(campaign.getByRole('link')).toHaveCount(0);
  await page.goto('/jantar-de-natal-na-serra-da-mantiqueira/');
  await expect(page.locator('#encomendar')).toContainText('24/12');
});
