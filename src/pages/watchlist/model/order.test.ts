import { expect, test } from 'vitest';
import { talk } from '../../../../tests/fixtures';
import { sortWatchlist } from './order';

test('the watchlist sorts by each date, title and duration, and talks without the value come last', () => {
  const items = [
    talk({ guid: 'unreleased', duration: 0, title: 'Delta', date: '2026-12-28T10:00:00Z' }),
    talk({ guid: 'undated', duration: 3600, title: 'alpha' }),
    talk({ guid: 'early', duration: 1800, title: 'Charlie', date: '2026-12-27T10:00:00Z', releaseDate: '2026-12-27' }),
    talk({ guid: 'late', duration: 1800, title: 'Bravo', date: '2026-12-27T20:00:00Z', releaseDate: '2026-12-27' }),
    talk({ guid: 'old', duration: 600, title: 'Echo', date: '2020-01-01T10:00:00Z', releaseDate: '2027-01-02' }),
  ];
  const sorted = (order: string) => sortWatchlist(items, order).map(({ guid }) => guid);
  expect(sorted('added')).toEqual(['unreleased', 'undated', 'early', 'late', 'old']);
  expect(sorted('title')).toEqual(['undated', 'late', 'early', 'unreleased', 'old']);
  expect(sorted('scheduled')).toEqual(['old', 'early', 'late', 'unreleased', 'undated']);
  expect(sorted('duration')).toEqual(['old', 'late', 'early', 'undated', 'unreleased']);
  expect(sorted('release').slice(0, 3)).toEqual(['old', 'late', 'early']);
});
