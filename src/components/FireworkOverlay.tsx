import { useEffect, useRef, useState } from 'react';
import type { City } from '../data/cities';
import { FireworkShow } from '../engine/fireworks';
import type { NyeStatus } from '../lib/time';

interface FireworkOverlayProps {
  city: City;
  status: NyeStatus;
  soundOn: boolean;
  onToggleSound: () => void;
  onClose: () => void;
}

const overlayButton =
  'pointer-events-auto cursor-pointer rounded-xl border border-slate-600/70 bg-slate-900/85 px-4 py-2.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-slate-800 sm:text-sm';

/** Vollbild-Stadtansicht: Skyline der Stadt mit Feuerwerk dahinter. */
export function FireworkOverlay({ city, status, soundOn, onToggleSound, onClose }: FireworkOverlayProps) {
  const bgRef = useRef<HTMLCanvasElement>(null);
  const fwRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const showRef = useRef<FireworkShow | null>(null);
  const wasCelebrating = useRef(status.isCelebrating);
  const [paused, setPaused] = useState(false);

  // Show starten und beim Schließen sauber beenden
  useEffect(() => {
    const bg = bgRef.current, fw = fwRef.current, front = frontRef.current;
    if (!bg || !fw || !front) return;
    let show: FireworkShow;
    try {
      show = new FireworkShow(bg, fw, front);
      show.start(city);
    } catch (err) {
      console.error('Stadtansicht konnte nicht aufgebaut werden:', err);
      onClose();
      return;
    }
    showRef.current = show;
    return () => {
      show.stop();
      showRef.current = null;
    };
  }, [city, onClose]);

  // Hintergrund nicht mitscrollen lassen; Escape schließt
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Nach Mitternacht dichter feuern; wer den Jahreswechsel live erlebt, bekommt das Finale
  useEffect(() => {
    const show = showRef.current;
    show?.setIntense(status.isCelebrating);
    if (status.isCelebrating && !wasCelebrating.current) show?.finale();
    wasCelebrating.current = status.isCelebrating;
  }, [status.isCelebrating]);

  const lastSeconds = !status.isCelebrating && status.diffSec <= 10;
  const kicker = status.isCelebrating ? 'Happy New Year' : lastSeconds ? 'Gleich ist es so weit' : `Noch ${status.countdownStr} bis`;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black" role="dialog" aria-modal="true" aria-label={`Feuerwerk über ${city.name}`}>
      {/* Ebenen: Himmel → Feuerwerk → Skyline mit Wasser und Lichtern */}
      <canvas ref={bgRef} className="absolute inset-0 block h-full w-full" />
      <canvas ref={fwRef} className="absolute inset-0 block h-full w-full" />
      <canvas
        ref={frontRef}
        className="absolute inset-0 block h-full w-full cursor-crosshair touch-manipulation"
        onPointerDown={e => showRef.current?.launchAt(e.clientX, e.clientY)}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_55%,_rgba(0,0,0,0.55)_100%)]" />

      <div className="pointer-events-none absolute left-0 right-0 top-0 flex items-center justify-between gap-3 p-4 sm:p-6">
        <div className="flex items-center gap-3 rounded-xl border border-slate-700/60 bg-slate-900/75 px-3.5 py-2 backdrop-blur-md">
          <span className="text-2xl leading-none">{city.flag}</span>
          <div>
            <div className="text-sm font-bold leading-tight text-white sm:text-base">
              {city.name}, {city.country}
            </div>
            <div className="font-mono-num text-xs text-amber-300">
              {status.timeStr} • {status.dateStr}
            </div>
          </div>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="pointer-events-auto cursor-pointer rounded-xl border border-slate-600/70 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-slate-800 sm:text-sm"
        >
          ✕ Zurück
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-[11vh] flex flex-col items-center px-4 text-center">
        <div className="animate-fade-in-up">
          <div className="mb-2 text-xs font-semibold uppercase tracking-[0.35em] text-amber-300/90 drop-shadow-lg sm:text-sm">{kicker}</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-6xl">{city.name}</h2>
          <div className="gold-text font-mono-num animate-pulse-glow mt-1 text-4xl font-black drop-shadow-[0_6px_35px_rgba(251,191,36,0.45)] sm:text-6xl lg:text-7xl">
            {lastSeconds ? status.diffSec : status.targetYear}
          </div>
          <p className="mx-auto mt-3 max-w-md text-xs text-slate-300/85 drop-shadow sm:text-sm">
            Klicke oder tippe in den Himmel, um eigene Raketen zu zünden!
          </p>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-center gap-2 sm:bottom-6 sm:left-6 sm:right-6 sm:gap-3">
        <button
          type="button"
          onClick={() => showRef.current?.finale()}
          className="pointer-events-auto cursor-pointer rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95 sm:text-sm"
        >
          💥 Großes Finale!
        </button>
        <button type="button" aria-pressed={soundOn} onClick={onToggleSound} className={overlayButton}>
          {soundOn ? '🔊 Ton An' : '🔇 Ton Aus'}
        </button>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => {
            showRef.current?.setPaused(!paused);
            setPaused(!paused);
          }}
          className={overlayButton}
        >
          {paused ? '▶️ Weiter' : '⏸️ Pause'}
        </button>
      </div>
    </div>
  );
}
