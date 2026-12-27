export interface LiveRoom { id: string; name: string; group: string; thumb: string; poster: string; hls: string }

export interface ProgrammeTalk {
  guid: string;
  title: string;
  room: string;
  start: number;
  end: number;
  day: number;
  track: string;
  color?: string;
  language: string;
  // In the order of the extra audio tracks of the stream
  interpretations: string[];
  persons: string[];
  description: string;
}

// ReLive starts recording about 15 minutes early, so the talk begins at this number of seconds
export interface Relive { url: string; thumb?: string; offset: number }
export interface EventDay { date: string; start: number; end: number }

export interface LiveEvent {
  slug: string;
  title: string;
  streaming: boolean;
  rooms: LiveRoom[];
  days: EventDay[];
  talks: ProgrammeTalk[];
  relive: Record<string, Relive>;
  // Talks that media.ccc.de has released
  released: string[];
}

export type Phase = 'past' | 'now' | 'future';
export type WatchOption = 'live' | 'restart' | 'relive' | 'recording';
