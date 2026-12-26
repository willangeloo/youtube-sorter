import { expect, test } from '@playwright/test';
import { emptyData, type UserData } from '../../src/core/model';
import { t } from '../../src/strings';

const STUDY = 'UCstudyFixture0000000000';
const SPORT = 'UCsportFixture0000000000';
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

test('Y-Y3-01 Y-Y3-03 choosing a category and refreshing shows its videos newest first', async ({ page }) => {
  const data: UserData = {
    ...emptyData(),
    categories: [{ id: 'c-study', name: 'Study', color: 'teal', favourite: false }],
    channels: [
      { id: STUDY, title: 'Quiet Study Room', categoryIds: ['c-study'] },
      { id: SPORT, title: 'Harbour Football', categoryIds: [] },
    ],
  };
  await page.clock.setFixedTime(new Date('2026-12-23T12:00:00Z'));
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.addInitScript((text) => localStorage.setItem('youtube-sorter:data', text), JSON.stringify(data));

  await page.goto('/');
  const nav = page.getByRole('navigation', { name: t.nav.label });
  await nav.getByRole('button', { name: 'Study', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Study' })).toBeVisible();
  await page.getByRole('button', { name: t.feed.refresh, exact: true }).click();

  const items = page.getByRole('list', { name: t.feed.list }).getByRole('listitem');
  const titles = [
    'Two hours of rain for reading',
    'How to take better notes',
    'Spaced repetition explained',
    'Reading list for winter',
    'Focus music, part 4',
  ];
  await expect(items).toHaveCount(titles.length);
  for (const [i, title] of titles.entries()) {
    const item = items.nth(i);
    await expect(item.getByRole('button', { name: title, exact: true })).toBeVisible();
    await expect(item).toContainText('Quiet Study Room');
  }
  await expect(items.first().locator('img')).toHaveAttribute('src', 'https://i.ytimg.com/vi/study1_fixt/mqdefault.jpg');
  await expect(items.nth(0)).toContainText('3 days ago');
  await expect(items.nth(1)).toContainText('6 days ago');
});
