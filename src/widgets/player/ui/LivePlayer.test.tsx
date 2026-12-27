import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { liveEvent, media, talk } from '../../../../tests/fixtures';
import { readWatchlist } from '@/features/watchlist';
import { setSetting } from '@/shared/config';
import type { Playback } from '../model/types';
import { EventPlayer } from './EventPlayer';

const hls = vi.hoisted(() => {
  type Listener = (event: string, data: unknown) => void;
  class FakeHls {
    static supported = false;
    static players: FakeHls[] = [];
    static isSupported = () => FakeHls.supported;
    static Events = { AUDIO_TRACKS_UPDATED: 'audioTracks', ERROR: 'error' };
    config: { startPosition: number };
    listeners: Record<string, Listener> = {};
    audioTrack = 0;
    audioTracks: unknown[] = [];
    url = '';
    destroyed = false;
    constructor(config: { startPosition: number }) { this.config = config; FakeHls.players.push(this); }
    on(name: string, listener: Listener) { this.listeners[name] = listener; }
    loadSource(url: string) { this.url = url; }
    attachMedia() {}
    destroy() { this.destroyed = true; }
    tracks(count: number) { this.audioTracks = Array.from({ length: count }, () => ({})); this.listeners.audioTracks('', { audioTracks: this.audioTracks }); }
    fail(fatal: boolean) { this.listeners.error('', { fatal, details: 'networkError' }); }
  }
  return FakeHls;
});
vi.mock('hls.js', () => ({ default: hls }));
vi.mock('./Player', () => ({ Player: ({ event }: { event: { title: string } }) => <div>Playing {event.title}</div> }));

const event = liveEvent();
const [hallA, hallB, stage] = event.rooms;
const [pastA, runningA] = event.talks;
const onChange = vi.fn();
const onClose = vi.fn();
const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); await vi.dynamicImportSettled(); });
const player = () => hls.players[hls.players.length - 1];
const key = (value: string, keyCode = 0) => fireEvent.keyDown(window, { key: value, keyCode });
const show = (playback: Playback, data: typeof event | null = event) => render(<EventPlayer event={data} playback={playback} onChange={onChange} onClose={onClose} />);
const video = () => document.querySelector('video')!;
const button = (name: string) => screen.queryByRole('button', { name, hidden: true });

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(runningA.start + 30 * 60000);
  setSetting('uiLanguage', 'en');
  Object.assign(hls, { supported: false, players: [] });
});

test('a room shows its talk, what comes next and how far the talk is', async () => {
  show({ kind: 'live', room: hallA }); await wait();
  expect(video().src).toBe(hallA.hls);
  expect(document.querySelector('.playerUI__title')).toHaveTextContent('Running A');
  expect(document.querySelector('.livePlayer__room')).toHaveTextContent('LiveHall A');
  expect(document.querySelector('.livePlayer__next')).toHaveTextContent('Next 15:00: Next A');
  expect(document.querySelector('.playerProgress__fill')).toHaveStyle({ width: '50%' });
  fireEvent.click(button('Next room')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: hallB });
  fireEvent.click(button('Previous room')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: stage });
  key('ChannelUp');
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: hallB });
  key('PageDown');
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: stage });
  fireEvent.click(button('Add to Watchlist')!);
  expect(readWatchlist()).toMatchObject([{ guid: 'now-a', duration: 3600, videos: [] }]);
  expect(button('In Watchlist')).toBeTruthy();
  key('ArrowRight'); key('m');
});

test('a stage without a programme plays too', async () => {
  show({ kind: 'live', room: stage }); await wait();
  expect(document.querySelector('.playerUI__title')).toHaveTextContent('Break');
  expect(button('Add to Watchlist')).toBeNull();
});

test('a broken picture is opened again, and playing on after a pause continues at the present', async () => {
  show({ kind: 'live', room: hallA }); await wait();
  const first = video();
  fireEvent.waiting(first); await wait(900);
  expect(document.querySelector('.player-buffering')).toBeInTheDocument();
  fireEvent.playing(first);
  fireEvent.error(first);
  expect(document.querySelector('.player-toast')).toHaveTextContent('No picture right now, trying again');
  await wait(4000);
  const second = video();
  expect(second).not.toBe(first);
  fireEvent.ended(second);
  await wait(4000);
  const third = video();
  expect(third).not.toBe(second);
  fireEvent.click(button('Pause')!);
  expect(video()).toBe(third);
  fireEvent.click(button('Play')!);
  expect(video()).not.toBe(third);
  const fourth = video();
  document.dispatchEvent(new Event('visibilitychange')); await wait();
  expect(video()).not.toBe(fourth);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const fifth = video();
  document.dispatchEvent(new Event('visibilitychange')); await wait();
  expect(video()).toBe(fifth);
  hidden.mockRestore();
});

