import type { LiveEvent, LiveRoom, ProgrammeTalk } from '@/entities/live-event';
import { phaseOf } from '@/entities/live-event';

export const MINUTE = 60 * 1000;
export const HALF_HOUR = 30 * MINUTE;
// Wide enough to read the title of a 40 minute talk
export const PIXELS_PER_MINUTE = 9;
export const LANE_WIDTH = 1560;
const LANE_MS = LANE_WIDTH / PIXELS_PER_MINUTE * MINUTE;

export interface Guide {
  day: number;
  // The highlighted talk
  guid: string;
  // The time that up and down keep to, so moving between rooms does not drift
  at: number;
  // The left edge of the visible part
  from: number;
  tabs: boolean;
}

export const laneOf = (event: LiveEvent, room: string, day: number) => event.talks.filter((talk) => talk.room === room && talk.day === day);
// Some stages stream without a published programme
export const guideRooms = (event: LiveEvent): LiveRoom[] => event.rooms.filter(({ id }) => event.talks.some((talk) => talk.room === id));
export const isVisible = (talk: ProgrammeTalk, from: number) => talk.end > from && talk.start < from + LANE_MS;

const distance = (talk: ProgrammeTalk, at: number) => (at < talk.start ? talk.start - at : at >= talk.end ? at - talk.end + 1 : 0);
const nearest = (lane: ProgrammeTalk[], at: number) => lane.reduce((best, talk) => (distance(talk, at) < distance(best, at) ? talk : best));

export function focusTalk(guide: Guide, talk: ProgrammeTalk, now: number, keepTime = false): Guide {
  const cutOff = talk.start < guide.from && !(keepTime && talk.end - guide.from > 20 * MINUTE);
  const beyond = Math.min(talk.end, talk.start + 60 * MINUTE) > guide.from + LANE_MS;
  return {
    ...guide, guid: talk.guid, tabs: false,
    at: keepTime ? guide.at : phaseOf(talk, now) === 'now' ? now : talk.start,
    from: cutOff || beyond ? Math.floor((talk.start - HALF_HOUR) / HALF_HOUR) * HALF_HOUR : guide.from,
  };
}

export function openDay(event: LiveEvent, day: number, now: number, room?: string): Guide | null {
  const talks = event.talks.filter((talk) => talk.day === day);
  if (talks.length === 0) return null;
  const rooms = guideRooms(event).map(({ id }) => laneOf(event, id, day)).filter((lane) => lane.length > 0);
  const lane = rooms.find(([first]) => first.room === room) || rooms[0];
  if (!lane) return null;
  const start = Math.min(...talks.map((talk) => talk.start));
  const end = Math.max(...talks.map((talk) => talk.end));
  return focusTalk({ day, guid: '', at: 0, from: 0, tabs: false }, nearest(lane, now >= start && now < end ? now : start), now);
}

export function openToday(event: LiveEvent, now: number): Guide | null {
  const days = [...new Set(event.talks.map(({ day }) => day))].sort((a, b) => a - b);
  const today = days.find((day) => event.talks.some((talk) => talk.day === day && talk.end > now));
  return days.length > 0 ? openDay(event, today === undefined ? days[days.length - 1] : today, now) : null;
}

export function moveRoom(event: LiveEvent, guide: Guide, talk: ProgrammeTalk, step: number, now: number): Guide {
  const rooms = guideRooms(event);
  let index = rooms.findIndex(({ id }) => id === talk.room) + step;
  while (rooms[index] && laneOf(event, rooms[index].id, guide.day).length === 0) index += step;
  if (index < 0) return { ...guide, tabs: true };
  if (!rooms[index]) return guide;
  return focusTalk(guide, nearest(laneOf(event, rooms[index].id, guide.day), guide.at), now, true);
}
