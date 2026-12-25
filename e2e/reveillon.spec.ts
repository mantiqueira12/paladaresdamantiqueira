import { expect, test } from '@playwright/test';

test('Réveillon encerra vendas e mantém atendimento e menus acessíveis', async ({ page }) => {
  await page.goto('/jantar-de-reveillon-na-serra-da-mantiqueira/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('vagas encerradas');
  for (const id of ['classica', 'celebracao', 'reserva']) {
    const menu = page.locator('#' + id + ' details');
    await menu.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(menu.locator('.menu-content')).toBeVisible();
  }
  await expect(page.locator('form, a[href="#pedido"]')).toHaveCount(0);
  await expect(page.locator('#encomendar')).toContainText('pedido confirmado');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('home encerra o destaque de campanha', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('complementary', { name: 'Campanha em destaque' })).toHaveCount(0);
});
