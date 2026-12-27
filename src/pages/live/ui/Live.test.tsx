import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import type { LiveEvent } from '@/entities/live-event';
import { liveEvent } from '../../../../tests/fixtures';
import { setSetting } from '@/shared/config';
import LiveView from './Live';

const live = vi.hoisted(() => ({ event: null as LiveEvent | null, loaded: true }));
const playback = vi.hoisted(() => ({ playback: null as unknown, notice: '', open: vi.fn(), close: vi.fn(), watch: vi.fn(), openRecording: vi.fn() }));
vi.mock('@/entities/live-event', async (importOriginal) => ({ ...await importOriginal<object>(), useLiveEvent: () => live }));
vi.mock('@/widgets/player', () => ({ useEventPlayback: () => playback, EventPlayer: () => <div>Player</div> }));

const props = { onClose: vi.fn(), onFocusSidebar: vi.fn(), sidebarFocused: false, setIsPlayerFullscreen: vi.fn() };
const key = (...keys: string[]) => keys.forEach((name) => fireEvent.keyDown(window, { key: name }));
const title = () => document.querySelector('.preview-title')?.textContent;

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(liveEvent().talks[1].start + 30 * 60000);
  setSetting('uiLanguage', 'en');
  Object.assign(live, { event: liveEvent(), loaded: true });
  Object.assign(playback, { playback: null, notice: '' });
});

test('the rooms and the finished talks are rows the remote moves through', () => {
  const view = render(<LiveView {...props} />);
  expect([...document.querySelectorAll('.homeRows .embla__container_vertical > .embla__slide')].map((row) => row.querySelectorAll('.embla__slide__img').length)).toEqual([2, 1, 1]);
  expect(title()).toBe('Running A');
  expect(document.querySelector('.previewMeta')).toHaveTextContent('LiveHall A13:00 - 14:00German, English, FrenchSpeaker');
  key('ArrowRight', 'ArrowRight');
  expect(title()).toBe('Running B');
  key('Enter');
  expect(playback.open).toHaveBeenLastCalledWith({ kind: 'live', room: live.event!.rooms[1] });
  key('ArrowDown');
  expect(title()).toBe('Stage C');
  expect(view.container).toHaveTextContent('No talk scheduled');
  key('ArrowDown', 'ArrowDown');
  expect(title()).toBe('Past A');
  expect(document.querySelector('.previewMeta')).toHaveTextContent('Hall A');
  key('Enter');
  expect(playback.watch).toHaveBeenLastCalledWith(live.event!.talks[0], 'relive');
  key('ArrowUp', 'ArrowUp', 'ArrowUp');
  expect(title()).toBe('Running B');
  key('ArrowLeft', 'ArrowLeft');
  expect(title()).toBe('Running A');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(1);
  key('Escape');
  expect(props.onClose).toHaveBeenCalledTimes(1);
});

test('between two talks a room shows its break and what comes next', () => {
  vi.setSystemTime(liveEvent().talks[1].end + 60000);
  live.event = liveEvent({ released: ['past-a'], relive: { ...liveEvent().relive, 'now-b': { url: 'https://cdn/x.m3u8', offset: 0, thumb: 'https://cdn/x.jpg' } } });
  render(<LiveView {...props} />);
  expect(title()).toBe('Hall A');
  expect(document.querySelector('.embla__slide--idle')).toHaveTextContent('BreakNext 15:00: Next A');
  expect(screen.getByText('Just finished').closest('.embla__slide')).toHaveTextContent('Running B');
});

test('the player takes the remote and a notice shows', () => {
  Object.assign(playback, { playback: { kind: 'live' }, notice: 'A notice' });
  render(<LiveView {...props} />);
  expect(screen.getByText('Player')).toBeInTheDocument();
  expect(screen.getByText('A notice')).toBeInTheDocument();
  key('Escape');
  expect(props.onClose).not.toHaveBeenCalled();
});

test('a small screen leaves the head out', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  render(<LiveView {...props} />);
  expect(title()).toBeUndefined();
});

test('without a stream there is a message, and the remote still leads out', () => {
  Object.assign(live, { event: null, loaded: false });
  const view = render(<LiveView {...props} />);
  expect(screen.queryByText('No event is streaming right now')).toBeNull();
  live.loaded = true;
  view.rerender(<LiveView {...props} />);
  expect(screen.getByText('No event is streaming right now')).toBeInTheDocument();
  key('ArrowDown', 'Enter', 'ArrowLeft');
  expect(props.onFocusSidebar).toHaveBeenCalledTimes(1);
  live.event = liveEvent({ streaming: false, relive: {} });
  view.rerender(<LiveView {...props} />);
  expect(screen.getByText('No event is streaming right now')).toBeInTheDocument();
});
