import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { CityCard } from './components/CityCard';
import { CityFilters } from './components/CityFilters';
import { FireworkOverlay } from './components/FireworkOverlay';
import { Header } from './components/Header';
import { CITIES, type City } from './data/cities';
import { useNow } from './hooks/useNow';
import { filterAndSortCities, type RegionFilter, type SortMode } from './lib/cityList';
import { sound } from './lib/sound';
import { getNyeStatus, getPrimaryTargetYear, type NyeStatus } from './lib/time';

// Three.js ist groß: der Globus wird als eigener Chunk nachgeladen
const GlobeHero = lazy(() => import('./components/GlobeHero').then(m => ({ default: m.GlobeHero })));

export default function App() {
  const now = useNow(1000);
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<RegionFilter>('Alle');
  const [sort, setSort] = useState<SortMode>('soonest');
  const [activeCity, setActiveCity] = useState<City | null>(null);
  const [soundOn, setSoundOn] = useState(true);

  // Silvester-Status aller Städte, einmal pro Sekunde
  const statuses = useMemo(() => {
    const map = new Map<string, NyeStatus>();
    for (const city of CITIES) map.set(city.id, getNyeStatus(city.tz, now));
    return map;
  }, [now]);

  const visible = useMemo(
    () => filterAndSortCities(CITIES, city => statuses.get(city.id) ?? getNyeStatus(city.tz), { search, region, sort }),
    [statuses, search, region, sort],
  );

  const closeOverlay = useCallback(() => setActiveCity(null), []);
  const toggleSound = () => {
    sound.setEnabled(!soundOn);
    setSoundOn(!soundOn);
  };

  const targetYear = getPrimaryTargetYear(now);
  const activeStatus = activeCity ? statuses.get(activeCity.id) : undefined;

  return (
    <>
      <Header targetYear={targetYear} now={now} soundOn={soundOn} onToggleSound={toggleSound} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Suspense fallback={<div className="glass h-[380px] rounded-3xl sm:h-[460px] lg:h-[520px]" aria-busy="true" />}>
          <GlobeHero targetYear={targetYear} paused={activeCity !== null} statuses={statuses} onPick={setActiveCity} />
        </Suspense>

        <CityFilters search={search} onSearch={setSearch} sort={sort} onSort={setSort} region={region} onRegion={setRegion} count={visible.length} />

        <section aria-label="Städte">
          {visible.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map(({ city, status }) => (
                <CityCard key={city.id} city={city} status={status} onOpen={setActiveCity} />
              ))}
            </div>
          ) : (
            <div className="glass rounded-2xl py-16 text-center">
              <div className="mb-2 text-4xl">🔎</div>
              <p className="font-medium text-slate-300">Keine Stadt gefunden.</p>
              <p className="mt-1 text-sm text-slate-500">Versuche einen anderen Suchbegriff oder wähle „Alle“.</p>
            </div>
          )}
        </section>
      </main>

      <footer className="mx-auto mt-6 max-w-7xl border-t border-slate-800/70 px-4 py-8 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
        Automatische Jahreszahl-Anpassung • Präzise IANA-Zeitzonen • Prozedurale Skylines mit Wahrzeichen • Echtzeit-Partikelphysik &amp;
        Three.js-3D-Globus
      </footer>

      {activeCity && activeStatus && (
        <FireworkOverlay key={activeCity.id} city={activeCity} status={activeStatus} soundOn={soundOn} onToggleSound={toggleSound} onClose={closeOverlay} />
      )}
    </>
  );
}
