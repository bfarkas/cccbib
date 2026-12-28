import { expect, test, vi } from 'vitest';
import { json, talk } from '../../../../tests/fixtures';
import { refreshWatchlist } from './refresh';
import { addToWatchlistStore, readWatchlist, writeWatchlist } from './watchlist';

const recording = { recording_url: 'https://cdn.media.ccc.de/a.mp4', mime_type: 'video/mp4', language: 'deu' };
const released = { slug: 'a', title: 'Released', length: 60, date: '2020-01-01T10:00:00Z', release_date: '2020-01-02', recordings: [recording] };

test('talks of the past get their recording and dates, the others stay as they are', async () => {
  const upcoming = talk({ guid: 'upcoming', videos: [], date: new Date(Date.now() + 3600000).toISOString() });
  const done = talk({ guid: 'done', releaseDate: '2020-01-02' });
  for (const item of [talk({ guid: 'out', videos: [] }), talk({ guid: 'missing', videos: [] }), talk({ guid: 'empty', videos: [] }), talk({ guid: 'broken' }), upcoming, done]) addToWatchlistStore(item);
  const before = readWatchlist();
  const fetching = vi.fn(async (url: string) => {
    if (url.endsWith('/missing')) return json({}, 404);
    if (url.endsWith('/empty')) return json({ ...released, recordings: [] });
    return json({ ...released, guid: 'other', title: url.endsWith('/broken') ? null : 'Released' });
  });
  vi.stubGlobal('fetch', fetching);
  await refreshWatchlist();
  expect(fetching).toHaveBeenCalledTimes(4);
  const [out, ...rest] = readWatchlist();
  expect(out).toMatchObject({ guid: 'out', title: 'Released', releaseDate: '2020-01-02', addedAt: before[0].addedAt, videos: [{ url: recording.recording_url }] });
  expect(rest).toEqual(before.slice(1));
});

test('a talk removed during the request stays removed, and a full storage loses nothing', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  writeWatchlist([talk({ guid: 'out', videos: [] })]);
  vi.stubGlobal('fetch', vi.fn(async () => { writeWatchlist([]); return json(released); }));
  await refreshWatchlist();
  expect(readWatchlist()).toEqual([]);
  writeWatchlist([talk({ guid: 'out', videos: [] })]);
  vi.stubGlobal('fetch', vi.fn(async () => json(released)));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('full'); });
  await expect(refreshWatchlist()).resolves.toBeUndefined();
  expect(readWatchlist()).toHaveLength(1);
});
