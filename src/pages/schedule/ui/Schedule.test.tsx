import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { LiveEvent } from '@/entities/live-event';
import { liveEvent, programmeTalk, talk } from '../../../../tests/fixtures';
import { addToWatchlistStore, readWatchlist } from '@/features/watchlist';
import { setSetting } from '@/shared/config';
import { focusTalk, openDay, openToday } from '../model/guide';
import ScheduleView from './Schedule';

const live = vi.hoisted(() => ({ event: null as LiveEvent | null, loaded: true }));
const playback = vi.hoisted(() => ({ playback: null as unknown, notice: '', open: vi.fn(), close: vi.fn(), watch: vi.fn(), openRecording: vi.fn() }));
vi.mock('@/entities/live-event', async (importOriginal) => ({ ...await importOriginal<object>(), useLiveEvent: () => live }));
vi.mock('@/widgets/player', async (importOriginal) => ({ ...await importOriginal<object>(), useEventPlayback: () => playback, EventPlayer: () => <div>Player</div> }));

const HOUR = 60 * 60000;
const props = { onClose: vi.fn(), onFocusSidebar: vi.fn(), sidebarFocused: false, setIsPlayerFullscreen: vi.fn() };
const key = (...keys: string[]) => keys.forEach((name) => fireEvent.keyDown(window, { key: name }));
const focused = () => document.querySelector('.guideTalk--focused .guideTalk__title')?.textContent;
const tab = () => document.querySelector('.guideTab--focused')?.textContent;
const running = liveEvent().talks[1];

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(running.start + 30 * 60000);
  setSetting('uiLanguage', 'en');
  Object.assign(live, { event: liveEvent(), loaded: true });
  Object.assign(playback, { playback: null, notice: '' });
});

test('the schedule opens at the running talk and the remote moves through times, rooms and days', () => {
  render(<ScheduleView {...props} />);
  expect(focused()).toBe('Running A');
  expect([...document.querySelectorAll('.guideRoom')].map((room) => room.textContent)).toEqual(['Hall A', 'Hall B']);
  expect(document.querySelector('.guideNow')).toHaveTextContent('13:30');
  expect(document.querySelector('.guideRuler')).toHaveTextContent(/^12:30/);
  key('ArrowDown');
  expect(focused()).toBe('Running B');
  key('ArrowDown', 'ArrowRight', 'x');
  expect(focused()).toBe('Running B');
  key('ArrowUp', 'ArrowRight');
  expect(focused()).toBe('Next A');
  key('ArrowRight');
  expect(focused()).toBe('Late A');
  // Hall B has nothing near that time, and the way back leads to the same talk
  key('ArrowDown', 'ArrowUp');
  expect(focused()).toBe('Late A');
  key('ArrowLeft', 'ArrowLeft', 'ArrowLeft');
  expect(focused()).toBe('Past A');
  key('ArrowUp');
  expect(tab()).toBe('Day 1, Sun');
  expect(focused()).toBeUndefined();
  key('ArrowUp', 'ArrowRight', 'ArrowRight');
  expect(tab()).toBe('Day 2, Mon');
  key('ArrowDown');
  expect(focused()).toBe('Second day B');
  // Hall A has no talks on this day
  key('ArrowUp');
  expect(tab()).toBe('Day 2, Mon');
  key('ArrowLeft', 'ArrowLeft');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(1);
  key('Enter');
  expect(focused()).toBe('Running B');
  key('ArrowLeft');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(2);
  key('Escape');
  expect(props.onClose).toHaveBeenCalledTimes(1);
});

test('the tiles say what a talk offers', () => {
  live.event = liveEvent({ released: [] });
  const view = render(<ScheduleView {...props} />);
  const meta = () => [...document.querySelectorAll('.guideTalk__meta')].map((item) => item.textContent);
  expect(meta()).toEqual(['\u25B6 ReLive \u2022 12:00 \u2022 Speaker', 'Live \u2022 13:00 \u2022 Speaker', '15:00 \u2022 Speaker', 'Live \u2022 13:00 \u2022 Speaker']);
  view.unmount();
  addToWatchlistStore(talk({ guid: 'next-a' }));
  live.event = liveEvent({ released: ['past-a'] });
  render(<ScheduleView {...props} />);
  expect(meta()[0]).toMatch(/Recording/);
  expect(meta()[2]).toBe('\u2605 Watchlist \u2022 15:00 \u2022 Speaker');
});

