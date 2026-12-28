import type { LiveEvent, ProgrammeTalk } from '@/entities/live-event';
import { useWatchlist } from '@/features/watchlist';

// A talk of the schedule has no recording yet. The Watchlist keeps it under the ID its recording will have
export function useProgrammeWatchlist(event: LiveEvent, talk?: ProgrammeTalk) {
  const { isInWatchlist, toggleWatchlist } = useWatchlist(talk?.guid);
  const toggle = () => {
    if (!talk) return;
    toggleWatchlist({
      guid: talk.guid, title: talk.title, description: talk.description, duration: Math.round((talk.end - talk.start) / 1000), persons: talk.persons,
      conference_title: event.title, images: {}, videos: [], date: new Date(talk.start).toISOString(),
    });
  };
  return { saved: isInWatchlist, toggle };
}
