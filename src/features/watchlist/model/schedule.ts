import type { ProgrammeTalk } from '@/entities/live-event';
import { readWatchlist, writeWatchlist } from './watchlist';

// Talks without a recording take over what the schedule says now. One that left the schedule keeps its last time
export function followSchedule(talks: ProgrammeTalk[]) {
  const programme = new Map(talks.map((talk) => [talk.guid, talk]));
  let changed = false;
  const watchlist = readWatchlist().map((item) => {
    const talk = item.videos.length === 0 && programme.get(item.guid);
    if (!talk) return item;
    const current = { title: talk.title, date: new Date(talk.start).toISOString(), duration: Math.round((talk.end - talk.start) / 1000) };
    if (item.title === current.title && item.date === current.date && item.duration === current.duration) return item;
    changed = true;
    return { ...item, ...current };
  });
  if (!changed) return;
  try {
    writeWatchlist(watchlist);
  } catch (err) {
    console.error('Error updating watchlist:', err);
  }
}
