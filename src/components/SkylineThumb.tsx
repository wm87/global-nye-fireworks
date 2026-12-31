import { useEffect, useRef } from 'react';
import type { City } from '../data/cities';
import { getThumb, THUMB_DPR, THUMB_HEIGHT, THUMB_WIDTH } from '../engine/thumbs';

/** Skyline-Vorschaubild einer Stadt (wird einmal berechnet und gecacht). */
export function SkylineThumb({ city }: { city: City }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    getThumb(city)
      .then(source => {
        const canvas = ref.current;
        if (cancelled || !canvas) return;
        canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
      })
      .catch((err: unknown) => console.error(`Skyline-Vorschau für ${city.id} fehlgeschlagen:`, err));
    return () => {
      cancelled = true;
    };
  }, [city]);

  return (
    <canvas
      ref={ref}
      width={Math.round(THUMB_WIDTH * THUMB_DPR)}
      height={Math.round(THUMB_HEIGHT * THUMB_DPR)}
      aria-hidden="true"
      className="city-thumb block h-full w-full object-cover"
    />
  );
}