test('the details offer to watch the talk or to save it', () => {
  playback.notice = 'A notice';
  const view = render(<ScheduleView {...props} />);
  expect(screen.getByText('A notice')).toBeInTheDocument();
  key('Enter');
  const actions = () => [...document.querySelectorAll('.talkSheet .picker__item')].map((item) => item.textContent);
  expect(actions()).toEqual(['Watch live', 'Watch from the start', 'Add to Watchlist']);
  expect(screen.getByRole('dialog')).toHaveTextContent('Hall A \u2022 Day 1 \u2022 13:00 - 14:00');
  key('Enter');
  expect(playback.watch).toHaveBeenLastCalledWith(live.event!.talks[1], 'live');
  key('ArrowDown', 'ArrowDown', 'Enter');
  expect(readWatchlist()).toMatchObject([{ guid: 'now-a' }]);
  expect(actions()).toEqual(['Watch live', 'Watch from the start', 'Remove from Watchlist']);
  key('Enter');
  expect(readWatchlist()).toEqual([]);
  key('ArrowUp', 'ArrowUp', 'Enter');
  expect(playback.watch).toHaveBeenCalledTimes(2);

  // The player on top has the remote
  playback.playback = { kind: 'live' };
  view.rerender(<ScheduleView {...props} />);
  expect(screen.getByText('Player')).toBeInTheDocument();
  key('Escape');
  playback.playback = null;
  view.rerender(<ScheduleView {...props} />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  key('Escape');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(focused()).toBe('Running A');
});

test('the pointer opens talks and days', () => {
  live.event = liveEvent({ relive: {} });
  render(<ScheduleView {...props} />);
  fireEvent.click(screen.getByText('Past A'));
  expect(screen.getByRole('dialog')).toHaveTextContent('The recording is not out yet');
  fireEvent.mouseMove(screen.getByText('Add to Watchlist'));
  fireEvent.click(document.querySelector('.talkSheet__shade')!);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByText('Day 2, Mon'));
  expect(focused()).toBe('Second day B');
});

test('a talk that a new schedule no longer has leaves the highlight on the current one', () => {
  const view = render(<ScheduleView {...props} />);
  key('ArrowRight');
  expect(focused()).toBe('Next A');
  live.event = { ...live.event!, talks: live.event!.talks.filter(({ guid }) => guid !== 'next-a') };
  view.rerender(<ScheduleView {...props} />);
  expect(focused()).toBe('Running A');
});

test('a highlighted talk that moves stays in view, and the details of a dropped talk close', () => {
  const view = render(<ScheduleView {...props} />);
  key('ArrowRight');
  expect(focused()).toBe('Next A');
  const change = (talks: LiveEvent['talks']) => { live.event = { ...liveEvent(), talks }; view.rerender(<ScheduleView {...props} />); };
  const moved = liveEvent().talks.map((item) => (item.guid === 'next-a' ? { ...item, start: item.start + 6 * HOUR, end: item.end + 6 * HOUR } : item));
  change(moved);
  expect(focused()).toBe('Next A');
  key('Enter');
  expect(document.querySelector('.talkSheet h2')).toHaveTextContent('Next A');
  change(moved.filter(({ guid }) => guid !== 'next-a'));
  expect(document.querySelector('.talkSheet')).toBeNull();
  key('ArrowDown');
  expect(focused()).toBe('Running B');
});

test('without a schedule there is a message, and the remote still leads out', () => {
  Object.assign(live, { event: null, loaded: false });
  const view = render(<ScheduleView {...props} />);
  expect(screen.queryByText('There is no schedule right now')).toBeNull();
  live.loaded = true;
  view.rerender(<ScheduleView {...props} />);
  expect(screen.getByText('There is no schedule right now')).toBeInTheDocument();
  key('ArrowRight', 'ArrowLeft');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(1);
  view.rerender(<ScheduleView {...props} sidebarFocused />);
  key('ArrowLeft');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(1);
});

test('the day after the last one shows the end of the event, an unknown room or day nothing', () => {
  const event = liveEvent();
  expect(openToday(event, running.start + 1000 * HOUR)).toMatchObject({ day: 1, guid: 'second-b' });
  expect(openToday({ ...event, talks: [] }, 0)).toBeNull();
  expect(openDay(event, 5, 0)).toBeNull();
  expect(openDay({ ...event, rooms: [] }, 0, 0)).toBeNull();
});

test('the view moves only when a talk would not be readable', () => {
  const guide = { day: 0, guid: '', at: running.start, from: running.start, tabs: false };
  const early = programmeTalk({ start: running.start - 10 * 60000, end: running.start + 30 * 60000 });
  expect(focusTalk(guide, early, 0, true).from).toBe(guide.from);
  expect(focusTalk(guide, early, 0).from).toBeLessThan(guide.from);
  expect(focusTalk(guide, programmeTalk({ start: running.start + 3 * HOUR, end: running.start + 4 * HOUR }), 0).from).toBe(running.start + 2.5 * HOUR);
});
