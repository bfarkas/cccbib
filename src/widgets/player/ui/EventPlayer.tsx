import type { LiveEvent } from '@/entities/live-event';
import type { Playback } from '../model/types';
import { LivePlayer } from './LivePlayer';
import { Player } from './Player';

export function EventPlayer({ event, playback, onChange, onClose }: { event: LiveEvent | null; playback: Playback; onChange: (playback: Playback) => void; onClose: () => void }) {
  if (playback.kind === 'recording') {
    return <div className="player-fullscreen-container"><Player event={playback.talk} conferenceTitle={playback.talk.conference_title} onClose={onClose} /></div>;
  }
  if (!event) return null;
  const key = playback.kind === 'live' ? playback.room.id : `relive-${playback.talk.guid}`;
  return <div className="player-fullscreen-container"><LivePlayer key={key} event={event} playback={playback} onChange={onChange} onClose={onClose} /></div>;
}
