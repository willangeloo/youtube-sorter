import { expect, test } from '@playwright/test';
import { t } from '../../src/strings';
import {
  button, channelItem, channels, checkbox, expectVideos, fixturePath, goTo, openApp, sample, STUDY, TITLE, watchLater,
} from './helpers';

test('Y-Y1-01 pasting a /channel/ URL adds the channel with its title, once', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.channels);
  const url = page.getByRole('textbox', { name: t.channels.url });
  await url.fill(`https://www.youtube.com/channel/${STUDY}`);
  await button(page, t.channels.add).click();
  await expect(page.getByRole('status')).toContainText(t.channels.added(TITLE.study));
  await expect(channelItem(page, TITLE.study)).toBeVisible();

  await url.fill(`https://www.youtube.com/channel/${STUDY}`);
  await button(page, t.channels.add).click();
  await expect(page.getByRole('status')).toContainText(t.channels.alreadyThere(TITLE.study));
  await expect(channels(page)).toHaveCount(1);
});

test('Y-Y1-03 refused addresses show a message and add nothing', async ({ page }) => {
  await openApp(page);
  await goTo(page, t.nav.channels);
  const add = async (address: string, message: string) => {
    await page.getByRole('textbox', { name: t.channels.url }).fill(address);
    await button(page, t.channels.add).click();
    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText(t.channels.empty)).toBeVisible();
  };
  await add('https://example.com/not-a-channel', t.channels.errors.notChannel);
  await add('https://www.youtube.com/@nobody', t.channels.errors.notFound);
  await page.route('**/__yt/**', (route) => route.abort('internetdisconnected'));
  await add('https://www.youtube.com/@study', t.channels.errors.network);
});

test('Y-Y1-04 importing a Takeout file reports added and already there', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.channels);
  const file = page.getByLabel(t.channels.takeout);
  await file.setInputFiles(fixturePath('subscriptions.csv'));
  await expect(page.getByRole('status')).toContainText(t.channels.imported(4, 2));
  await expect(channels(page)).toHaveCount(6);

  await file.setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.from('Channel Id,Channel Url,Channel Title\n') });
  await expect(page.getByText(t.channels.takeoutEmpty)).toBeVisible();
  await expect(channels(page)).toHaveCount(6);
});

test('Y-Y1-06 search and remove a channel; Watch later keeps its video', async ({ page }) => {
  await openApp(page, sample());
  await watchLater(page, TITLE.rain).click();
  await goTo(page, t.nav.channels);
  const search = page.getByRole('searchbox', { name: t.channels.search });
  await search.fill('zzz');
  await expect(page.getByText(t.channels.noMatches)).toBeVisible();
  await search.fill('quiet');
  await expect(channels(page)).toHaveCount(1);

  const remove = button(page, `${t.channels.remove}: ${TITLE.study}`);
  const dialog = page.getByRole('dialog', { name: t.channels.confirmRemove(TITLE.study) });
  await remove.click();
  await button(dialog, t.cancel).click();
  await expect(dialog).toBeHidden();
  await expect(channelItem(page, TITLE.study)).toBeVisible();

  await remove.click();
  await button(dialog, t.channels.confirmRemoveButton).click();
  await search.fill('');
  await expect(channels(page)).toHaveCount(1);
  await goTo(page, t.nav.all);
  await expectVideos(page, [TITLE.match]);
  await goTo(page, t.nav.watchLater);
  await expectVideos(page, [TITLE.rain]);
});

test('Y-Y2-04 a channel is assigned to a category in two clicks', async ({ page }) => {
  await openApp(page, sample());
  await goTo(page, t.nav.channels);
  await button(page, `${t.channels.categories}: ${TITLE.sport}`).click();
  await checkbox(channelItem(page, TITLE.sport), 'Study').click();
  await goTo(page, 'Study');
  await expectVideos(page, [TITLE.match, TITLE.rain, TITLE.notes]);
});
