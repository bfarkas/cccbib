import type { LiveEvent, LiveRoom, ProgrammeTalk, Relive } from '../model/types';
import type { ReliveEntry, Schedule, ScheduleEvent, StreamConference, StreamRoom } from './types';

const DESCRIPTION_LENGTH = 700;

const roomId = (room: StreamRoom) => room.guid || room.slug;
const secure = (url = '') => url.replace(/^(http:)?\/\//, 'https://');
const plain = (markdown: string) => markdown
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\*\*|__|^#+ /gm, '')
  .trim()
  .slice(0, DESCRIPTION_LENGTH);

function minutes(duration: string) {
  const [hours, rest] = duration.split(':').map(Number);
  return hours * 60 + rest;
}

export function toRooms(conference: StreamConference): LiveRoom[] {
  const rooms: LiveRoom[] = [];
  (conference.groups || []).forEach(({ group, rooms: members }) => (members || []).forEach((room) => {
    const videos = (room.streams || []).filter((stream) => stream.type === 'video' && stream.urls?.hls);
    // The HD playlist holds the smaller sizes and all audio tracks too
    const stream = videos.find(({ slug }) => slug === 'hd-native') || videos[0];
    if (stream) rooms.push({ id: roomId(room), name: room.display, group, thumb: secure(room.thumb), poster: secure(room.poster), hls: secure(stream.urls!.hls!.url) });
  }));
  return rooms;
}

// Only what the streams list says about now and next, for an event whose schedule cannot be read
export function talksFromStreams(conference: StreamConference): ProgrammeTalk[] {
  return (conference.groups || []).flatMap(({ rooms }) => rooms || []).flatMap((room) => [room.talks?.current, room.talks?.next].flatMap((talk) => (talk && talk.guid ? [{
    guid: talk.guid, title: talk.title || '', room: roomId(room), start: talk.start * 1000, end: talk.end * 1000, day: 0,
    track: talk.track || '', language: '', interpretations: [], persons: talk.speaker ? [talk.speaker] : [], description: '',
  }] : [])));
}

export function fromSchedule(data: Schedule, rooms: LiveRoom[]): Pick<LiveEvent, 'days' | 'talks'> {
  const { conference } = data.schedule;
  const streamed = new Set(rooms.map((room) => room.id));
  const roomIds = new Map((conference.rooms || []).map(({ name, guid }) => [name, guid]));
  const colors = new Map((conference.tracks || []).map(({ name, color }) => [name, color]));
  const toTalk = (event: ScheduleEvent, room: string, day: number): ProgrammeTalk => {
    const start = Date.parse(event.date);
    return {
      guid: event.guid, title: event.title, room, start, end: event.end ? Date.parse(event.end) : start + minutes(event.duration) * 60000, day,
      track: event.track || '', color: colors.get(event.track || ''), language: event.language || '', interpretations: event.interpretations || [],
      persons: (event.persons || []).map((person) => person.public_name || person.name || '').filter(Boolean),
      description: plain(event.abstract || event.description || ''),
    };
  };
  const talks = conference.days.flatMap((day, index) => Object.keys(day.rooms).flatMap((name) => {
    const id = roomIds.get(name);
    return id && streamed.has(id) ? day.rooms[name].map((event) => toTalk(event, id, index)) : [];
  })).filter((talk) => talk.end > talk.start);
  return {
    days: conference.days.map((day) => ({ date: day.date, start: Date.parse(day.day_start), end: Date.parse(day.day_end) })),
    talks: talks.sort((a, b) => a.start - b.start),
  };
}

export function toRelive(entries: ReliveEntry[]) {
  const relive: Record<string, Relive> = {};
  entries.forEach(({ guid, status, playlist, thumbnail, start, mtime, duration }) => {
    if (guid && playlist && status !== 'not_running') relive[guid] = { url: secure(playlist), thumb: thumbnail && secure(thumbnail), offset: Math.max(0, start - (mtime - duration)) || 0 };
  });
  return relive;
}
