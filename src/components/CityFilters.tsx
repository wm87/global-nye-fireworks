import { REGIONS } from '../data/cities';
import type { RegionFilter, SortMode } from '../lib/cityList';

interface CityFiltersProps {
  search: string;
  onSearch: (value: string) => void;
  sort: SortMode;
  onSort: (value: SortMode) => void;
  region: RegionFilter;
  onRegion: (value: RegionFilter) => void;
  count: number;
}

export function CityFilters({ search, onSearch, sort, onSort, region, onRegion, count }: CityFiltersProps) {
  return (
    <section className="glass space-y-4 rounded-2xl p-4 sm:p-5" aria-label="Städte filtern">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">🔍</span>
          <input
            type="search"
            value={search}
            onChange={e => onSearch(e.target.value)}
            autoComplete="off"
            aria-label="Stadt oder Land suchen"
            placeholder="Stadt oder Land suchen (z. B. Cottbus, Tokio, Rio)..."
            className="w-full rounded-xl border border-slate-700/70 bg-slate-950/70 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 transition focus:border-amber-400/70 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sort}
            onChange={e => onSort(e.target.value as SortMode)}
            aria-label="Sortierung"
            className="cursor-pointer rounded-xl border border-slate-700/70 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-100 focus:border-amber-400/70 focus:outline-none sm:text-sm"
          >
            <option value="soonest">⏱️ Nächstes Feuerwerk zuerst</option>
            <option value="eastwest">🌅 Ost → West (Kiritimati zuerst)</option>
            <option value="name">🔤 Alphabetisch (A–Z)</option>
          </select>
          <div className="rounded-xl border border-slate-700/60 bg-slate-900/80 px-3 py-2.5 text-xs font-semibold text-amber-300">
            {count} Metropolen
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {REGIONS.map(r => (
          <button
            key={r.id}
            type="button"
            onClick={() => onRegion(r.id)}
            aria-pressed={region === r.id}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs transition ${
              region === r.id ? 'bg-amber-400 font-semibold text-slate-950' : 'bg-slate-800/80 font-medium text-slate-300 hover:bg-slate-700'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
    </section>
  );
}
