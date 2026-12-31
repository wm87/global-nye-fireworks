import { memo } from 'react';
import type { City } from '../data/cities';
import type { NyeStatus } from '../lib/time';
import { SkylineThumb } from './SkylineThumb';

interface CityCardProps {
  city: City;
  status: NyeStatus;
  onOpen: (city: City) => void;
}

export const CityCard = memo(function CityCard({ city, status, onOpen }: CityCardProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(city)}
      aria-label={`Feuerwerk über ${city.name} starten`}
      className={`glass-card group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl text-left ${status.isCelebrating ? 'city-live' : ''}`}
    >
      <div className="relative h-28 w-full overflow-hidden bg-slate-950">
        <SkylineThumb city={city} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-slate-900/95 to-transparent" />
        <div className="absolute right-2.5 top-2.5">
          {status.isCelebrating ? (
            <span className="rounded-full border border-amber-400/60 bg-amber-400/25 px-2 py-0.5 text-[10px] font-bold text-amber-200 backdrop-blur-sm">● LIVE</span>
          ) : (
            <span className="rounded-full border border-slate-600/70 bg-slate-950/70 px-2 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur-sm">{status.targetYear}</span>
          )}
        </div>
      </div>

      <div className="flex w-full flex-col gap-3 p-4 pt-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl sm:text-3xl">{city.flag}</span>
          <div>
            <h3 className="text-base font-bold leading-tight text-white transition group-hover:text-amber-300 sm:text-lg">{city.name}</h3>
            <p className="text-xs text-slate-400">
              {city.country} • {city.region}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] uppercase tracking-wider text-slate-400">Ortszeit</span>
            <span className="font-mono-num text-xl font-bold text-white sm:text-2xl">{status.timeStr}</span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-700/50 pt-2">
            <span className="text-[11px] text-slate-400">Countdown</span>
            <span className={`font-mono-num text-xs font-semibold sm:text-sm ${status.isCelebrating ? 'text-amber-300' : 'text-sky-300'}`}>
              {status.countdownStr}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300/85">
          <span>Skyline &amp; Feuerwerk öffnen</span>
          <span className="transition-transform group-hover:translate-x-1">→</span>
        </div>
      </div>
    </button>
  );
});
