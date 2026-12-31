import type { City } from '../data/cities';
import { buildThumb } from './skyline';

export const THUMB_WIDTH = 460;
export const THUMB_HEIGHT = 128;
export const THUMB_DPR = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2);

const cache = new Map<string, HTMLCanvasElement>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * Liefert das Skyline-Vorschaubild einer Stadt. Die Bilder werden einmal berechnet,
 * gecacht und nacheinander erzeugt, damit der erste Seitenaufbau nicht blockiert.
 */
export function getThumb(city: City): Promise<HTMLCanvasElement> {
  const hit = cache.get(city.id);
  if (hit) return Promise.resolve(hit);
  const job = queue.then(() => new Promise<HTMLCanvasElement>(resolve => {
    setTimeout(() => {
      let canvas = cache.get(city.id);
      if (!canvas) {
        canvas = buildThumb(city, THUMB_WIDTH, THUMB_HEIGHT, THUMB_DPR);
        cache.set(city.id, canvas);
      }
      resolve(canvas);
    }, 0);
  }));
  queue = job.catch(() => undefined);
  return job;
}
