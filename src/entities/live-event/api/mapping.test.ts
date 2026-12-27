import { expect, test } from 'vitest';
import type { Schedule, StreamConference } from './types';
import { fromSchedule, talksFromStreams, toRelive, toRooms } from './mapping';

const hls = (url: string) => ({ hls: { url } });
const conference: StreamConference = {
  slug: '40c3', conference: '40C3', isCurrentlyStreaming: true,
  groups: [{ group: 'Halls', rooms: [
    { guid: 'a', slug: 's1', display: 'Hall A', thumb: '//cdn/a.jpg', poster: 'http://cdn/a-big.jpg', streams: [
      { slug: 'sd-native', type: 'video', urls: hls('//cdn/sd.m3u8') }, { slug: 'hd-native', type: 'video', urls: hls('//cdn/hd.m3u8') }, { slug: 'audio', type: 'audio', urls: hls('//cdn/audio.m3u8') },
    ], talks: { current: { guid: 't1', title: 'Now', speaker: 'Ada', track: 'Art', start: 10, end: 20 }, next: { guid: 't2', start: 20, end: 30 } } },
    { guid: null, slug: 'stage', display: 'Stage', thumb: '//cdn/s.jpg', poster: '//cdn/s.jpg', streams: [{ slug: 'sd', type: 'video', urls: hls('//cdn/stage.m3u8') }], talks: { current: { start: 1, end: 2 }, next: null } },
    { guid: 'sound', slug: 'sound', display: 'Audio only', thumb: '', poster: '', streams: [{ slug: 'audio', type: 'audio', urls: hls('//cdn/audio.m3u8') }] },
    { guid: 'none', slug: 'none', display: 'Nothing', thumb: '', poster: '' },
  ] }, { group: 'Empty' }],
};

test('rooms with a video stream are kept, in the best size and over https', () => {
  expect(toRooms(conference)).toEqual([
    { id: 'a', name: 'Hall A', group: 'Halls', thumb: 'https://cdn/a.jpg', poster: 'https://cdn/a-big.jpg', hls: 'https://cdn/hd.m3u8' },
    { id: 'stage', name: 'Stage', group: 'Halls', thumb: 'https://cdn/s.jpg', poster: 'https://cdn/s.jpg', hls: 'https://cdn/stage.m3u8' },
  ]);
  expect(toRooms({ ...conference, groups: undefined })).toEqual([]);
});

test('without a schedule the streams list names the talks, breaks have no ID', () => {
  expect(talksFromStreams(conference).map(({ guid, title, room, start, persons }) => [guid, title, room, start, persons])).toEqual([['t1', 'Now', 'a', 10000, ['Ada']], ['t2', '', 'a', 20000, []]]);
  expect(talksFromStreams({ ...conference, groups: undefined })).toEqual([]);
});

test('the schedule keeps the talks of the streamed rooms in order of time', () => {
  const event = { guid: 't1', title: 'Late', date: '2026-12-27T14:00:00+01:00', duration: '01:30' };
  const schedule = { schedule: { conference: {
    rooms: [{ name: 'Hall A', guid: 'a' }, { name: 'Workshop', guid: 'w' }], tracks: [{ name: 'Art', color: '#fff' }],
    days: [{ date: '2026-12-27', day_start: '2026-12-27T10:00:00+01:00', day_end: '2026-12-28T04:00:00+01:00', rooms: {
      'Hall A': [event, { ...event, guid: 't0', title: 'Early', date: '2026-12-27T11:00:00+01:00', end: '2026-12-27T11:40:00+01:00', track: 'Art', language: 'de', interpretations: ['en'],
        persons: [{ public_name: 'Ada' }, { name: 'Bob' }, {}], abstract: '# Title\nSee [the **page**](https://ccc.de)' }, { ...event, guid: 'empty', duration: '00:00' }],
      Workshop: [{ ...event, guid: 'w1' }], Unknown: [{ ...event, guid: 'u1' }],
    } }],
  } } } as unknown as Schedule;
  const { days, talks } = fromSchedule(schedule, toRooms(conference));
  expect(days).toHaveLength(1);
  expect(talks.map(({ guid }) => guid)).toEqual(['t0', 't1']);
  expect(talks[0]).toMatchObject({ room: 'a', day: 0, color: '#fff', interpretations: ['en'], persons: ['Ada', 'Bob'], description: 'Title\nSee the page' });
  expect(talks[1].end - talks[1].start).toBe(90 * 60000);
  const bare = { schedule: { conference: { days: schedule.schedule.conference.days } } } as unknown as Schedule;
  expect(fromSchedule(bare, []).talks).toEqual([]);
});

test('a ReLive recording knows where its talk begins', () => {
  const entry = { guid: 'g', status: 'recorded', playlist: '//cdn/1.m3u8', thumbnail: '//cdn/1.jpg', start: 1000, mtime: 4000, duration: 3900 };
  expect(toRelive([
    entry, { ...entry, guid: 'late', thumbnail: undefined, duration: 500 }, { ...entry, guid: 'waiting', status: 'not_running' }, { ...entry, guid: undefined }, { ...entry, guid: 'x', playlist: undefined },
    { ...entry, guid: 'unknown', duration: undefined as never },
  ])).toEqual({
    g: { url: 'https://cdn/1.m3u8', thumb: 'https://cdn/1.jpg', offset: 900 }, late: { url: 'https://cdn/1.m3u8', thumb: undefined, offset: 0 }, unknown: { url: 'https://cdn/1.m3u8', thumb: 'https://cdn/1.jpg', offset: 0 },
  });
});
