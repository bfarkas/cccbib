import type { Conference } from '@/entities/conference';
import type { LiveEvent, ProgrammeTalk } from '@/entities/live-event';
import type { Talk } from '@/entities/talk';

export function talk(overrides: Partial<Talk> = {}): Talk {
  return {
    guid: 'talk', slug: 'talk', title: 'Test talk', description: 'Talk description', duration: 600,
    viewCount: 12, persons: ['Speaker'], conference_title: 'Test conference',
    images: { thumbUrl: 'https://static.media.ccc.de/thumb.svg', posterUrl: 'https://static.media.ccc.de/poster.svg' },
    videos: [{ url: 'https://static.media.ccc.de/test.webm', mimeType: 'video/webm', language: 'deu', width: 640, height: 480 }],
    subtitles: [], ...overrides,
  };
}

export function conference(overrides: Partial<Conference> = {}): Conference {
  return { id: 'conf', title: 'Test conference', lectures: { nodes: [talk()] }, ...overrides };
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

export function media(video: HTMLVideoElement, values: Partial<HTMLVideoElement> = {}) {
  for (const [key, value] of Object.entries({ duration: 600, readyState: 4, videoWidth: 640, videoHeight: 480, paused: false, ended: false, ...values })) {
    Object.defineProperty(video, key, { configurable: true, writable: true, value });
  }
  return video;
}

const NOON = Date.parse('2026-12-27T12:00:00+01:00');
const HOUR = 60 * 60 * 1000;
export const programmeTalk = (overrides: Partial<ProgrammeTalk> = {}): ProgrammeTalk => ({
  guid: 'talk', title: 'Test talk', room: 'a', start: NOON, end: NOON + HOUR, day: 0, track: 'Security', color: '#123456', language: 'de', interpretations: ['en', 'fr'],
  persons: ['Speaker'], description: 'Talk description', ...overrides,
});

// Two halls with a talk each at 13:00 and one stage without a programme
export function liveEvent(overrides: Partial<LiveEvent> = {}): LiveEvent {
  const room = (id: string, name: string, group: string) => ({ id, name, group, thumb: `https://cdn.c3voc.de/${id}.jpg`, poster: `https://cdn.c3voc.de/${id}-big.jpg`, hls: `https://cdn.c3voc.de/hls/${id}.m3u8` });
  return {
    slug: '40c3', title: '40C3', streaming: true,
    rooms: [room('a', 'Hall A', 'Halls'), room('b', 'Hall B', 'Halls'), room('c', 'Stage C', 'Stages')],
    days: [{ date: '2026-12-27', start: NOON, end: NOON + 12 * HOUR }, { date: '2026-12-28', start: NOON + 24 * HOUR, end: NOON + 36 * HOUR }],
    talks: [
      programmeTalk({ guid: 'past-a', title: 'Past A' }),
      programmeTalk({ guid: 'now-a', title: 'Running A', start: NOON + HOUR, end: NOON + 2 * HOUR }),
      programmeTalk({ guid: 'now-b', title: 'Running B', room: 'b', start: NOON + HOUR, end: NOON + 2 * HOUR, interpretations: [] }),
      programmeTalk({ guid: 'next-a', title: 'Next A', start: NOON + 3 * HOUR, end: NOON + 4 * HOUR }),
      programmeTalk({ guid: 'late-a', title: 'Late A', start: NOON + 9 * HOUR, end: NOON + 10 * HOUR }),
      programmeTalk({ guid: 'second-b', title: 'Second day B', room: 'b', day: 1, start: NOON + 24 * HOUR, end: NOON + 25 * HOUR }),
    ],
    relive: {
      'past-a': { url: 'https://cdn.c3voc.de/relive/40c3/1/index.m3u8', thumb: 'https://cdn.c3voc.de/relive/40c3/1/thumb.jpg', offset: 900 },
      'now-a': { url: 'https://cdn.c3voc.de/relive/40c3/2/index.m3u8', offset: 890 },
    },
    released: [], ...overrides,
  };
}