test('a video element with audio tracks switches between them', async () => {
  show({ kind: 'live', room: hallA }); await wait();
  const audioTracks = { length: 4, 0: { enabled: true }, 1: { enabled: false }, 2: { enabled: false }, 3: { enabled: false } };
  media(video(), { audioTracks } as never);
  fireEvent.loadedMetadata(video());
  fireEvent.click(button('Select Language')!);
  expect([...document.querySelectorAll('.picker__item')].map((item) => item.textContent)).toEqual(['Original (German)', 'English', 'French', 'Interpretation 3']);
  fireEvent.click(screen.getByText('English'));
  expect([audioTracks[0].enabled, audioTracks[1].enabled]).toEqual([false, true]);
  fireEvent.click(button('Select Language')!);
  key('Escape');
  expect(document.querySelector('.picker__item')).toBeNull();
});

test('the audio of a stage without a programme has no language names', async () => {
  show({ kind: 'live', room: stage }); await wait();
  media(video(), { audioTracks: { length: 2, 0: { enabled: true }, 1: { enabled: false } } } as never);
  fireEvent.loadedMetadata(video());
  fireEvent.click(button('Select Language')!);
  expect([...document.querySelectorAll('.picker__item')].map((item) => item.textContent)).toEqual(['Original', 'Interpretation 1']);
});

test('ReLive starts where the talk begins, can be searched and closes at its end', async () => {
  show({ kind: 'relive', talk: pastA }); await wait();
  expect(document.querySelector('.playerUI__title')).toHaveTextContent('Past A');
  expect(document.querySelector('.livePlayer__room')).toHaveTextContent(/^Hall A$/);
  const element = media(video(), { duration: 4000, currentTime: 0, seekable: { length: 1, start: () => 5 } } as never);
  fireEvent.loadedMetadata(element);
  expect(element.currentTime).toBe(905);
  fireEvent.timeUpdate(element); fireEvent.timeUpdate(element);
  expect(document.querySelector('.playerProgress')).toHaveTextContent('15:05');
  expect(document.querySelector('.playerProgress__fill')).toHaveStyle({ width: `${905 / 40}%` });
  fireEvent.click(button('Skip Forward')!);
  expect(element.currentTime).toBe(915);
  fireEvent.click(button('Skip Back')!);
  expect(element.currentTime).toBe(905);
  expect(button('Back to live')).toBeNull();
  key('ChannelUp');
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.ended(element);
  expect(onClose).toHaveBeenCalled();
});

test('a ReLive without a seekable range starts at its offset', async () => {
  show({ kind: 'relive', talk: pastA }); await wait();
  const element = media(video(), { currentTime: 0, seekable: { length: 0 } } as never);
  fireEvent.loadedMetadata(element);
  expect(element.currentTime).toBe(900);
});

test('a released recording uses the player for talks, and without data nothing shows', () => {
  const view = show({ kind: 'recording', talk: talk({ title: 'Released' }) });
  expect(view.container).toHaveTextContent('Playing Released');
  view.unmount();
  expect(show({ kind: 'live', room: hallA }, null).container).toBeEmptyDOMElement();
});

test('hls.js plays a room and keeps the chosen interpretation when the stream is opened again', async () => {
  hls.supported = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const view = show({ kind: 'live', room: hallA }); await wait();
  const first = player();
  expect([first.url, first.config.startPosition]).toEqual([hallA.hls, -1]);
  act(() => first.tracks(3));
  expect(first.audioTrack).toBe(0);
  fireEvent.loadedMetadata(video());
  fireEvent.click(button('Select Language')!);
  fireEvent.click(screen.getByText('French'));
  expect(first.audioTrack).toBe(2);
  // The element reports an error of its own, hls.js decides what is fatal
  fireEvent.error(video());
  act(() => first.fail(false));
  expect(document.querySelector('.player-toast')).toBeNull();
  act(() => first.fail(true));
  expect(document.querySelector('.player-toast')).toBeInTheDocument();
  await wait(4000);
  expect(first.destroyed).toBe(true);
  expect(player()).not.toBe(first);
  act(() => player().tracks(3));
  expect(player().audioTrack).toBe(2);
  view.unmount();
  expect(player().destroyed).toBe(true);
});

test('a running talk plays from its start and leads back to live', async () => {
  hls.supported = true;
  const live = show({ kind: 'live', room: hallA }); await wait();
  fireEvent.click(button('Watch from the start')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'relive', talk: runningA });
  live.unmount();
  show({ kind: 'relive', talk: runningA }); await wait();
  expect(player().config.startPosition).toBe(890);
  fireEvent.timeUpdate(media(video(), { duration: Infinity, currentTime: 900 }));
  // 890 seconds before the talk and the 30 minutes it has been running
  expect(document.querySelector('.playerProgress')).toHaveTextContent('15:0044:50');
  fireEvent.click(button('Back to live')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: hallA });
});

test('a player closed before hls.js has loaded opens nothing', async () => {
  hls.supported = true;
  show({ kind: 'live', room: hallA }).unmount(); await wait();
  expect(hls.players).toEqual([]);
});

test('a player that cannot start says so', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(hls, 'isSupported').mockImplementation(() => { throw new Error('broken'); });
  show({ kind: 'live', room: hallA }); await wait();
  expect(document.querySelector('.player-toast')).toBeInTheDocument();
});
