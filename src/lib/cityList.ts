import type { City, Region } from '../data/cities';
import type { NyeStatus } from './time';

export type RegionFilter = Region | 'Alle';
export type SortMode = 'soonest' | 'eastwest' | 'name';

export interface CityListQuery {
  search: string;
  region: RegionFilter;
  sort: SortMode;
}

export interface CityEntry {
  city: City;
  status: NyeStatus;
}

/** Filtert nach Region und Suchtext und sortiert die Städte. Verändert die Eingabe nicht. */
export function filterAndSortCities(
  cities: readonly City[],
  statusOf: (city: City) => NyeStatus,
  { search, region, sort }: CityListQuery,
): CityEntry[] {
  const q = search.trim().toLowerCase();
  const list = cities
    .filter(c => region === 'Alle' || c.region === region)
    .filter(c => !q || [c.name, c.country, c.region].some(text => text.toLowerCase().includes(q)))
    .map(city => ({ city, status: statusOf(city) }));

  if (sort === 'name') {
    list.sort((a, b) => a.city.name.localeCompare(b.city.name, 'de'));
  } else if (sort === 'soonest') {
    // Feiernde Städte zuerst, danach nach verbleibender Zeit
    list.sort((a, b) => Number(b.status.isCelebrating) - Number(a.status.isCelebrating) || a.status.diffSec - b.status.diffSec);
  }
  // 'eastwest' behält die Reihenfolge der Daten (Kiritimati → Honolulu)
  return list;
}
