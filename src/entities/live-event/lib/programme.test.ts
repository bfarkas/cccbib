import { expect, test, vi } from 'vitest';
import { liveEvent } from '../../../../tests/fixtures';
import { formatDay, formatTime, languageName } from './format';
import { currentTalk, nextTalk, phaseOf, progressOf, watchOptions } from './programme';

const event = liveEvent();
const [past, running, runningB, next] = event.talks;
const now = running.start + 15 * 60000;

test('a room has a current and a next talk', () => {
  expect(event.talks.slice(0, 4).map((talk) => phaseOf(talk, now))).toEqual(['past', 'now', 'now', 'future']);
  expect(currentTalk(event, 'a', now)).toBe(running);
  expect(nextTalk(event, 'a', now)).toBe(next);
  expect(currentTalk(event, 'a', running.end)).toBeUndefined();
  expect(progressOf(running, now)).toBe(25);
  expect(progressOf(running, running.end + 1)).toBe(100);
});

test('what can be watched follows the time, the recordings and the player', () => {
  expect(watchOptions(event, next, now)).toEqual([]);
  expect(watchOptions(event, past, now)).toEqual(['relive']);
  expect(watchOptions(event, runningB, runningB.end)).toEqual([]);
  expect(watchOptions({ ...event, released: [past.guid] }, past, now)).toEqual(['recording']);
  expect(watchOptions(event, running, now)).toEqual(['live']);
  vi.stubGlobal('webapis', { avplay: {} });
  expect(watchOptions(event, running, now)).toEqual(['live', 'restart']);
  expect(watchOptions({ ...event, streaming: false }, running, now)).toEqual(['restart']);
});

test('times are those of the venue and languages have names', () => {
  expect(formatTime(past.start)).toBe('12:00');
  expect(formatDay(past.start, 'en')).toBe('Sun');
  expect([languageName('de'), languageName('pt-BR'), languageName('xx')]).toEqual(['German', 'Portuguese', 'xx']);
});
