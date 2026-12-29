import type { LiveEvent } from './types';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { fetchReleased, fetchRelive, fetchSchedule, fetchStreams } from '../api/requests';
import { fromSchedule, talksFromStreams, toRelive, toRooms } from '../api/mapping';

const CACHE_KEY = 'live_event';
const STREAMS_MS = 60 * 1000;
const RECORDINGS_MS = 5 * 60 * 1000;
const SCHEDULE_MS = 10 * 60 * 1000;
const CLOCK_MS = 15 * 1000;

interface State { event: LiveEvent | null; loaded: boolean }
let state: State = { event: null, loaded: false };
let scheduleFor = '';
let scheduleAt = -Infinity;
let recordingsAt = -Infinity;
let running: Promise<void> | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function publish(event: LiveEvent | null) {
  state = { event, loaded: true };
  listeners.forEach((notify) => notify());
}

function readCache(): LiveEvent | null {
  try {
    const event = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as LiveEvent | null;
    return event && [event.rooms, event.days, event.talks, event.released].every(Array.isArray) && event.relive ? { ...event, streaming: false } : null;
  } catch (error) {
    return null;
  }
}

function writeCache(event: LiveEvent) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(event));
  } catch (error) {
    console.error('Could not keep the schedule', error);
  }
}

const optional = <T,>(request: Promise<T>) => request.catch((error) => {
  console.error('Live event request failed', error);
  return null;
});

async function load() {
  const conferences = await fetchStreams();
  const conference = conferences.find((item) => item.isCurrentlyStreaming) || conferences[0];
  if (!conference) {
    publish(state.event && { ...state.event, streaming: false });
    return;
  }
  const { slug } = conference;
  const known = state.event?.slug === slug ? state.event : null;
  const rooms = toRooms(conference);
  let event: LiveEvent = {
    slug, title: conference.conference, streaming: conference.isCurrentlyStreaming, rooms,
    days: known?.days || [], talks: known?.talks || [], relive: known?.relive || {}, released: known?.released || [],
  };
  // Without days the talks are only what the streams list knows, so they are replaced every time
  if (event.days.length === 0) event.talks = talksFromStreams(conference);
  publish(event);

  const now = Date.now();
  const newEvent = scheduleFor !== slug;
  if (newEvent || now - recordingsAt >= RECORDINGS_MS) {
    const [relive, released] = await Promise.all([optional(fetchRelive(slug)), optional(fetchReleased(slug))]);
    if (relive || released) recordingsAt = now;
    event = { ...event, relive: relive ? toRelive(relive) : event.relive, released: released || event.released };
  }
  if (conference.schedule && (newEvent || now - scheduleAt >= SCHEDULE_MS)) {
    const schedule = await optional(fetchSchedule(conference.schedule).then((data) => fromSchedule(data, rooms)));
    if (schedule && schedule.talks.length > 0) {
      scheduleAt = now;
      scheduleFor = slug;
      event = { ...event, ...schedule };
    }
  }
  publish(event);
  writeCache(event);
}

function refresh() {
  if (document.hidden || running) return;
  running = load().catch((error) => {
    console.error('Could not load the streams', error);
    publish(state.event);
  }).finally(() => { running = null; });
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    if (!state.event) state = { ...state, event: readCache() };
    refresh();
    timer = setInterval(refresh, STREAMS_MS);
    document.addEventListener('visibilitychange', refresh);
  }
  return () => {
    listeners.delete(notify);
    if (listeners.size > 0) return;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export const useLiveEvent = () => useSyncExternalStore(subscribe, () => state);

export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(clock);
  }, []);
  return now;
}
