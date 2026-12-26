import { expect, test, type Page } from '@playwright/test';
import { t } from '../../src/strings';
import { button, goTo, nav, openApp, sample } from './helpers';

const items = (page: Page) => page.getByRole('list', { name: t.categories.list, exact: true }).getByRole('listitem');

async function create(page: Page, name: string) {
  await page.getByRole('textbox', { name: t.categories.name }).fill(name);
  await button(page, t.categories.create).click();
}

test('Y-Y2-01 create, rename, reorder and delete a category', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.manageCategories);
  await create(page, 'Study');
  await create(page, 'Chill');
  await expect(items(page)).toHaveCount(2);

  await button(page, `${t.categories.rename}: Chill`).click();
  await page.getByRole('textbox', { name: t.categories.newName('Chill') }).fill('Relax');
  await button(page, t.categories.save).click();
  await button(page, `${t.categories.moveUp}: Relax`).click();
  await expect(items(page).first()).toContainText('Relax');
  await expect(nav(page).getByRole('button', { name: /^(Relax|Study)$/ })).toHaveText(['Relax', 'Study']);

  await button(page, `${t.categories.remove}: Relax`).click();
  const dialog = page.getByRole('dialog', { name: t.categories.confirmDelete('Relax') });
  await button(dialog, t.categories.confirmDeleteButton).click();
  await expect(items(page)).toHaveCount(1);
  await expect(button(nav(page), 'Relax')).toHaveCount(0);
});

test('Y-Y2-01 a double click on Create makes one category without an error', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.manageCategories);
  await page.getByRole('textbox', { name: t.categories.name }).fill('Study');
  await button(page, t.categories.create).dblclick();
  await expect(button(nav(page), 'Study')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('');
});

test('Y-Y2-01 duplicate and too long names are refused', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.manageCategories);
  await create(page, 'sTUDY');
  await expect(page.getByText(t.categories.problems.duplicate)).toBeVisible();
  await create(page, '   ');
  await expect(page.getByText(t.categories.problems.length)).toBeVisible();
  await expect(items(page)).toHaveCount(1);
});
