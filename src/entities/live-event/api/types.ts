export interface StreamTalk { guid?: string; title?: string; speaker?: string; track?: string; start: number; end: number }
export interface StreamRoom {
  guid?: string | null;
  slug: string;
  display: string;
  thumb: string;
  poster: string;
  talks?: { current?: StreamTalk | null; next?: StreamTalk | null } | null;
  streams?: { slug: string; type: string; urls?: { hls?: { url: string } } }[];
}
export interface StreamConference {
  slug: string;
  conference: string;
  schedule?: string;
  isCurrentlyStreaming: boolean;
  groups?: { group: string; rooms?: StreamRoom[] }[];
}

export interface ScheduleEvent {
  guid: string;
  title: string;
  date: string;
  end?: string;
  duration: string;
  track?: string | null;
  language?: string | null;
  interpretations?: string[] | null;
  abstract?: string | null;
  description?: string | null;
  persons?: { name?: string; public_name?: string }[];
}
export interface Schedule {
  schedule: { conference: {
    rooms?: { name: string; guid?: string | null }[];
    tracks?: { name: string; color?: string }[];
    days: { date: string; day_start: string; day_end: string; rooms: Record<string, ScheduleEvent[]> }[];
  } };
}

export interface ReliveEntry { guid?: string; status: string; playlist?: string; thumbnail?: string; start: number; mtime: number; duration: number }
