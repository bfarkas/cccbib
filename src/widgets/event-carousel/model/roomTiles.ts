import type { LiveEvent, LiveRoom } from '@/entities/live-event';
import type { Talk } from '@/entities/talk';
import type { useTranslation } from '@/shared/i18n';
import type { TileDetails } from './types';
import { currentTalk, formatTime, nextTalk, progressOf } from '@/entities/live-event';

const PICTURE_MS = 60 * 1000;

// The pictures of the rooms change every minute under the same address
const fresh = (url: string, now: number) => `${url}?${Math.floor(now / PICTURE_MS)}`;

export function roomTiles(event: LiveEvent, rooms: LiveRoom[], now: number, t: ReturnType<typeof useTranslation>) {
  const details = new Map<string, TileDetails>();
  const nodes = rooms.map((room): Talk => {
    const talk = currentTalk(event, room.id, now);
    const next = nextTalk(event, room.id, now);
    const note = next && t('Next {time}: {title}', { time: formatTime(next.start), title: next.title });
    details.set(room.id, talk
      ? { meta: `${room.name} \u2022 ${t('until {time}', { time: formatTime(talk.end) })}`, note, live: true, progress: progressOf(talk, now) }
      : { meta: next ? t('Break') : t('No talk scheduled'), note, idle: true });
    return {
      guid: room.id, title: talk ? talk.title : room.name, description: talk ? talk.description : note, duration: 0, persons: talk ? talk.persons : [],
      images: { thumbUrl: fresh(room.thumb, now), posterUrl: fresh(room.poster, now) }, videos: [],
    };
  });
  return { rooms, details, events: { lectures: { nodes } } };
}
