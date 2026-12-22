import { expect, test } from '@playwright/test';

test('Natal esgotado agradece, leva ao Réveillon e não recebe pedidos', async ({ page }) => {
  await page.route('**/*', route => ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await page.goto('/jantar-de-natal-na-serra-da-mantiqueira/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('esgotadas');
  await expect(page.locator('body')).not.toContainText('R$');
  await expect(page.locator('body')).not.toContainText('Pedidos até 20/12');
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.locator('a[href="#pedido"]')).toHaveCount(0);
  await expect(page.locator('.menu-details')).toHaveCount(3);
  await page.locator('#classica summary').click();
  await expect(page.locator('#classica details')).toHaveAttribute('open', '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.locator('.opening-button').click();
  await expect(page).toHaveURL(/jantar-de-reveillon-na-serra-da-mantiqueira\/#menus$/);
});

test('Destaque na home leva ao Réveillon e a abertura usa foto ampla com enquadramento próximo', async ({ page }) => {
  await page.route('**/*', route => ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  await page.goto('/');
  const campaign = page.getByRole('complementary', { name: 'Campanha em destaque' });
  await expect(campaign).toBeVisible();
  expect(await campaign.evaluate(element => element.getBoundingClientRect().top < innerHeight / 2)).toBe(true);
  await expect(campaign).toContainText('Ceias de Natal esgotadas');
  await campaign.getByRole('link', { name: 'Ver ceias de Réveillon' }).click();
  await expect(page).toHaveURL(/jantar-de-reveillon-na-serra-da-mantiqueira\/#menus$/);
  await page.goto('/jantar-de-natal-na-serra-da-mantiqueira/');
  await expect(page.locator('#chef-em-casa')).toHaveCount(0);
  const image = page.locator('.natal-opening img');
  await expect(image).toHaveCount(1);
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const geometry = await image.evaluate((img: HTMLImageElement) => {
    const { width, height } = img.getBoundingClientRect();
    return { width, height, fit: getComputedStyle(img).objectFit };
  });
  expect(geometry.width).toBeGreaterThan(350);
  expect(geometry.height).toBeGreaterThan(450);
  expect(geometry.fit).toBe('cover');
  await expect(page.locator('.natal-opening')).not.toContainText('conceitual');
  await page.locator('#classica summary').click();
  await page.locator('#classica .inclusion a').click();
  await expect(page).toHaveURL(/#doces$/);
  await expect(page.locator('#doces')).toContainText('Fernanda Marton');
  await expect(page.locator('#doces')).toContainText('O trifle tem apresentação única');
});
