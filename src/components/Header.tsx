import { CITIES } from '../data/cities';

interface HeaderProps {
  targetYear: number;
  now: Date;
  soundOn: boolean;
  onToggleSound: () => void;
}

export function Header({ targetYear, now, soundOn, onToggleSound }: HeaderProps) {
  return (
    <header className="glass sticky top-0 z-30 border-b border-slate-800/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-xl shadow-lg shadow-amber-500/20">
            🎆
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-none tracking-tight sm:text-lg">
              <span className="gold-text">GLOBAL NYE</span> <span className="text-slate-100">FIREWORKS</span>
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
              {CITIES.length} Metropolen • Live-Zeitzonen • <span className="font-semibold text-amber-300">{targetYear}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-700/60 bg-slate-900/80 px-3 py-1.5 text-xs md:flex">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <span className="text-slate-400">UTC:</span>
            <span className="font-mono-num font-semibold text-slate-100">{now.toISOString().substring(11, 19)}</span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-800/80 px-3 py-2 text-xs font-medium transition hover:bg-slate-700/80 sm:text-sm"
          >
            <span>{soundOn ? '🔊' : '🔇'}</span>
            <span className="hidden sm:inline">{soundOn ? 'Ton An' : 'Ton Aus'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
