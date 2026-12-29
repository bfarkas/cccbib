import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { ReliveEntry, StreamConference } from '../api/types';
import { json, liveEvent } from '../../../../tests/fixtures';

const MINUTE = 60 * 1000;
const NOW = Date.parse('2026-12-27T13:30:00+01:00');
const conference = (overrides: Partial<StreamConference> = {}): StreamConference => ({
  slug: '40c3', conference: '40C3', isCurrentlyStreaming: true, schedule: 'https://api.events.ccc.de/schedule.xml?room.tags=voc',
  groups: [{ group: 'Halls', rooms: [{ guid: 'a', slug: 's1', display: 'Hall A', thumb: '', poster: '', streams: [{ slug: 'hd-native', type: 'video', urls: { hls: { url: '//cdn/a.m3u8' } } }],
    talks: { current: { guid: 'now', title: 'From the streams', start: NOW / 1000, end: NOW / 1000 + 60 } } }] }],
  ...overrides,
});
const schedule = { schedule: { conference: { rooms: [{ name: 'Hall A', guid: 'a' }], days: [{ date: '2026-12-27', day_start: '2026-12-27T10:00:00+01:00', day_end: '2026-12-28T04:00:00+01:00',
  rooms: { 'Hall A': [{ guid: 'now', title: 'From the schedule', date: '2026-12-27T13:00:00+01:00', duration: '01:00' }] } }] } } };
const relive: ReliveEntry[] = [{ guid: 'now', status: 'live', playlist: '//cdn/r.m3u8', start: 0, mtime: 0, duration: 0 }];

let answers: Record<string, () => unknown>;
let requests: string[];
const load = async () => { vi.resetModules(); return import('./store'); };
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(NOW);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  answers = { 'streams/v2': () => [conference()], 'relive/40c3': () => relive, 'conferences/40c3': () => ({ events: [{ guid: 'released' }] }), 'schedule.json': () => schedule };
  requests = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const name = Object.keys(answers).find((part) => url.includes(part))!;
    requests.push(name);
    const answer = answers[name]();
    return answer === null ? json({}, 500) : json(answer);
  }));
});

test('the event is joined from the streams, the recordings and the schedule, and kept for the next start', async () => {
  const { useLiveEvent } = await load();
  const { result, unmount } = renderHook(useLiveEvent);
  expect(result.current).toEqual({ event: null, loaded: false });
  await wait(0);
  expect(result.current.event).toMatchObject({ title: '40C3', streaming: true, released: ['released'], talks: [{ title: 'From the schedule' }], relive: { now: { url: 'https://cdn/r.m3u8' } } });
  expect(JSON.parse(localStorage.getItem('live_event')!).talks).toHaveLength(1);

  requests = [];
  await wait(MINUTE);
  expect(requests).toEqual(['streams/v2']);
  await wait(4 * MINUTE);
  expect(requests).toContain('relive/40c3');
  expect(requests).not.toContain('schedule.json');
  // The talk moves
  answers['schedule.json'] = () => JSON.parse(JSON.stringify(schedule).replace('T13:00', 'T15:00'));
  await wait(5 * MINUTE);
  expect(requests).toContain('schedule.json');
  expect(result.current.event?.talks[0].start).toBe(Date.parse('2026-12-27T15:00:00+01:00'));

  // Failed recordings keep what is known
  answers['relive/40c3'] = () => null; answers['conferences/40c3'] = () => null;
  await wait(5 * MINUTE);
  expect(result.current.event).toMatchObject({ released: ['released'], relive: { now: {} } });

  answers['streams/v2'] = () => [];
  await wait(MINUTE);
  expect(result.current.event).toMatchObject({ streaming: false, talks: [{ guid: 'now' }] });
  unmount();
  requests = [];
  await wait(10 * MINUTE);
  expect(requests).toEqual([]);
});

test('without a schedule the talks of the streams list are shown', async () => {
  answers['streams/v2'] = () => [conference({ isCurrentlyStreaming: false, slug: 'other' }), conference({ schedule: undefined })];
  const { useLiveEvent } = await load();
  const first = renderHook(useLiveEvent);
  const second = renderHook(useLiveEvent);
  await wait(0);
  expect(first.result.current.event).toMatchObject({ slug: '40c3', days: [], talks: [{ title: 'From the streams' }] });
  second.unmount();
  answers['streams/v2'] = () => [conference({ isCurrentlyStreaming: false })];
  answers['schedule.json'] = () => null;
  await wait(MINUTE);
  expect(first.result.current.event).toMatchObject({ streaming: false, talks: [{ title: 'From the streams' }] });
});

test('offline the last copy is shown, but not as streaming', async () => {
  localStorage.setItem('live_event', JSON.stringify(liveEvent()));
  answers['streams/v2'] = () => null;
  const { useLiveEvent } = await load();
  const { result } = renderHook(useLiveEvent);
  expect(result.current.event).toMatchObject({ streaming: false, title: '40C3' });
  await wait(0);
  expect(result.current.loaded).toBe(true);
  expect(result.current.event?.talks).toHaveLength(6);
});

test.each(['{broken', '{"rooms":[]}'])('a damaged copy is ignored and a full storage is no problem: %s', async (stored) => {
  localStorage.setItem('live_event', stored);
  const { useLiveEvent } = await load();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  const { result } = renderHook(useLiveEvent);
  expect(result.current.event).toBeNull();
  await wait(0);
  expect(result.current.event).not.toBeNull();
});

test('nothing is loaded in the background and the clock moves on', async () => {
  const { useLiveEvent, useNow } = await load();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  renderHook(useLiveEvent);
  const clock = renderHook(useNow);
  await wait(MINUTE);
  expect(requests).toEqual([]);
  expect(clock.result.current).toBe(NOW + MINUTE);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  await wait(0);
  expect(requests).toContain('streams/v2');
});
