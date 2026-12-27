import type { ReliveEntry, Schedule, StreamConference } from './types';
import { API_BASE } from '@/shared/api';

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json() as Promise<T>;
}

export const fetchStreams = () => getJson<StreamConference[]>('https://streaming.media.ccc.de/streams/v2.json');
// The streams list links the XML file, the same address with .json has the data as JSON
export const fetchSchedule = (url: string) => getJson<Schedule>(url.replace(/\.xml(?=$|\?)/, '.json'));
export const fetchRelive = (slug: string) => getJson<ReliveEntry[]>(`https://cdn.c3voc.de/relive/${encodeURIComponent(slug)}/index.json`);
export const fetchReleased = (slug: string) => getJson<{ events?: { guid: string }[] }>(`${API_BASE}/conferences/${encodeURIComponent(slug)}`)
  .then(({ events }) => (events || []).map((event) => event.guid));
