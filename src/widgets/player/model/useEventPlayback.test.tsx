import { act, renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { json, liveEvent } from '../../../../tests/fixtures';
import { setSetting } from '@/shared/config';
import { useEventPlayback } from './useEventPlayback';

const released = { guid: 'past-a', slug: 'past-a', title: 'Past A', length: 60, recordings: [{ recording_url: 'https://cdn.media.ccc.de/a.mp4', mime_type: 'video/mp4', language: 'deu', width: 1920, height: 1080, high_quality: true, folder: 'h264-hd' }] };

test('a talk opens live, as ReLive or as its recording, or says that there is none', async () => {
  setSetting('uiLanguage', 'en');
  vi.useFakeTimers();
  const event = liveEvent();
  const fullscreen = vi.fn();
  const fetching = vi.fn(async () => json(released));
  vi.stubGlobal('fetch', fetching);
  const { result, unmount } = renderHook(() => useEventPlayback(event, fullscreen));
  const run = (action: () => void) => act(async () => { action(); await vi.advanceTimersByTimeAsync(0); });
  const [past, running] = event.talks;

  await run(() => result.current.watch(running, 'live'));
  expect(result.current.playback).toEqual({ kind: 'live', room: event.rooms[0] });
  expect(fullscreen).toHaveBeenLastCalledWith(true);
  await run(() => result.current.close());
  expect(result.current.playback).toBeNull();
  expect(fullscreen).toHaveBeenLastCalledWith(false);
  await run(() => result.current.watch({ ...running, room: 'gone' }, 'live'));
  expect(result.current.playback).toBeNull();
  await run(() => result.current.watch(running, 'restart'));
  expect(result.current.playback).toEqual({ kind: 'relive', talk: running });
  await run(() => result.current.watch(past, 'recording'));
  expect(result.current.playback).toMatchObject({ kind: 'recording', talk: { title: 'Past A' } });
  await run(() => result.current.close());

  fetching.mockResolvedValue(json({}, 404));
  await run(() => result.current.openRecording('missing'));
  expect(result.current.notice).toBe('The recording is not out yet');
  await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
  expect(result.current.notice).toBe('');
  fullscreen.mockClear();
  fetching.mockResolvedValue(json(released));
  result.current.openRecording('past-a');
  unmount();
  await vi.advanceTimersByTimeAsync(0);
  expect(fullscreen).not.toHaveBeenCalled();
});
