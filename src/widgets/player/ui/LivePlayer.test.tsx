import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { json, liveEvent, media, talk } from '../../../../tests/fixtures';
import { readWatchlist } from '@/features/watchlist';
import { setSetting } from '@/shared/config';
import type { Playback } from '../model/types';
import { EventPlayer } from './EventPlayer';

vi.mock('./Player', () => ({ Player: ({ event }: { event: { title: string } }) => <div>Playing {event.title}</div> }));

const event = liveEvent();
const [hallA, hallB, stage] = event.rooms;
const [pastA, runningA] = event.talks;
const onChange = vi.fn();
const onClose = vi.fn();
const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const key = (value: string, keyCode = 0) => fireEvent.keyDown(window, { key: value, keyCode });
const show = (playback: Playback, data: typeof event | null = event) => render(<EventPlayer event={data} playback={playback} onChange={onChange} onClose={onClose} />);
const video = () => document.querySelector('video')!;
const button = (name: string) => screen.queryByRole('button', { name, hidden: true });

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(runningA.start + 30 * 60000);
  setSetting('uiLanguage', 'en');
  vi.stubGlobal('fetch', vi.fn(async () => json({})));
});

function samsung(tracks = 3) {
  const avplay = {
    open: vi.fn(), close: vi.fn(), play: vi.fn(), pause: vi.fn(), seekTo: vi.fn(), setSelectTrack: vi.fn(), setDisplayRect: vi.fn(),
    getDuration: vi.fn(() => 0), prepareAsync: vi.fn((done: () => void, _failed: () => void) => done()),
    getTotalTrackInfo: vi.fn(() => [{ index: 0, type: 'VIDEO' }, ...Array.from({ length: tracks }, (_, index) => ({ index: index + 1, type: 'AUDIO' }))]),
    setListener: vi.fn((_listener: Record<string, (value?: unknown) => void>) => {}),
  };
  const setScreenSaver = vi.fn();
  vi.stubGlobal('webapis', { avplay, appcommon: { AppCommonScreenSaverState: { SCREEN_SAVER_OFF: 0, SCREEN_SAVER_ON: 1 }, setScreenSaver } });
  return { ...avplay, setScreenSaver, listener: () => avplay.setListener.mock.calls[avplay.setListener.mock.calls.length - 1][0] };
}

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

test('a Samsung TV plays with its own player, which can switch the interpretation', async () => {
  const tv = samsung();
  vi.mocked(fetch).mockResolvedValue({ url: 'https://live.c3voc.de/a.m3u8' } as Response);
  const view = show({ kind: 'live', room: hallA }); await wait();
  expect(tv.open).toHaveBeenCalledWith('https://live.c3voc.de/a.m3u8');
  expect(tv.setDisplayRect).toHaveBeenCalledWith(0, 0, 1920, 1080);
  expect(tv.seekTo).not.toHaveBeenCalled();
  expect(tv.play).toHaveBeenCalledTimes(1);
  expect(tv.setScreenSaver).toHaveBeenLastCalledWith(0);
  expect(document.documentElement).toHaveAttribute('data-avplay');
  fireEvent.click(button('Select Language')!);
  fireEvent.click(screen.getByText('French'));
  expect(tv.setSelectTrack).toHaveBeenLastCalledWith('AUDIO', 3);
  fireEvent.click(button('Watch from the start')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'relive', talk: runningA });

  // The chosen language stays after the stream was opened again
  act(() => tv.listener().onbufferingstart()); await wait(900);
  expect(document.querySelector('.player-buffering')).toBeInTheDocument();
  act(() => tv.listener().onbufferingcomplete());
  act(() => tv.listener().onerror()); await wait(4000);
  expect(tv.open).toHaveBeenCalledTimes(2);
  expect(tv.setSelectTrack).toHaveBeenCalledTimes(2);
  act(() => tv.listener().onstreamcompleted()); await wait(4000);
  expect(tv.open).toHaveBeenCalledTimes(3);
  fireEvent.click(button('Pause')!);
  expect(tv.pause).toHaveBeenCalledTimes(1);
  const old = tv.listener();
  view.unmount();
  expect(tv.close).toHaveBeenCalledTimes(3);
  expect(tv.setScreenSaver).toHaveBeenLastCalledWith(1);
  expect(document.documentElement).not.toHaveAttribute('data-avplay');
  old.oncurrentplaytime(1000); old.onerror();
});

test('a running talk plays from its start on a Samsung TV and leads back to live', async () => {
  const tv = samsung(1);
  vi.mocked(fetch).mockRejectedValue(new Error('offline'));
  show({ kind: 'relive', talk: runningA }); await wait();
  expect(tv.open).toHaveBeenCalledWith(event.relive['now-a'].url);
  expect(tv.seekTo).toHaveBeenCalledWith(890000);
  act(() => tv.listener().oncurrentplaytime(900000));
  // 890 seconds before the talk and the 30 minutes it has been running
  expect(document.querySelector('.playerProgress')).toHaveTextContent('15:0044:50');
  fireEvent.click(button('Skip Back')!);
  expect(tv.seekTo).toHaveBeenLastCalledWith(890000);
  fireEvent.click(button('Pause')!);
  fireEvent.click(button('Play')!);
  expect(tv.play).toHaveBeenCalledTimes(2);
  expect(tv.open).toHaveBeenCalledTimes(1);
  fireEvent.click(button('Back to live')!);
  expect(onChange).toHaveBeenLastCalledWith({ kind: 'live', room: hallA });
});

test('a Samsung player that refuses a call or a stream does not stop the app', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const tv = samsung();
  vi.stubGlobal('webapis', { avplay: tv });
  tv.play.mockImplementation(() => { throw new Error('InvalidStateError'); });
  const view = show({ kind: 'live', room: hallA }); await wait();
  view.unmount();
  tv.prepareAsync.mockImplementation((_done, failed) => failed());
  const second = show({ kind: 'live', room: hallA }); await wait();
  expect(document.querySelector('.player-toast')).toBeInTheDocument();
  second.unmount();
  tv.open.mockImplementation(() => { throw new Error('InvalidValuesError'); });
  const third = show({ kind: 'live', room: hallA }); await wait();
  expect(document.querySelector('.player-toast')).toBeInTheDocument();
  third.unmount();

  // Closed before the address or the stream was ready
  tv.open.mockReset();
  show({ kind: 'live', room: hallA }).unmount(); await wait();
  expect(tv.open).not.toHaveBeenCalled();
  let ready = () => {};
  tv.prepareAsync.mockImplementation((done) => { ready = done; });
  const fourth = show({ kind: 'live', room: hallA }); await wait();
  fireEvent.click(button('Pause')!);
  fourth.unmount();
  tv.pause.mockClear(); ready();
  expect(tv.pause).not.toHaveBeenCalled();
  const fifth = show({ kind: 'live', room: hallA }); await wait();
  fireEvent.click(button('Pause')!);
  act(() => ready());
  expect(tv.pause).toHaveBeenCalledTimes(1);
  fifth.unmount();
});
