import { useEffect, useRef, useState } from 'react';
import type { City } from '../data/cities';
import { createGlobe, type GlobeHandle } from '../engine/globe';
import type { NyeStatus } from '../lib/time';

interface GlobeHeroProps {
  targetYear: number;
  /** true, solange die Stadtansicht den Globus verdeckt */
  paused: boolean;
  statuses: ReadonlyMap<string, NyeStatus>;
  onPick: (city: City) => void;
}

interface Hover {
  city: City;
  x: number;
  y: number;
}

const controlButton =
  'cursor-pointer rounded-xl border border-slate-600/70 bg-slate-900/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:bg-slate-800 sm:text-sm';

export function GlobeHero({ targetYear, paused, statuses, onPick }: GlobeHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeHandle | null>(null);
  const [zones, setZones] = useState(true);
  const [rotate, setRotate] = useState(true);
  const [hover, setHover] = useState<Hover | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let globe: GlobeHandle;
    try {
      globe = createGlobe(container, {
        textureBase: `${import.meta.env.BASE_URL}textures/`,
        onPick: city => {
          setHover(null);
          onPick(city);
        },
        onHover: (city, x, y) => setHover(prev => (city ? { city, x, y } : prev ? null : prev)),
      });
    } catch (err) {
      // z. B. kein WebGL verfügbar: die Städte-Karten funktionieren trotzdem
      console.error('3D-Globus konnte nicht gestartet werden:', err);
      container.textContent = 'Der 3D-Globus kann in diesem Browser nicht dargestellt werden. Die Städte unten funktionieren trotzdem.';
      return;
    }
    globeRef.current = globe;
    return () => {
      globe.dispose();
      globeRef.current = null;
    };
  }, [onPick]);

  useEffect(() => {
    globeRef.current?.setPaused(paused);
  }, [paused]);

  const hoverStatus = hover ? statuses.get(hover.city.id) : undefined;

  return (
    <section className="glass relative overflow-hidden rounded-3xl border border-slate-700/60 shadow-2xl shadow-black/60" aria-label="3D-Zeitzonen-Globus">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(14,165,233,0.12)_0%,_rgba(2,6,23,0.95)_65%,_rgba(0,0,0,1)_100%)]" />

      <div
        ref={containerRef}
        className="globe-container relative flex h-[380px] w-full items-center justify-center px-6 text-center text-sm text-slate-400 sm:h-[460px] lg:h-[520px]"
      />

      <div className="pointer-events-none absolute left-4 top-4 max-w-sm sm:left-6 sm:top-6">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-amber-300" />
          LIVE 3D-ZEITZONEN-GLOBUS
        </div>
        <h2 className="text-xl font-extrabold tracking-tight text-white drop-shadow sm:text-2xl lg:text-3xl">
          Die Welt feiert <span className="gold-text">{targetYear}</span>
        </h2>
        <p className="mt-1 text-xs text-slate-300/90 sm:text-sm">
          Drehe den Globus oder klicke auf eine Stadt-Markierung für das Live-Feuerwerk über der Skyline.
        </p>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 sm:bottom-6 sm:left-6 sm:right-6">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => globeRef.current?.launchGlobalFireworks()}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 active:scale-95 sm:text-sm"
          >
            <span>🚀</span> Globales Feuerwerk
          </button>
          <button
            type="button"
            aria-pressed={zones}
            onClick={() => {
              globeRef.current?.setZonesVisible(!zones);
              setZones(!zones);
            }}
            className={controlButton}
          >
            🌐 Zeitzonen: <span className="text-amber-300">{zones ? 'An' : 'Aus'}</span>
          </button>
          <button
            type="button"
            aria-pressed={rotate}
            onClick={() => {
              globeRef.current?.setAutoRotate(!rotate);
              setRotate(!rotate);
            }}
            className={controlButton}
          >
            🔄 Rotation: <span className="text-emerald-300">{rotate ? 'An' : 'Aus'}</span>
          </button>
          <button
            type="button"
            onClick={() => globeRef.current?.focusMidnight()}
            className="cursor-pointer rounded-xl border border-amber-500/40 bg-slate-900/80 px-3.5 py-2.5 text-xs font-medium text-amber-200 transition hover:bg-slate-800 sm:text-sm"
          >
            🎯 Nächste Mitternacht
          </button>
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-600/70 bg-slate-900/80">
            <button
              type="button"
              title="Heranzoomen"
              aria-label="Heranzoomen"
              onClick={() => globeRef.current?.zoomBy(-0.65)}
              className="cursor-pointer px-3 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-slate-800 sm:text-sm"
            >
              ＋
            </button>
            <button
              type="button"
              title="Herauszoomen"
              aria-label="Herauszoomen"
              onClick={() => globeRef.current?.zoomBy(0.65)}
              className="cursor-pointer border-l border-slate-700/70 px-3 py-2.5 text-xs font-bold text-slate-100 transition hover:bg-slate-800 sm:text-sm"
            >
              －
            </button>
          </div>
        </div>

        <div className="pointer-events-none hidden items-center gap-2 rounded-full border border-slate-700/60 bg-slate-950/75 px-3 py-1.5 text-[11px] text-slate-300 sm:flex">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400/70" /> Mitternachts-Zeitzone (00:00)
          <span className="ml-2 inline-block h-2.5 w-2.5 rounded-sm bg-sky-400/50" /> UTC-Streifen (15°)
        </div>
      </div>

      {hover && (
        <div
          className="pointer-events-none fixed z-50 rounded-xl border border-amber-400/50 bg-slate-950/90 px-3.5 py-2 text-xs shadow-xl backdrop-blur-md"
          style={{ left: hover.x + 14, top: hover.y - 12 }}
        >
          <div className="flex items-center gap-2">
            <span className="text-base">{hover.city.flag}</span>
            <div>
              <div className="font-bold leading-tight text-white">
                {hover.city.name}, {hover.city.country}
              </div>
              {hoverStatus && (
                <div className="font-mono-num text-[11px] text-amber-300">
                  {hoverStatus.timeStr} • {hoverStatus.countdownStr}
                </div>
              )}
            </div>
          </div>
          <div className="mt-1 text-[10px] text-slate-400">Klicken für Skyline-Feuerwerk</div>
        </div>
      )}
    </section>
  );
}
