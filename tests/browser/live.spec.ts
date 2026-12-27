import { expect, test, type Page } from '@playwright/test';
const { fixture } = require('./fixtures.cjs') as { fixture: (url: string, body?: string, method?: string) => { contentType: string; body: string | Buffer } | null };

const MINUTE = 60 * 1000;
const json = (body: unknown) => ({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });

// Two halls with a talk that runs right now and one an hour later
async function open(page: Page) {
  const now = Date.now();
  const halls = ['One', 'Two'];
  const talk = (hall: string, title: string, start: number) => ({ guid: `${title}-${hall}`, title: `${title} in ${hall}`, date: new Date(start).toISOString(), duration: '00:40', track: 'Security', language: 'de', interpretations: ['en'], persons: [{ public_name: 'Ada' }], abstract: 'About it' });
  const day = { date: '2026-12-27', day_start: new Date(now - 600 * MINUTE).toISOString(), day_end: new Date(now + 600 * MINUTE).toISOString(),
    rooms: Object.fromEntries(halls.map((hall) => [hall, [talk(hall, 'Finished', now - 90 * MINUTE), talk(hall, 'Running', now - 20 * MINUTE), talk(hall, 'Later', now + 60 * MINUTE)]])) };
  await page.route((url) => url.hostname !== '127.0.0.1', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'streaming.media.ccc.de') {
      await route.fulfill(json([{ slug: 'camp', conference: 'Camp', isCurrentlyStreaming: true, schedule: 'https://api.events.ccc.de/schedule.xml', groups: [{ group: 'Halls', rooms: halls.map((hall) => ({
        guid: hall, slug: hall, display: hall, thumb: '//static.media.ccc.de/fixture.svg', poster: '//static.media.ccc.de/fixture.svg', streams: [{ slug: 'hd-native', type: 'video', urls: { hls: { url: '//static.media.ccc.de/fixture.webm' } } }] })) }] }]));
    } else if (url.hostname === 'api.events.ccc.de') {
      await route.fulfill(json({ schedule: { conference: { rooms: halls.map((hall) => ({ name: hall, guid: hall })), tracks: [], days: [day] } } }));
    } else if (url.hostname === 'cdn.c3voc.de') {
      await route.fulfill(json([{ guid: 'Finished-One', status: 'recorded', playlist: '//static.media.ccc.de/fixture.webm', thumbnail: '//static.media.ccc.de/fixture.svg', start: 0, mtime: 0, duration: 0 }]));
    } else if (url.pathname === '/public/conferences/camp') await route.fulfill(json({ events: [] }));
    else {
      const answer = fixture(url.href, route.request().postData() || '', route.request().method());
      if (answer) await route.fulfill({ ...answer, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
      else await route.abort();
    }
  });
  await page.goto('/');
  await expect(page.locator('.carouselTitle').first()).toHaveText('Live now');
}
const menu = (page: Page, label: string) => page.locator('.sidebarItem').filter({ hasText: label }).click();

test('a running talk opens from home, and the channel keys change the room', async ({ page }) => {
  await open(page);
  await expect(page.locator('.preview-title')).toHaveText('Running in One');
  await page.keyboard.press('Enter');
  await expect(page.locator('.player-wrapper .playerUI__title')).toHaveText('Running in One');
  await expect.poll(() => page.locator('video.player-video').evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
  await page.keyboard.press('PageUp');
  await expect(page.locator('.player-wrapper .playerUI__title')).toHaveText('Running in Two');
});

test('the live screen has the rooms and the finished talks', async ({ page }) => {
  await open(page);
  await menu(page, 'Live');
  await expect(page.locator('.liveView .carouselTitle')).toHaveText(['Halls', 'Just finished']);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.liveView .preview-title')).toHaveText('Finished in One');
});

test('the schedule fits the screen, and a saved talk is in the watchlist', async ({ page }) => {
  await open(page);
  await menu(page, 'Schedule');
  await expect(page.locator('.guideTalk--focused')).toContainText('Running in One');
  const [head, tabs, grid] = await Promise.all(['.scheduleView .title', '.guideTabs', '.guide'].map((selector) => page.locator(selector).boundingBox()));
  expect(head!.y + head!.height).toBeLessThanOrEqual(tabs!.y);
  expect(tabs!.y + tabs!.height).toBeLessThanOrEqual(grid!.y);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('.talkSheet h2')).toHaveText('Later in One');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('.guideTalk--focused')).toContainText('Watchlist');
  await menu(page, 'Watchlist');
  await expect(page.locator('.listItem')).toContainText('Later in One');
});

test('the page is transparent above the picture of the Samsung player', async ({ page }) => {
  await page.addInitScript(() => {
    const avplay = new Proxy({}, { get: (_target, name) => (name === 'prepareAsync' ? (done: () => void) => done() : name === 'getTotalTrackInfo' ? () => [] : () => 0) });
    Object.assign(window, { webapis: { avplay } });
  });
  await open(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('.player-video--avplay')).toBeAttached();
  const covers = await page.evaluate(() => {
    const result: string[] = [];
    for (let element: Element | null = document.querySelector('.player-video--avplay'); element; element = element.parentElement) {
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      if (backgroundColor !== 'rgba(0, 0, 0, 0)' || backgroundImage !== 'none') result.push(`${element.tagName}.${element.className}`);
    }
    return result;
  });
  expect(covers).toEqual([]);
});
