import type { Talk } from '@/entities/talk';

export const ORDERS = [
  { code: 'added', name: 'Date added' },
  { code: 'release', name: 'Release date' },
  { code: 'scheduled', name: 'Scheduled date' },
  { code: 'title', name: 'Title' },
];

// starts has the times of the current schedule, which can have moved since a talk was saved
export const scheduledAt = (item: Talk, starts: Map<string, number>) => starts.get(item.guid) ?? Date.parse(item.date || '');

// Newest release first, the schedule from its start. Talks without the date come last
export function sortWatchlist(items: Talk[], order: string, starts: Map<string, number>): Talk[] {
  const byTitle = (a: Talk, b: Talk) => a.title.localeCompare(b.title);
  const start = (item: Talk) => scheduledAt(item, starts) || Infinity;
  const release = (item: Talk) => Date.parse(item.releaseDate || '') || -Infinity;
  if (order === 'title') return [...items].sort(byTitle);
  if (order === 'scheduled') return [...items].sort((a, b) => (start(a) - start(b)) || byTitle(a, b));
  // media.ccc.de only names the day of a release, so the later talk of a day counts as the newer one
  if (order === 'release') return [...items].sort((a, b) => (release(b) - release(a)) || (start(b) - start(a)) || byTitle(a, b));
  return items;
}
