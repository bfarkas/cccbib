import type { Talk } from '@/entities/talk';
import { fetchTalkByGuid, isTalk } from '@/entities/talk';
import { readWatchlist, writeWatchlist } from './watchlist';

const PARALLEL = 3;

const isOver = ({ date, duration }: Talk) => !date || Date.parse(date) + duration * 1000 < Date.now();
const isIncomplete = (item: Talk) => !item.releaseDate || item.videos.length === 0;

// Talks saved from the schedule get their recording once it is out, talks saved by an older version get their dates
export async function refreshWatchlist() {
  const pending = readWatchlist().filter((item) => isIncomplete(item) && isOver(item));
  const found = new Map<string, Talk>();
  for (let start = 0; start < pending.length; start += PARALLEL) {
    await Promise.all(pending.slice(start, start + PARALLEL).map(async ({ guid }) => {
      const talk = await fetchTalkByGuid(guid).catch(() => null);
      if (talk && talk.videos.length > 0) found.set(guid, talk);
    }));
  }
  const watchlist = readWatchlist();
  if (!watchlist.some(({ guid }) => found.has(guid))) return;
  try {
    writeWatchlist(watchlist.map((item) => {
      const updated = { ...item, ...found.get(item.guid), guid: item.guid };
      return isTalk(updated) ? updated : item;
    }));
  } catch (err) {
    console.error('Error updating watchlist:', err);
  }
}
