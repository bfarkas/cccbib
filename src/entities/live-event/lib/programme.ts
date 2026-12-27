import type { LiveEvent, Phase, ProgrammeTalk, WatchOption } from '../model/types';

export const phaseOf = (talk: ProgrammeTalk, now: number): Phase => (now < talk.start ? 'future' : now < talk.end ? 'now' : 'past');
export const talksIn = (event: LiveEvent, room: string) => event.talks.filter((talk) => talk.room === room);
export const currentTalk = (event: LiveEvent, room: string, now: number) => talksIn(event, room).find((talk) => phaseOf(talk, now) === 'now');
export const nextTalk = (event: LiveEvent, room: string, now: number) => talksIn(event, room).find((talk) => talk.start > now);
export const progressOf = (talk: ProgrammeTalk, now: number) => Math.min(100, Math.max(0, (now - talk.start) / (talk.end - talk.start) * 100));

// Chrome joins the growing playlist of a running talk at its end and cannot go back, Samsung's player can
const canRestart = () => Boolean(window.webapis?.avplay);

export function watchOptions(event: LiveEvent, talk: ProgrammeTalk, now: number): WatchOption[] {
  const phase = phaseOf(talk, now);
  const relive = Boolean(event.relive[talk.guid]);
  if (phase === 'future') return [];
  if (phase === 'now') return [...(event.streaming ? ['live' as const] : []), ...(relive && canRestart() ? ['restart' as const] : [])];
  if (event.released.includes(talk.guid)) return ['recording'];
  return relive ? ['relive'] : [];
}
