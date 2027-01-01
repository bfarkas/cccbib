import type { Talk } from '@/entities/talk';

export const ORDERS = [
  { code: 'added', name: 'Date added' },
  { code: 'release', name: 'Release date' },
  { code: 'scheduled', name: 'Scheduled date' },
  { code: 'title', name: 'Title' },
  { code: 'duration', name: 'Duration' },
];

export const scheduledAt = (item: Talk) => Date.parse(item.date || '');

// Newest release first, the schedule from its start, the shortest talk first. Talks without the value come last
export function sortWatchlist(items: Talk[], order: string): Talk[] {
  const byTitle = (a: Talk, b: Talk) => a.title.localeCompare(b.title);
  const start = (item: Talk) => scheduledAt(item) || Infinity;
  const release = (item: Talk) => Date.parse(item.releaseDate || '') || -Infinity;
  if (order === 'title') return [...items].sort(byTitle);
  if (order === 'scheduled') return [...items].sort((a, b) => (start(a) - start(b)) || byTitle(a, b));
  // media.ccc.de only names the day of a release, so the later talk of a day counts as the newer one
  if (order === 'release') return [...items].sort((a, b) => (release(b) - release(a)) || (start(b) - start(a)) || byTitle(a, b));
  if (order === 'duration') return [...items].sort((a, b) => ((a.duration || Infinity) - (b.duration || Infinity)) || byTitle(a, b));
  return items;
}
