import { expect, test } from 'vitest';
import { talk } from '../../../../tests/fixtures';
import { sortWatchlist } from './order';

test('the watchlist sorts by each date and by title, and talks without the date come last', () => {
  const items = [
    talk({ guid: 'unreleased', title: 'Delta', date: '2026-12-28T10:00:00Z' }),
    talk({ guid: 'undated', title: 'alpha' }),
    talk({ guid: 'early', title: 'Charlie', date: '2026-12-27T10:00:00Z', releaseDate: '2026-12-27' }),
    talk({ guid: 'late', title: 'Bravo', date: '2026-12-27T20:00:00Z', releaseDate: '2026-12-27' }),
    talk({ guid: 'old', title: 'Echo', date: '2020-01-01T10:00:00Z', releaseDate: '2027-01-02' }),
  ];
  const sorted = (order: string, starts = new Map<string, number>()) => sortWatchlist(items, order, starts).map(({ guid }) => guid);
  expect(sorted('added')).toEqual(['unreleased', 'undated', 'early', 'late', 'old']);
  expect(sorted('title')).toEqual(['undated', 'late', 'early', 'unreleased', 'old']);
  expect(sorted('scheduled')).toEqual(['old', 'early', 'late', 'unreleased', 'undated']);
  expect(sorted('release').slice(0, 3)).toEqual(['old', 'late', 'early']);
  // The schedule moved this talk
  expect(sorted('scheduled', new Map([['early', Date.parse('2026-12-29T10:00:00Z')]]))).toEqual(['old', 'late', 'unreleased', 'early', 'undated']);
});
