import { describe, expect, it } from 'vitest';
import { CITIES } from '../data/cities';
import { filterAndSortCities } from './cityList';
import { getNyeStatus } from './time';

const at = (iso: string) => {
  const now = new Date(iso);
  return (city: { tz: string }) => getNyeStatus(city.tz, now);
};

describe('filterAndSortCities', () => {
  it('enthält ohne Filter alle 29 Städte', () => {
    const list = filterAndSortCities(CITIES, at('2026-12-31T12:00:00Z'), { search: '', region: 'Alle', sort: 'eastwest' });
    expect(list).toHaveLength(29);
    expect(list[0].city.id).toBe('kiritimati');
    expect(list.at(-1)?.city.id).toBe('honolulu');
  });

  it('filtert nach Region und Suchtext (Groß-/Kleinschreibung egal)', () => {
    const statusOf = at('2026-12-31T12:00:00Z');
    const europe = filterAndSortCities(CITIES, statusOf, { search: '', region: 'Europa', sort: 'name' });
    expect(europe.map(e => e.city.name)).toEqual(['Berlin', 'Cottbus', 'Istanbul', 'London', 'Moskau', 'Paris', 'Reykjavík', 'Rom']);
    const search = filterAndSortCities(CITIES, statusOf, { search: '  deutsch ', region: 'Alle', sort: 'name' });
    expect(search.map(e => e.city.id)).toEqual(['berlin', 'cottbus']);
  });

  it('stellt feiernde Städte nach vorn und sortiert den Rest nach Countdown', () => {
    // 15:30 UTC: Tokio (UTC+9) feiert bereits, Berlin noch nicht
    const list = filterAndSortCities(CITIES, at('2026-12-31T15:30:00Z'), { search: '', region: 'Alle', sort: 'soonest' });
    const firstWaiting = list.findIndex(e => !e.status.isCelebrating);
    expect(firstWaiting).toBeGreaterThan(0);
    expect(list.slice(0, firstWaiting).every(e => e.status.isCelebrating)).toBe(true);
    const waiting = list.slice(firstWaiting).map(e => e.status.diffSec);
    expect(waiting).toEqual([...waiting].sort((a, b) => a - b));
    expect(list.findIndex(e => e.city.id === 'tokyo')).toBeLessThan(list.findIndex(e => e.city.id === 'berlin'));
  });

  it('verändert die übergebene Liste nicht', () => {
    const before = CITIES.map(c => c.id);
    filterAndSortCities(CITIES, at('2026-12-31T12:00:00Z'), { search: '', region: 'Alle', sort: 'name' });
    expect(CITIES.map(c => c.id)).toEqual(before);
  });
});
