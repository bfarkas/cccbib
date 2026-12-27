import type { Conference } from '@/entities/conference';
import type { LiveRoom } from '@/entities/live-event';
import type { TileDetails } from '@/widgets/event-carousel';
import type { Talk } from '@/entities/talk';

export interface TalkSelection { event: Talk; conferenceTitle: string }
export interface HomeRow {
  key: string;
  title: string;
  conferenceId?: string;
  events: Pick<Conference, 'lectures'>;
  rooms?: LiveRoom[];
  details?: Map<string, TileDetails>;
  conferenceTitleAt: (index: number) => string;
}
