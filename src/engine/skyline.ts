/**
 * Skyline-Engine
 *
 * Jede Stadt wird prozedural in einem Entwurfsraum gezeichnet (1600 Einheiten
 * breit, y nach oben, Grundlinie = Horizont): Berge, ferne Stadt, Wahrzeichen,
 * beleuchtete Fenster, Wasser mit Spiegelung und Vordergrund.
 */
import type { City } from '../data/cities';

export type Fill = string | CanvasGradient;
export interface Point { x: number; y: number }
export interface Beacon extends Point { col: string; ph: number; sp: number }
export interface Beam extends Point {
  len: number; col: string; w: number; ang: number; sweep: number; sp: number; ph: number;
  a?: number; rot?: boolean;
}
type BeamOpts = Partial<Omit<Beam, 'x' | 'y' | 'len'>> & { len: number; fixedPh?: boolean };

interface Env { L: number; R: number; beacons: Beacon[]; sparkles: Point[]; beams: Beam[]; launch: Point[] }

interface WinOpts { cw?: number; ch?: number; gx?: number; gy?: number; lit?: number; a?: number; mode?: 'rows' | 'grid'; cols?: string[] }
interface TowerOpts { d?: number; col?: string; top?: number; lit?: number; cols?: string[]; wins?: boolean }
interface CityOpts { h: number[]; w: number[]; d?: number; lit?: number; top?: number; cols?: string[]; gap?: number[]; env?: (t: number, x: number) => number }
interface HouseOpts { h?: number[]; cols?: string[]; roof?: string[]; lit?: number }
interface RidgeOpts { base: number; amp: number; f: number; seed?: number; col?: string; snow?: number; env?: (t: number, x: number) => number }
interface WheelOpts { col?: string; rim?: string; lights?: string[] }
interface SuspOpts { t: [number, number]; th: number; deck: number; col?: string; cable?: string; cw?: number; lc?: string; tower: (x: number) => void }
interface ArchOpts { deck: number; top: number; col?: string; lc?: string; pylons?: boolean }
interface EiffelOpts { slim?: number; lights?: string; sparkle?: boolean; beacon?: boolean; beaconCol?: string }

/** Zeichen-Werkzeugkasten, den jede Stadtdefinition bekommt. */
interface Kit {
  c: CanvasRenderingContext2D;
  r: () => number;
  rr: (a: number, b: number) => number;
  pick: <T>(a: T[]) => T;
  COL: string[];
  haze: string;
  pal: string[];
  L: number;
  R: number;
  grad: (y0: number, y1: number, c0: string, c1: string) => CanvasGradient;
  rect: (x: number, y: number, w: number, h: number, f: Fill, a?: number) => void;
  poly: (p: number[], f: Fill, a?: number) => void;
  circle: (x: number, y: number, rad: number, f: Fill, a?: number) => void;
  dome: (x: number, y: number, rx: number, ry: number, f: Fill, a?: number) => void;
  line: (x0: number, y0: number, x1: number, y1: number, w: number, col: Fill, a?: number) => void;
  dot: (x: number, y: number, rad: number, col: string, a?: number) => void;
  lights: (x0: number, y0: number, x1: number, y1: number, n: number, col: string, rad?: number, a?: number) => void;
  fog: (x: number, y: number, rx: number, ry: number, a?: number) => void;
  at: (x: number, y: number, s: number, fn: () => void) => void;
  beacon: (x: number, y: number, col?: string) => void;
  sparkle: (x: number, y: number) => void;
  beam: (x: number, y: number, o: BeamOpts) => void;
  launch: (x: number, y?: number) => void;
  hill: (pts: number[][], f: Fill, o?: { snow: number; top: number }) => void;
  ridge: (x0: number, x1: number, o: RidgeOpts) => void;
  wins: (x: number, y: number, w: number, h: number, o?: WinOpts) => void;
  tower: (x: number, w: number, h: number, o?: TowerOpts) => number;
  city: (x0: number, x1: number, o: CityOpts) => void;
  houses: (x0: number, x1: number, o?: HouseOpts) => void;
  tree: (x: number, y: number, h: number, col?: string) => void;
  palm: (x: number, y: number, h: number, lean?: number, col?: string) => void;
  wheel: (x: number, cy: number, rad: number, o?: WheelOpts) => void;
  susp: (x0: number, x1: number, o: SuspOpts) => void;
  arch: (x0: number, x1: number, o: ArchOpts) => (x: number) => number;
  eiffel: (x: number, h: number, fill: Fill, o?: EiffelOpts) => void;
}

interface CityDef {
  sky?: string[]; glow?: string; glowA?: number; haze?: string; water?: boolean; tall?: number;
  stars?: number; milky?: boolean; aurora?: boolean; lights?: number; lightCols?: string[];
  build: (S: Kit) => void;
  fg?: (S: Kit) => void;
}

/** Fertig aufgebaute Szene für die Stadtansicht (Koordinaten in CSS-Pixeln). */
export interface Scene {
  bg: HTMLCanvasElement;
  front: HTMLCanvasElement;
  hy: number;
  k: number;
  water: boolean;
  glow: string;
  beacons: Beacon[];
  sparkles: Point[];
  beams: Beam[];
  launch: Point[];
}

const TAU = Math.PI * 2;
const PI = Math.PI;
const WARM = ['#ffd58a', '#ffc266', '#ffe6b0', '#fff1d0', '#ffb347', '#cfe6ff'];

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
/** Deterministischer Zufallsgenerator: dieselbe Stadt sieht immer gleich aus. */
const mulberry = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hexRgb = (h: string): number[] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number): string => {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};
export const rgba = (h: string, a: number): string => { const [r, g, b] = hexRgb(h); return `rgba(${r},${g},${b},${a})`; };
const G = (x: number, c: number, w: number): number => Math.exp(-Math.pow((x - c) / w, 2));
const tab = (T: number[][], y: number): number => {
  for (let i = 1; i < T.length; i++) {
    if (y <= T[i][0]) { const t = (y - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * t; }
  }
  return T[T.length - 1][1];
};
const EIFFEL_HW = [[0, 21], [9, 16.5], [16, 13.6], [29, 9.7], [34, 8.4], [50, 5.5], [72, 3], [92, 1.1], [100, 0.4]];

/* ---------- Zeichen-Werkzeugkasten ---------- */
function kit(c: CanvasRenderingContext2D, city: City, def: CityDef, env: Env): Kit {
    const r = mulberry(hash(city.id) ^ 0x9e3779b9);
    const rr = (a: number, b: number) => a + (b - a) * r();
    const pick = <T,>(a: T[]): T => a[(r() * a.length) | 0];
    const haze = def.haze || '#27305a';
    const COL = [mix(haze, '#000000', 0.28), mix(haze, '#000000', 0.6), mix(haze, '#000000', 0.84)];
    let TX = 0, TY = 0, TS = 1;
    const S = { c, r, rr, pick, COL, haze, pal: city.colors, L: env.L, R: env.R } as Kit;

    S.grad = (y0, y1, c0, c1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
    S.rect = (x, y, w, h, f, a) => { if (a != null) c.globalAlpha = a; c.fillStyle = f; c.fillRect(x, y, w, h); if (a != null) c.globalAlpha = 1; };
    S.poly = (p, f, a) => {
        c.beginPath(); c.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
        c.closePath();
        if (a != null) c.globalAlpha = a;
        c.fillStyle = f; c.fill();
        if (a != null) c.globalAlpha = 1;
    };
    S.circle = (x, y, rad, f, a) => { if (a != null) c.globalAlpha = a; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fillStyle = f; c.fill(); if (a != null) c.globalAlpha = 1; };
    S.dome = (x, y, rx, ry, f, a) => { if (a != null) c.globalAlpha = a; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, PI); c.closePath(); c.fillStyle = f; c.fill(); if (a != null) c.globalAlpha = 1; };
    S.line = (x0, y0, x1, y1, w, col, a) => { if (a != null) c.globalAlpha = a; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = col; c.stroke(); if (a != null) c.globalAlpha = 1; };
    S.dot = (x, y, rad, col, a = 1) => {
        c.fillStyle = col;
        c.globalAlpha = a * 0.2; c.beginPath(); c.arc(x, y, rad * 3, 0, TAU); c.fill();
        c.globalAlpha = a; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
        c.globalAlpha = 1;
    };
    S.lights = (x0, y0, x1, y1, n, col, rad = 0.9, a = 1) => { for (let i = 0; i <= n; i++) S.dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, rad, col, a); };
    S.fog = (x, y, rx, ry, a = 0.1) => {
        c.save(); c.translate(x, y); c.scale(rx, ry);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(215,225,245,${a})`); g.addColorStop(1, 'rgba(215,225,245,0)');
        c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
    };
    S.at = (x, y, s, fn) => {
        const o = [TX, TY, TS];
        c.save(); c.translate(x, y); c.scale(s, s);
        TX += x * TS; TY += y * TS; TS *= s;
        fn();
        c.restore();
        TX = o[0]; TY = o[1]; TS = o[2];
    };
    // Animierte Elemente (werden pro Frame gezeichnet)
    S.beacon = (x, y, col = '#ff4040') => env.beacons.push({ x: TX + x * TS, y: TY + y * TS, col, ph: r() * TAU, sp: 0.8 + r() * 0.6 });
    S.sparkle = (x, y) => env.sparkles.push({ x: TX + x * TS, y: TY + y * TS });
    S.beam = (x, y, o) => env.beams.push(Object.assign({ w: 0.03, ang: PI / 2, sweep: 0, sp: 1, ph: r() * TAU, col: '#ffffff' }, o, { x: TX + x * TS, y: TY + y * TS, len: o.len * TS }));
    S.launch = (x, y = 0) => env.launch.push({ x: TX + x * TS, y: TY + y * TS });

    S.hill = (pts, f, o) => {
        c.beginPath(); c.moveTo(pts[0][0], -8); c.lineTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
        const l = pts[pts.length - 1];
        c.lineTo(l[0], l[1]); c.lineTo(l[0], -8); c.closePath();
        c.fillStyle = f; c.fill();
        if (o && o.snow != null) {
            c.save(); c.clip();
            c.fillStyle = S.grad(o.snow, o.top, 'rgba(225,235,255,0)', 'rgba(225,235,255,0.6)');
            c.fillRect(pts[0][0], o.snow, l[0] - pts[0][0], o.top - o.snow + 20);
            c.restore();
        }
    };
    const nz = (x: number, s: number) => {
        const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
        const h = (n: number) => { let t = Math.imul(n ^ s, 0x45d9f3b); t ^= t >>> 15; t = Math.imul(t, 0x2c1b3c6d); t ^= t >>> 13; return (t >>> 0) / 4294967296; };
        return h(i) * (1 - u) + h(i + 1) * u;
    };
    S.ridge = (x0, x1, o) => {
        const seed = (o.seed || 1) * 7919;
        let top = 0;
        c.beginPath(); c.moveTo(x0, -8);
        for (let x = x0; x <= x1 + 6; x += 6) {
            const t = (x - x0) / (x1 - x0);
            const n = nz(x * o.f, seed) * 0.55 + nz(x * o.f * 2.1, seed + 7) * 0.28 + nz(x * o.f * 4.7, seed + 13) * 0.17;
            const y = (o.base + o.amp * n) * (o.env ? o.env(t, x) : 1);
            if (y > top) top = y;
            c.lineTo(x, y);
        }
        c.lineTo(x1 + 6, -8); c.closePath();
        c.fillStyle = o.col || COL[0]; c.fill();
        if (o.snow) {
            c.save(); c.clip();
            c.fillStyle = S.grad(top * o.snow, top, 'rgba(225,235,255,0)', 'rgba(225,235,255,0.55)');
            c.fillRect(x0, top * o.snow, x1 - x0 + 6, top);
            c.restore();
        }
    };

    S.wins = (x, y, w, h, o = {}) => {
        const cw = o.cw || 4, ch = o.ch || 5.6, gx = o.gx || 2.8, gy = o.gy || 3.6, lit = o.lit ?? 0.42, a = o.a ?? 1;
        const cols = Math.floor((w + gx) / (cw + gx)), rows = Math.floor((h + gy) / (ch + gy));
        if (cols < 1 || rows < 1) return;
        const px = x + (w - (cols * (cw + gx) - gx)) / 2;
        const mode = o.mode || (r() < 0.28 ? 'rows' : 'grid');
        const palette = o.cols || WARM;
        const tone = r() < 0.2 ? '#cfe6ff' : null;
        for (let j = 0; j < rows; j++) {
            const rowP = mode === 'rows' ? (r() < lit * 1.2 ? 0.88 : 0.06) : lit;
            for (let i = 0; i < cols; i++) {
                if (r() >= rowP) continue;
                c.globalAlpha = a * (0.35 + r() * 0.65);
                c.fillStyle = tone && r() < 0.7 ? tone : pick(palette);
                c.fillRect(px + i * (cw + gx), y + j * (ch + gy), cw, ch);
            }
        }
        c.globalAlpha = 1;
    };
    S.tower = (x, w, h, o = {}) => {
        const d = o.d ?? 1, col = o.col || COL[d];
        S.rect(x, 0, w, h, col);
        if (d > 0) { S.rect(x + w * 0.62, 0, w * 0.38, h, '#000', 0.3); S.rect(x, 0, Math.min(0.9, w * 0.06), h, haze, 0.55); }
        const style = o.top ?? (h > 170 ? pick([1, 2, 2, 3, 4]) : pick([0, 0, 0, 1, 3, 5]));
        let top = h;
        if (style === 0) { S.rect(x + w * rr(0.1, 0.5), h, w * 0.3, rr(2, 6), col); }
        else if (style === 1 || style === 2) {
            S.rect(x + w * 0.14, h, w * 0.72, h * 0.07, col); S.rect(x + w * 0.3, h * 1.07, w * 0.4, h * 0.05, col); top = h * 1.12;
            if (style === 2) { S.rect(x + w / 2 - 0.7, top, 1.4, h * 0.2, col); top += h * 0.2; }
        }
        else if (style === 3) { S.poly([x, h, x + w, h, x + w, h + w * 0.55], col); }
        else if (style === 4) { S.poly([x, h, x + w / 2, h + w * 0.8, x + w, h], col); top = h + w * 0.8; }
        else if (style === 5) { S.dome(x + w / 2, h, w / 2, w * 0.3, col); }
        else if (style === 6) { S.poly([x - 1, h, x + 1.5, h + 7, x + w - 1.5, h + 7, x + w + 1, h], '#0a0c16'); S.rect(x + w * 0.25, h + 7, 2, 3, '#0a0c16'); S.rect(x + w * 0.7, h + 7, 2, 2.4, '#0a0c16'); }
        if (o.wins !== false) {
            if (d === 0) S.wins(x + 1, 2, w - 2, h - 3, { cw: 2.2, ch: 3, gx: 2.2, gy: 2.8, a: 0.5, lit: o.lit ?? 0.3, cols: o.cols });
            else S.wins(x + 1.6, 2.5, w - 3.2, h - 5, { lit: o.lit, cols: o.cols, a: d === 1 ? 0.92 : 1 });
        }
        if (top > 190 && d > 0 && (style === 1 || style === 2 || style === 4)) S.beacon(x + w / 2, top + 1.5);
        return top;
    };
    S.city = (x0, x1, o) => {
        let x = x0;
        const gap = o.gap || [-3, 5];
        while (x < x1) {
            const w = rr(o.w[0], o.w[1]);
            const m = o.env ? o.env((x - x0) / (x1 - x0), x + w / 2) : 1;
            const h = rr(o.h[0], o.h[1]) * m;
            if (h > 5) S.tower(x, w, h, { d: o.d, lit: o.lit, top: o.top, cols: o.cols });
            x += w + rr(gap[0], gap[1]);
        }
    };
    S.houses = (x0, x1, o = {}) => {
        let x = x0;
        const hr = o.h || [16, 32];
        while (x < x1) {
            const w = rr(13, 24), h = rr(hr[0], hr[1]), rh = rr(6, 13);
            S.rect(x, 0, w, h, o.cols ? pick(o.cols) : COL[2]);
            S.poly([x - 1, h, x + w / 2, h + rh, x + w + 1, h], o.roof ? pick(o.roof) : '#0b0d16');
            if (r() < 0.4) S.rect(x + w * 0.7, h + rh * 0.3, 1.8, rh * 0.6, '#0b0d16');
            S.wins(x + 2.5, 2.5, w - 5, h - 4, { cw: 2.8, ch: 3.8, gx: 3.4, gy: 4.2, lit: o.lit ?? 0.5, mode: 'grid' });
            x += w + rr(-1, 2);
        }
    };
    S.tree = (x, y, h, col = '#05090a') => {
        S.rect(x - 0.7, y, 1.4, h * 0.45, col);
        S.circle(x, y + h * 0.62, h * 0.34, col); S.circle(x - h * 0.2, y + h * 0.5, h * 0.24, col); S.circle(x + h * 0.2, y + h * 0.5, h * 0.24, col);
    };
    S.palm = (x, y, h, lean = 0, col = '#03050a') => {
        c.strokeStyle = col; c.lineCap = 'round';
        const tx = x + lean, ty = y + h;
        c.lineWidth = Math.max(1.3, h * 0.045);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.15, y + h * 0.6, tx, ty); c.stroke();
        c.lineWidth = Math.max(1, h * 0.034);
        for (let i = 0; i < 7; i++) {
            const a = -0.35 + (i / 6) * (PI + 0.7), len = h * (0.34 + r() * 0.12);
            c.beginPath(); c.moveTo(tx, ty);
            c.quadraticCurveTo(tx + Math.cos(a) * len * 0.55, ty + Math.sin(a) * len * 0.6 + len * 0.18, tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.55 - len * 0.28);
            c.stroke();
        }
        c.lineCap = 'butt';
    };
    S.wheel = (x, cy, rad, o = {}) => {
        const col = o.col || COL[2], lc = o.lights || ['#ffffff'];
        S.line(x - rad * 0.42, 0, x, cy, rad * 0.03 + 1, col); S.line(x + rad * 0.42, 0, x, cy, rad * 0.03 + 1, col);
        c.strokeStyle = o.rim || '#93a4c8'; c.globalAlpha = 0.6;
        c.lineWidth = 1.2; c.beginPath(); c.arc(x, cy, rad, 0, TAU); c.stroke();
        c.lineWidth = 0.6; c.beginPath(); c.arc(x, cy, rad * 0.9, 0, TAU); c.stroke();
        c.lineWidth = 0.4; c.beginPath();
        for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.moveTo(x, cy); c.lineTo(x + Math.cos(a) * rad, cy + Math.sin(a) * rad); }
        c.stroke(); c.globalAlpha = 1;
        for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; S.dot(x + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.max(0.8, rad * 0.016), lc[i % lc.length], 0.95); }
        S.dot(x, cy, rad * 0.05, lc[0], 0.9);
    };
    // Hängebrücke (Golden Gate, Brooklyn Bridge)
    S.susp = (x0, x1, o) => {
        const [xa, xb] = o.t, th = o.th, dk = o.deck, col = o.col || COL[2], lc = o.lc || '#ffd58a';
        const side = dk + (th - dk) * 0.3;
        const spans = [[x0, dk + 1, xa, th, side], [xa, th, xb, th, 2 * (dk + 6) - th], [xb, th, x1, dk + 1, side]];
        const yAt = (s: number[], x: number) => { const t = (x - s[0]) / (s[2] - s[0]); return s[1] * (1 - t) * (1 - t) + 2 * s[4] * t * (1 - t) + s[3] * t * t; };
        for (const s of spans) {
            c.strokeStyle = o.cable || col; c.lineWidth = o.cw || 1.3;
            c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo((s[0] + s[2]) / 2, s[4], s[2], s[3]); c.stroke();
            c.lineWidth = 0.4; c.globalAlpha = 0.7; c.beginPath();
            for (let x = Math.ceil(s[0] / 7) * 7; x < s[2]; x += 7) { const y = yAt(s, x); if (y > dk) { c.moveTo(x, dk); c.lineTo(x, y); } }
            c.stroke(); c.globalAlpha = 1;
            const n = Math.max(2, Math.round((s[2] - s[0]) / 16));
            for (let i = 0; i <= n; i++) { const x = s[0] + (s[2] - s[0]) * i / n; S.dot(x, yAt(s, x) + 0.6, 0.55, lc, 0.85); }
        }
        S.rect(x0, dk - 1.8, x1 - x0, 3.4, col);
        S.lights(x0, dk + 2.2, x1, dk + 2.2, Math.round((x1 - x0) / 11), lc, 0.5, 0.8);
        for (const x of [xa, xb]) { o.tower(x); S.beacon(x, th + 2.5); }
    };
    // Stahlbogenbrücke (Sydney, Auckland)
    S.arch = (x0, x1, o) => {
        const dk = o.deck, top = o.top, col = o.col || COL[2], lc = o.lc || '#ffd58a', mx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
        const up = (x: number) => { const t = (x - mx) / hw; return dk + 7 + (top - dk - 7) * (1 - t * t); };
        const lo = (x: number) => { const t = (x - mx) / hw; return top * 0.8 * (1 - t * t); };
        c.beginPath(); c.moveTo(x0, up(x0));
        for (let x = x0; x <= x1; x += 4) c.lineTo(x, up(x));
        for (let x = x1; x >= x0; x -= 4) c.lineTo(x, lo(x));
        c.closePath(); c.fillStyle = col; c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
        c.strokeStyle = col; c.lineWidth = 2;
        for (const f of [up, lo]) { c.beginPath(); for (let x = x0; x <= x1; x += 4) c.lineTo(x, f(x)); c.lineTo(x1, f(x1)); c.stroke(); }
        c.lineWidth = 0.6; c.beginPath();
        for (let x = x0, i = 0; x < x1; x += 9, i++) {
            const xn = Math.min(x1, x + 9);
            c.moveTo(x, lo(x)); c.lineTo(x, up(x));
            c.moveTo(x, i % 2 ? lo(x) : up(x)); c.lineTo(xn, i % 2 ? up(xn) : lo(xn));
            c.moveTo(x, lo(x)); c.lineTo(x, dk);
        }
        c.stroke();
        S.rect(x0 - 70, dk - 1.6, (x1 - x0) + 140, 3.2, col);
        if (o.pylons !== false) for (const x of [x0 - 4, x1 + 4]) { S.rect(x - 6, 0, 12, dk + 22, COL[2]); S.rect(x - 7, dk + 22, 14, 2.5, COL[2]); S.dot(x, dk + 27, 1, lc, 0.9); }
        S.lights(x0 - 70, dk + 2, x1 + 70, dk + 2, Math.round((x1 - x0 + 140) / 10), lc, 0.5, 0.8);
        for (let i = 0; i <= 20; i++) { const x = x0 + (x1 - x0) * i / 20; S.dot(x, up(x) + 0.8, 0.6, lc, 0.9); }
        S.beacon(mx, top + 2.5);
        return up;
    };
    // Stahlfachwerkturm (Eiffelturm, Tokyo Tower, Paris Las Vegas)
    S.eiffel = (x, h, fill, o = {}) => S.at(x, 0, h / 100, () => {
        c.save(); c.scale(o.slim || 1, 1);
        c.beginPath();
        c.moveTo(-21, 0); c.quadraticCurveTo(-9, 22, -5.5, 50); c.quadraticCurveTo(-3, 72, -1.1, 92); c.lineTo(-0.45, 100); c.lineTo(0.45, 100); c.lineTo(1.1, 92);
        c.quadraticCurveTo(3, 72, 5.5, 50); c.quadraticCurveTo(9, 22, 21, 0);
        c.lineTo(13.5, 0); c.quadraticCurveTo(9.5, 12.5, 0, 14.5); c.quadraticCurveTo(-9.5, 12.5, -13.5, 0); c.closePath();
        c.moveTo(-7.6, 19.5); c.lineTo(-4.6, 32); c.lineTo(4.6, 32); c.lineTo(7.6, 19.5); c.closePath();
        c.fillStyle = fill; c.fill('evenodd');
        S.rect(-14.6, 15.8, 29.2, 2.6, fill); S.rect(-9.4, 32.6, 18.8, 2.2, fill); S.rect(-2.4, 78, 4.8, 1.6, fill);
        c.strokeStyle = 'rgba(0,0,0,0.38)'; c.lineWidth = 0.32; c.beginPath();
        for (let y = 36; y < 90; y += 5) { const a = tab(EIFFEL_HW, y), b = tab(EIFFEL_HW, y + 5); c.moveTo(-a, y); c.lineTo(b, y + 5); c.moveTo(a, y); c.lineTo(-b, y + 5); }
        for (let y = 2; y < 30; y += 4.5) for (const sgn of [-1, 1]) { const a = tab(EIFFEL_HW, y), b = tab(EIFFEL_HW, y + 4.5); c.moveTo(sgn * a, y); c.lineTo(sgn * (b - 4.5), y + 4.5); c.moveTo(sgn * (a - 5), y); c.lineTo(sgn * b, y + 4.5); }
        c.stroke();
        if (o.lights) for (let y = 2; y < 96; y += 3.2) { const a = tab(EIFFEL_HW, y) - 0.3; S.dot(-a, y, 0.32, o.lights, 0.9); S.dot(a, y, 0.32, o.lights, 0.9); }
        c.restore();
        if (o.sparkle) for (let i = 0; i < 90; i++) { const y = r() * 94, hw = tab(EIFFEL_HW, y); const fx = y < 33 ? (0.72 + r() * 0.28) * (r() < 0.5 ? -1 : 1) : r() * 2 - 1; S.sparkle(fx * hw, y); }
        if (o.beacon) S.beacon(0, 101, o.beaconCol || '#ff4040');
    });
    return S;
}


/* ---------- Wahrzeichen ---------- */
const LM = {
    skyTower(S: Kit, x: number, h: number) { S.at(x, 0, h / 290, () => {
        S.poly([-5, 0, 5, 0, 3, 178, -3, 178], S.grad(0, 178, '#aab6e8', '#3a4266'));
        S.poly([-3, 174, -12, 186, -12, 197, -8, 206, 8, 206, 12, 197, 12, 186, 3, 174], '#141a36');
        S.rect(-12, 186, 24, 2, S.pal[1], 0.8); S.lights(-11, 192, 11, 192, 8, '#e9d5ff', 0.8);
        S.rect(-2.6, 206, 5.2, 24, '#5b678f'); S.poly([-1.4, 230, 1.4, 230, 0.3, 290, -0.3, 290], '#c9d1e6');
        S.beacon(0, 292); S.launch(0, 206); S.launch(0, 232);
    }); },
    opera(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c, g = S.grad(0, 48, '#7d84a6', '#f6f1e4');
        const sail = (x0: number, w: number, h: number, d: number) => {
            c.beginPath(); c.moveTo(x0, 0); c.quadraticCurveTo(x0 + d * w * 0.1, h * 1.1, x0 + d * w, h); c.quadraticCurveTo(x0 + d * w * 0.78, h * 0.4, x0 + d * w * 0.6, 0); c.closePath();
            c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 0.5; c.stroke();
        };
        S.rect(-80, 0, 156, 5, '#231f2e'); S.lights(-78, 5.6, 74, 5.6, 22, '#ffd58a', 0.5, 0.8);
        sail(-40, 16, 22, -1); sail(-48, 28, 38, 1); sail(-28, 22, 28, 1); sail(-12, 14, 17, 1);
        sail(10, 20, 28, -1); sail(2, 34, 46, 1); sail(26, 26, 36, 1); sail(46, 18, 24, 1);
        sail(-70, 12, 14, 1);
    }); },
    sydneyTower(S: Kit, x: number, h: number) { S.at(x, 0, h / 235, () => {
        S.rect(-2.2, 0, 4.4, 172, S.COL[2]); S.rect(-0.4, 4, 0.8, 164, '#ffe6b0', 0.5);
        S.poly([-8, 170, -11, 178, -11, 190, -8, 196, 8, 196, 11, 190, 11, 178, 8, 170], '#2c2414');
        S.rect(-11, 180, 22, 2, '#ffd166', 0.9); S.lights(-10, 187, 10, 187, 7, '#fff1d0', 0.7);
        S.rect(-3, 196, 6, 8, '#2c2414'); S.poly([-1, 204, 1, 204, 0.2, 235, -0.2, 235], '#c9d1e6');
        S.beacon(0, 237); S.launch(0, 197);
    }); },
    fuji(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-270, -8); c.lineTo(-270, 0); c.quadraticCurveTo(-75, 42, -22, 152); c.lineTo(-8, 156); c.lineTo(8, 153); c.lineTo(22, 152); c.quadraticCurveTo(75, 42, 270, 0); c.lineTo(270, -8); c.closePath();
        c.fillStyle = S.COL[0]; c.fill();
        c.save(); c.clip(); c.fillStyle = S.grad(96, 156, 'rgba(230,238,255,0)', 'rgba(230,238,255,0.62)'); c.fillRect(-90, 96, 180, 70); c.restore();
    }); },
    skytree(S: Kit, x: number, h: number) { S.at(x, 0, h / 335, () => {
        S.poly([-8, 0, 8, 0, 2.6, 252, -2.6, 252], S.grad(0, 252, '#cfe3ff', '#4a5a8a'));
        S.rect(-0.5, 16, 1, 232, '#9fd8ff', 0.8);
        S.poly([-2.6, 250, -8, 258, -8, 266, -5, 270, 5, 270, 8, 266, 8, 258, 2.6, 250], '#141a36');
        S.poly([-4, 272, -6.5, 277, -6.5, 283, -3, 287, 3, 287, 6.5, 283, 6.5, 277, 4, 272], '#141a36');
        S.lights(-7.5, 262, 7.5, 262, 6, '#c4b5fd', 0.8); S.lights(-6, 280, 6, 280, 5, '#c4b5fd', 0.7);
        S.rect(-1.6, 287, 3.2, 16, '#8f97b5'); S.poly([-1, 303, 1, 303, 0.2, 335, -0.2, 335], '#dbe4ff');
        S.beacon(0, 337); S.launch(0, 271); S.launch(0, 288);
    }); },
    nTower(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        S.poly([-4, 0, 4, 0, 2.2, 48, -2.2, 48], S.grad(0, 48, '#c9d6ff', '#5b6aa8'));
        S.poly([-2.2, 46, -8, 52, -8, 60, -5, 64, 5, 64, 8, 60, 8, 52, 2.2, 46], '#1a2146');
        S.rect(-8, 54, 16, 2, '#7dd3fc', 0.9); S.lights(-7, 59, 7, 59, 5, '#e0f2fe', 0.7);
        S.rect(-1.3, 64, 2.6, 14, '#8f97b5'); S.poly([-0.8, 78, 0.8, 78, 0.15, 108, -0.15, 108], '#c9d1e6');
        S.beacon(0, 110); S.launch(0, 65);
    }); },
    lotte(S: Kit, x: number, h: number) { S.at(x, 0, h / 410, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-19, 0); c.quadraticCurveTo(-16, 240, -4, 395); c.lineTo(-2, 410); c.lineTo(-0.6, 398); c.lineTo(0.6, 398); c.lineTo(2, 410); c.lineTo(4, 395); c.quadraticCurveTo(16, 240, 19, 0); c.closePath();
        c.fillStyle = S.grad(0, 410, '#0d1330', '#44558a'); c.fill();
        for (let y = 14; y < 380; y += 8.5) { const w = 19 - Math.pow(y / 410, 1.7) * 15.5; if (S.r() < 0.55) S.rect(-w + 1.5, y, 2 * w - 3, 2, '#ffe6b0', 0.12 + S.r() * 0.3); }
        S.rect(-0.4, 8, 0.8, 384, '#cfe3ff', 0.75);
        S.beacon(-2, 412); S.beacon(2, 412); [150, 230, 310, 380].forEach(y => S.launch(0, y));
    }); },
    mbs(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c;
        for (const tx of [-44, 0, 44]) {
            S.poly([tx - 13, 0, tx + 13, 0, tx + 9, 119, tx - 9, 119], '#0a0f22');
            S.wins(tx - 8, 4, 16, 110, { mode: 'rows', lit: 0.6, cw: 2.4, ch: 2.6, gx: 1.6, gy: 2.6 });
            S.launch(tx, 128);
        }
        c.beginPath(); c.moveTo(-64, 118); c.quadraticCurveTo(-70, 126, -60, 127); c.lineTo(76, 127); c.quadraticCurveTo(94, 126, 88, 119); c.closePath(); c.fillStyle = '#0d1328'; c.fill();
        S.lights(-60, 128.5, 82, 128.5, 26, '#ffe6b0', 0.55, 0.8);
    }); },
    supertree(S: Kit, x: number, h: number, col: string) { S.at(x, 0, h / 60, () => {
        S.poly([-1.6, 0, 1.6, 0, 2.4, 40, 13, 58, 10, 60, -10, 60, -13, 58, -2.4, 40], '#150d2a');
        S.line(0, 8, 0, 42, 0.7, col, 0.7); S.lights(-11, 59.5, 11, 59.5, 7, col, 0.8, 0.9);
    }); },
    prang(S: Kit, g: Fill) {
        const c = S.c;
        c.beginPath(); c.moveTo(-17, 42); c.quadraticCurveTo(-15, 105, -5, 142); c.lineTo(-1.2, 170); c.lineTo(1.2, 170); c.lineTo(5, 142); c.quadraticCurveTo(15, 105, 17, 42); c.closePath();
        c.fillStyle = g; c.fill();
        S.rect(-46, 0, 92, 11, g); S.rect(-38, 11, 76, 10, g); S.rect(-30, 21, 60, 10, g); S.rect(-22, 31, 44, 11, g);
        for (let y = 50; y < 140; y += 9) { const hw = 17 - (y - 42) / 100 * 12.5; S.rect(-hw, y, 2 * hw, 0.9, 'rgba(0,0,0,0.3)'); }
        for (const y of [11, 21, 31, 42]) S.rect(-46, y - 0.5, 92, 0.9, 'rgba(0,0,0,0.28)');
    },
    watArun(S: Kit, x: number, s: number) {
        for (const dx of [-62, 62]) S.at(x + dx * s, 0, s * 0.42, () => LM.prang(S, S.grad(0, 170, '#ffe2a8', '#a07a44')));
        S.at(x, 0, s, () => { LM.prang(S, S.grad(0, 170, '#fff0c8', '#b98a4a')); S.dot(0, 171, 0.8, '#fff6d6', 0.9); });
    },
    mahanakhon(S: Kit, x: number, h: number) { S.at(x, 0, h / 335, () => {
        const n = () => Math.floor(S.rr(1, 4)) * 3;
        for (let y = 0; y < 335; y += 5.5) {
            let l = -21, rg = 21;
            if (Math.abs(y - 110) < 42) l += n();
            if (Math.abs(y - 215) < 46) rg -= n();
            if (y > 292) { l += n() * 0.8; rg -= n() * 0.8; }
            S.rect(l, y, rg - l, 5.7, '#0a0e1e');
            if (S.r() < 0.55) S.rect(l + 1.5, y + 1.6, rg - l - 3, 2.1, '#ffe6b0', 0.12 + S.r() * 0.3);
        }
        S.beacon(0, 338); S.launch(0, 336);
    }); },
    thaiTemple(S: Kit, x: number) { S.at(x, 0, 1, () => {
        S.rect(-40, 0, 80, 16, '#171015'); S.wins(-36, 3, 72, 10, { lit: 0.7, cw: 3, ch: 6, gx: 5, gy: 9, mode: 'grid' });
        S.poly([-46, 16, 0, 40, 46, 16], '#1d0f11'); S.poly([-33, 25, 0, 51, 33, 25], '#231214'); S.poly([-20, 35, 0, 61, 20, 35], '#2a1517');
        S.line(0, 61, 0, 74, 0.8, '#ffc266'); S.lights(-46, 16.5, 46, 16.5, 10, '#ffc266', 0.6, 0.8);
        S.line(-46, 16, -50, 21, 0.8, '#ffc266', 0.8); S.line(46, 16, 50, 21, 0.8, '#ffc266', 0.8);
    }); },
    chedi(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-16, 0); c.quadraticCurveTo(-14, 22, -4, 30); c.lineTo(-0.6, 64); c.lineTo(0.6, 64); c.lineTo(4, 30); c.quadraticCurveTo(14, 22, 16, 0); c.closePath();
        c.fillStyle = S.grad(0, 64, '#ffd166', '#a87412'); c.fill();
    }); },
    seaLink(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const col = '#080b15';
        for (let px = -260; px <= 260; px += 40) S.rect(px - 1.5, 0, 3, 22, col);
        S.poly([-10, 0, -6, 0, 0, 72, 6, 0, 10, 0, 2, 84, 2, 130, -2, 130, -2, 84], '#1b2238');
        for (let i = 1; i <= 9; i++) for (const sg of [-1, 1]) S.line(0, 128 - i * 4, sg * i * 21, 24, 0.45, '#cfd8ff', 0.55);
        S.rect(-270, 22, 540, 2.6, col); S.lights(-268, 25.5, 268, 25.5, 44, '#ffd58a', 0.5, 0.85);
        S.beacon(0, 132);
    }); },
    gateway(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c, g = S.grad(0, 70, '#ffd9a0', '#8a5a2a'), dark = '#1c1008';
        S.rect(-42, 0, 84, 44, g); S.rect(-45, 44, 90, 3, g); S.rect(-30, 47, 60, 8, g);
        const arch = (ax: number, w: number, h: number) => { c.beginPath(); c.moveTo(ax - w, 0); c.lineTo(ax - w, h * 0.6); c.quadraticCurveTo(ax - w, h * 0.92, ax, h); c.quadraticCurveTo(ax + w, h * 0.92, ax + w, h * 0.6); c.lineTo(ax + w, 0); c.closePath(); c.fillStyle = dark; c.fill(); };
        arch(0, 11, 38); arch(-27, 5.5, 24); arch(27, 5.5, 24);
        S.dot(0, 8, 2.6, '#ffb347', 0.7);
        for (const tx of [-42, -19, 19, 42]) { S.rect(tx - 3.2, 0, 6.4, 58, g); S.dome(tx, 58, 4, 4.5, g); S.line(tx, 62, tx, 67, 0.5, '#8a5a2a'); }
        S.dome(0, 55, 13, 9, g);
    }); },
    tajHotel(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c;
        S.rect(-85, 0, 170, 52, '#17121f'); S.wins(-82, 3, 164, 46, { lit: 0.62, cw: 2.8, ch: 4.6, gx: 3.2, gy: 4.2, mode: 'grid' });
        const onion = (ox: number, y: number, w: number, h: number) => { c.beginPath(); c.moveTo(ox - w, y); c.quadraticCurveTo(ox - w * 1.3, y + h * 0.6, ox, y + h); c.quadraticCurveTo(ox + w * 1.3, y + h * 0.6, ox + w, y); c.closePath(); c.fillStyle = S.grad(y, y + h, '#c4553f', '#6e251d'); c.fill(); S.line(ox, y + h, ox, y + h + h * 0.22, 0.6, '#ffd58a'); };
        S.rect(-14, 52, 28, 12, '#221827'); onion(0, 64, 15, 34);
        for (const ox of [-78, 78]) { S.rect(ox - 6, 52, 12, 5, '#221827'); onion(ox, 57, 6.5, 15); }
    }); },
    burj(S: Kit, x: number, h: number) { S.at(x, 0, h / 455, () => {
        const T = [[0, 24], [55, 21], [100, 18], [145, 15.5], [185, 13], [222, 10.5], [255, 8.5], [285, 6.5], [310, 5], [332, 3.6], [352, 2.4], [372, 1.4], [392, 1.2]];
        const g = S.grad(0, 455, '#5a6a9a', '#161d3c');
        for (let i = 0; i < T.length - 1; i++) { const hw = T[i][1], l = -hw * (i % 3 === 0 ? 1 : 0.84), rg = hw * (i % 3 === 1 ? 1 : 0.84); S.rect(l, T[i][0], rg - l, T[i + 1][0] - T[i][0] + 0.6, g); }
        S.poly([-1.2, 392, 1.2, 392, 0.25, 455, -0.25, 455], '#dbe4ff');
        for (const lx of [-13, -6.5, 0, 6.5, 13]) { const top = lx === 0 ? 390 : Math.abs(lx) < 8 ? 280 : 180; S.rect(lx - 0.3, 6, 0.6, top, '#dbeafe', 0.32); }
        for (let i = 0; i < 70; i++) { const y = S.rr(6, 330), hw = tab(T, y) * 0.8; S.rect(S.rr(-hw, hw - 3), y, S.rr(2, 5), 1.1, '#fff6dc', 0.25 + S.r() * 0.4); }
        S.beacon(0, 457); [70, 125, 180, 235, 290, 340, 392].forEach(y => S.launch(0, y));
    }); },
    burjAlArab(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c;
        S.rect(-34, 0, 68, 3.5, '#0a0d18'); S.lights(-32, 4, 32, 4, 8, '#ffd58a', 0.5, 0.8);
        c.beginPath(); c.moveTo(-12, 3); c.lineTo(-12, 150); c.quadraticCurveTo(38, 118, 30, 3); c.closePath();
        c.fillStyle = S.grad(3, 150, '#3b6fe0', '#a855f7'); c.globalAlpha = 0.92; c.fill(); c.globalAlpha = 1;
        c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 0.5; c.beginPath();
        for (let y = 20; y < 140; y += 20) { c.moveTo(-12, y); c.lineTo(22 - y * 0.12, y + 14); }
        c.stroke();
        S.rect(-14.5, 3, 2.8, 166, '#cbd5e1', 0.85); S.rect(-24, 122, 12, 1.6, '#cbd5e1', 0.8);
        S.beacon(-13, 171);
    }); },
    dubaiFrame(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 100, '#ffd77a', '#a8761f');
        S.rect(-30, 0, 8, 100, g); S.rect(22, 0, 8, 100, g); S.rect(-30, 91, 60, 9, g); S.rect(-30, 0, 60, 4, g);
        S.lights(-26, 4, -26, 92, 14, '#fff3c4', 0.4, 0.8); S.lights(26, 4, 26, 92, 14, '#fff3c4', 0.4, 0.8);
    }); },
    pyramid(S: Kit, x: number, h: number, b: number) { S.at(x, 0, 1, () => {
        S.poly([-b / 2, 0, 0, h, b * 0.14, 0], S.grad(0, h, '#c9924a', '#6e4a22'));
        S.poly([b * 0.14, 0, 0, h, b / 2, 0], '#33210f');
    }); },
    cairoTower(S: Kit, x: number, h: number) { S.at(x, 0, h / 215, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-8, 0); c.lineTo(-6.5, 150); c.quadraticCurveTo(-7, 172, -12, 186); c.lineTo(12, 186); c.quadraticCurveTo(7, 172, 6.5, 150); c.lineTo(8, 0); c.closePath();
        c.fillStyle = S.grad(0, 186, '#ffcf8a', '#a86a2a'); c.fill();
        c.save(); c.clip(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.5; c.beginPath();
        for (let y = -10; y < 190; y += 9) { c.moveTo(-14, y); c.lineTo(14, y + 22); c.moveTo(14, y); c.lineTo(-14, y + 22); }
        c.stroke(); c.restore();
        S.rect(-9, 186, 18, 5, '#1f1610'); S.lights(-8, 188.5, 8, 188.5, 6, '#fff1d0', 0.6); S.rect(-2, 191, 4, 10, '#8a6a3a'); S.poly([-0.8, 201, 0.8, 201, 0.2, 215, -0.2, 215], '#e6d6b8');
        S.beacon(0, 217); S.launch(0, 192);
    }); },
    mosque(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(30, 56, '#e9dcc0', '#8a7a66');
        S.rect(-50, 0, 100, 30, '#1c141f'); S.wins(-46, 4, 92, 20, { lit: 0.6, cw: 3, ch: 9, gx: 7, gy: 12, mode: 'grid' });
        S.dome(0, 30, 24, 26, g); S.line(0, 56, 0, 64, 0.6, '#e9dcc0');
        for (const dx of [-32, 32]) S.dome(dx, 30, 11, 12, g);
        for (const mx of [-60, 60]) { S.rect(mx - 1.8, 0, 3.6, 96, '#b9a88a'); S.rect(mx - 3.2, 60, 6.4, 2, '#d9c9a8'); S.rect(mx - 3.2, 80, 6.4, 2, '#d9c9a8'); S.poly([mx - 1.8, 96, mx, 114, mx + 1.8, 96], '#b9a88a'); S.dot(mx, 86, 0.9, '#4ade80', 0.9); }
    }); },
    spremberger(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 115, '#d08a52', '#5a2e1a');
        S.rect(-12, 0, 24, 84, g); S.rect(-15, 84, 30, 9, g);
        for (let i = 0; i < 6; i++) S.rect(-15 + i * 5.4, 93, 3, 4, g);
        S.rect(-8, 93, 16, 18, g);
        for (let i = 0; i < 4; i++) S.rect(-8 + i * 4.45, 111, 2.7, 3.5, g);
        S.rect(-1, 28, 2, 7, '#1a0c06'); S.rect(-1, 56, 2, 7, '#1a0c06'); S.rect(-1.2, 98, 2.4, 6, '#ffcf8a', 0.8);
        S.rect(-12, 83, 24, 1, 'rgba(0,0,0,0.3)');
        S.line(0, 114, 0, 134, 0.6, '#c9d1e6'); S.poly([0, 134, 0, 127, 10, 129, 10, 132.5], '#d23b3b'); S.poly([0, 130.5, 10, 131, 10, 132.5, 0, 134], '#f4f4f4');
        S.launch(0, 115);
    }); },
    oberkirche(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 120, '#b8703f', '#3e2012');
        S.rect(-10, 0, 95, 44, g); S.poly([-10, 44, -4, 82, 80, 82, 85, 44], '#1c1014');
        for (let i = 0; i < 6; i++) { S.rect(2 + i * 13, 9, 4, 22, '#ffcf8a', 0.6); S.poly([2 + i * 13, 31, 4 + i * 13, 36, 6 + i * 13, 31], '#ffcf8a', 0.6); S.rect(-4.5 + i * 13 + 13, 0, 2, 40, 'rgba(0,0,0,0.3)'); }
        S.rect(-40, 0, 30, 96, g); S.rect(-27.5, 62, 5, 12, '#1a0c06'); S.circle(-25, 82, 3.6, '#ffe9b8', 0.95);
        S.rect(-36, 96, 22, 16, g); S.rect(-27, 100, 4, 8, '#1a0c06');
        S.dome(-25, 112, 11.5, 12, S.grad(112, 124, '#3d7265', '#1f3a34')); S.rect(-28, 123, 6, 8, '#1f3a34'); S.dome(-25, 131, 3.8, 4.5, '#2c5248');
        S.line(-25, 135, -25, 148, 0.6, '#c9d1e6'); S.dot(-25, 149, 0.7, '#ffd58a', 0.9);
    }); },
    staatstheater(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 72, '#f6e7c6', '#8a7450');
        S.rect(-62, 0, 124, 34, g); S.rect(-64, 33, 128, 2.5, g);
        S.rect(-30, 0, 60, 52, g); S.dome(0, 52, 30, 14, g);
        for (const tx of [-40, 30]) { S.rect(tx, 34, 10, 30, g); S.poly([tx - 1, 64, tx + 5, 74, tx + 11, 64], '#5a4a34'); }
        for (let i = 0; i < 6; i++) S.rect(-23 + i * 8.9, 4, 1.7, 38, 'rgba(0,0,0,0.3)');
        S.rect(-14, 0, 28, 13, '#ffb347', 0.65); S.dot(0, 6, 5, '#ffcf8a', 0.3);
        for (const wx of [-60, 34]) for (let i = 0; i < 4; i++) S.rect(wx + i * 7, 10, 3.2, 14, '#ffd58a', 0.6);
        S.line(0, 66, 0, 76, 0.6, '#f6e7c6');
    }); },
    coolingTower(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(-9, 36, -15, 62); c.lineTo(15, 62); c.quadraticCurveTo(9, 36, 22, 0); c.closePath(); c.fillStyle = S.COL[0]; c.fill();
        for (let i = 0; i < 7; i++) S.fog(6 + i * 13, 74 + i * 15, 24 + i * 7, 15 + i * 4, 0.13 - i * 0.012);
        S.beacon(-15, 63); S.beacon(15, 63);
    }); },
    fernsehturm(S: Kit, x: number, h: number) { S.at(x, 0, h / 400, () => {
        const c = S.c;
        S.poly([-8, 0, 8, 0, 3, 224, -3, 224], S.grad(0, 224, '#9aa2be', '#2a3050'));
        const g = c.createRadialGradient(-5, 247, 2, 0, 240, 18); g.addColorStop(0, '#eef2ff'); g.addColorStop(1, '#39406a');
        S.circle(0, 240, 18, g); S.rect(-17.6, 236, 35.2, 3, '#0b0e1c'); S.lights(-16, 237.5, 16, 237.5, 12, '#ffe6b0', 0.55, 0.9);
        S.poly([-3, 256, 3, 256, 2, 300, -2, 300], '#39406a');
        for (let i = 0; i < 8; i++) S.rect(-1.1, 300 + i * 12.5, 2.2, 12.5, i % 2 ? '#c9d1e6' : '#c0392b', 0.85);
        S.beacon(0, 402); S.beacon(0, 350); S.beacon(0, 301); S.launch(0, 258); S.launch(0, 300);
    }); },
    brandenburger(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 66, '#ffe2a6', '#9a6f38');
        for (let i = 0; i < 6; i++) S.rect(-46 + i * 17.2, 0, 6, 38, g);
        S.rect(-50, 38, 100, 10, g); S.rect(-50, 41, 100, 0.8, 'rgba(0,0,0,0.25)'); S.rect(-34, 48, 68, 9, g);
        for (const px of [-78, 54]) { S.rect(px, 0, 24, 26, g); S.poly([px - 1, 26, px + 12, 33, px + 25, 26], g); for (let i = 0; i < 4; i++) S.rect(px + 3 + i * 5.4, 2, 1.4, 20, 'rgba(0,0,0,0.3)'); }
        const q = '#4a6b58';
        S.poly([-10, 57, -10, 62, -7.5, 65.5, -5.5, 62, -3, 66, -1, 62, 1, 66, 3, 62, 5.5, 65.5, 7.5, 62, 10, 62, 10, 57], q);
        S.rect(-1.1, 62, 2.2, 9, q); S.circle(0, 72, 1.2, q); S.line(2, 62, 2, 78, 0.6, q); S.dot(2, 78.5, 0.7, '#ffd58a', 0.8);
    }); },
    reichstag(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c, g = S.grad(0, 64, '#eadfc6', '#77694f');
        S.rect(-72, 0, 144, 40, g); S.wins(-52, 6, 104, 28, { lit: 0.55, cw: 2.6, ch: 6, gx: 5, gy: 6, mode: 'grid' });
        for (const tx of [-78, 60]) { S.rect(tx, 0, 18, 54, g); S.rect(tx - 1, 54, 20, 2, g); }
        for (let i = 0; i < 6; i++) S.rect(-19 + i * 7.6, 0, 2.4, 40, g);
        S.poly([-24, 40, 0, 52, 24, 40], g);
        c.beginPath(); c.ellipse(0, 44, 24, 27, 0, 0, PI); c.closePath(); c.fillStyle = 'rgba(165,215,255,0.36)'; c.fill();
        c.strokeStyle = 'rgba(220,240,255,0.55)'; c.lineWidth = 0.5; c.beginPath();
        for (let i = -3; i <= 3; i++) { c.moveTo(i * 7, 44); c.quadraticCurveTo(i * 5, 62, 0, 71); }
        for (const y of [52, 60]) { const w = 24 * Math.sqrt(1 - Math.pow((y - 44) / 27, 2)); c.moveTo(-w, y); c.lineTo(w, y); }
        c.stroke(); S.dot(0, 50, 5, '#e0f2fe', 0.35); S.rect(-3, 70, 6, 4, '#cfe3ff', 0.8);
    }); },
    berlinerDom(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 60, '#e6dcc6', '#6f6450'), cu = S.grad(56, 88, '#6fb09c', '#2f5a50');
        S.rect(-48, 0, 96, 44, g); S.wins(-40, 6, 80, 30, { lit: 0.5, cw: 3, ch: 10, gx: 8, gy: 8, mode: 'grid' });
        S.rect(-22, 44, 44, 12, g); S.dome(0, 56, 22, 31, cu); S.rect(-3, 85, 6, 8, '#2f5a50'); S.line(0, 93, 0, 103, 0.6, '#ffd58a'); S.line(-2, 99, 2, 99, 0.6, '#ffd58a');
        for (const dx of [-40, 40]) { S.rect(dx - 8, 44, 16, 16, g); S.dome(dx, 60, 8, 12, cu); }
    }); },
    siegessaeule(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 85, '#e7c9a0', '#7a5236'), gold = '#ffd24a';
        S.rect(-12, 0, 24, 10, g); S.rect(-8, 10, 16, 10, g); S.rect(-3, 20, 6, 62, g); S.rect(-5, 82, 10, 3, g);
        S.poly([-1.5, 85, 1.5, 85, 1, 97, -1, 97], gold); S.poly([-1, 93, -8, 101, -1, 96.5], gold); S.poly([1, 93, 8, 101, 1, 96.5], gold);
        S.circle(0, 98.5, 1.1, gold); S.dot(0, 94, 5, gold, 0.25);
    }); },
    arcTriomphe(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c, g = S.grad(0, 64, '#ffe0a8', '#a57a40');
        S.rect(-30, 0, 60, 62, g);
        c.beginPath(); c.moveTo(-12, 0); c.lineTo(-12, 30); c.arc(0, 30, 12, PI, 0, true); c.lineTo(12, 0); c.closePath(); c.fillStyle = '#170e08'; c.fill();
        S.dot(0, 10, 4, '#ffb347', 0.5); S.rect(-32, 49, 64, 3, g); S.rect(-30, 46, 60, 0.9, 'rgba(0,0,0,0.25)'); S.rect(-32, 61, 64, 2.4, g);
    }); },
    invalides(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 52, '#eadcc0', '#7a6c52'), gold = S.grad(52, 80, '#ffd766', '#b07a18');
        S.rect(-40, 0, 80, 30, g); S.wins(-36, 5, 72, 20, { lit: 0.5, cw: 2.6, ch: 6, gx: 5, gy: 5, mode: 'grid' });
        S.rect(-15, 30, 30, 22, g); for (let i = 0; i < 6; i++) S.rect(-13 + i * 5, 32, 1.2, 18, 'rgba(0,0,0,0.3)');
        S.dome(0, 52, 15, 27, gold); S.rect(-2.5, 78, 5, 10, '#d9a531'); S.line(0, 88, 0, 106, 0.7, '#ffd766'); S.dot(0, 66, 9, '#ffd766', 0.22);
    }); },
    notreDame(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 80, '#ecdcba', '#6f5f48'), roof = '#1b1a22';
        S.rect(-14, 0, 92, 40, g); S.poly([-14, 40, -14, 54, 76, 54, 80, 40], roof);
        S.poly([28, 54, 31, 54, 29.5, 106], roof); S.dome(78, 0, 12, 40, g);
        for (let i = 0; i < 7; i++) { S.rect(-6 + i * 12, 8, 3, 20, '#9fc2ff', 0.5); S.line(i * 12, 0, -4 + i * 12, 34, 0.9, '#57493a'); }
        for (const tx of [-54, -34]) { S.rect(tx, 0, 18, 72, g); S.rect(tx + 4, 44, 3, 20, '#1a1208'); S.rect(tx + 11, 44, 3, 20, '#1a1208'); S.rect(tx - 0.5, 72, 19, 2, g); }
        S.circle(-36, 30, 5.5, '#9fc2ff', 0.7);
    }); },
    sacreCoeur(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const g = S.grad(0, 80, '#f7f2e8', '#8f8aa0');
        S.rect(-34, 0, 68, 26, g); S.rect(-9, 26, 18, 14, g); S.dome(0, 40, 9.5, 27, g); S.rect(-1.5, 65, 3, 7, g); S.line(0, 72, 0, 78, 0.5, g);
        for (const dx of [-21, 21]) S.dome(dx, 26, 7.5, 16, g);
        S.rect(32, 0, 10, 58, g); S.dome(37, 58, 5, 11, g);
        for (let i = 0; i < 3; i++) S.rect(-8 + i * 6.5, 0, 3, 14, '#2a2030');
    }); },
    westminster(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 150, '#ffdca6', '#7a5a30'), roof = '#2a2a33';
        S.rect(-120, 0, 170, 38, g); S.wins(-117, 4, 164, 30, { cw: 2.2, ch: 8, gx: 3.4, gy: 5, lit: 0.36, mode: 'grid' });
        for (let i = 0; i < 18; i++) S.rect(-118 + i * 9.7, 38, 1.6, 7, g);
        S.rect(-142, 0, 26, 92, g); for (const tx of [-143, -119]) { S.rect(tx, 92, 4, 14, g); S.poly([tx, 106, tx + 2, 113, tx + 4, 106], g); }
        S.rect(-132, 60, 6, 22, '#1a1208'); S.line(-129, 92, -129, 122, 0.5, '#c9d1e6');
        S.poly([-42, 38, -34, 38, -38, 86], g);
        S.rect(62, 0, 16, 118, g); for (let y = 12; y < 112; y += 12) S.rect(62, y, 16, 0.8, 'rgba(0,0,0,0.25)');
        S.rect(59, 118, 22, 20, g); S.dot(70, 128, 7, '#fff6dc', 0.35); S.circle(70, 128, 7, '#fff6dc');
        S.line(70, 128, 70, 133.5, 0.7, '#1a1208'); S.line(70, 128, 73.5, 126, 0.7, '#1a1208');
        S.poly([59, 138, 81, 138, 76, 152, 64, 152], roof); S.rect(64, 152, 12, 8, '#ffcf8a', 0.85); S.poly([64, 160, 76, 160, 70, 198], roof);
        S.dot(70, 199, 0.9, '#ffe9a0', 0.9);
    }); },
    gherkin(S: Kit, x: number, h: number) { S.at(x, 0, h / 185, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-17, 0); c.bezierCurveTo(-27, 70, -22, 150, 0, 185); c.bezierCurveTo(22, 150, 27, 70, 17, 0); c.closePath();
        c.fillStyle = S.grad(0, 185, '#0d1430', '#34477a'); c.fill();
        c.save(); c.clip(); c.strokeStyle = 'rgba(160,200,255,0.3)'; c.lineWidth = 0.5; c.beginPath();
        for (let y = -40; y < 190; y += 13) { c.moveTo(-30, y); c.lineTo(30, y + 60); c.moveTo(30, y); c.lineTo(-30, y + 60); }
        c.stroke();
        for (let i = 0; i < 60; i++) S.rect(S.rr(-20, 18), S.rr(6, 160), 3, 2, '#ffe6b0', 0.2 + S.r() * 0.4);
        c.restore(); S.beacon(0, 187);
    }); },
    shard(S: Kit, x: number, h: number) { S.at(x, 0, h / 400, () => {
        S.poly([-34, 0, 34, 0, 5, 372, 3, 400, 1, 380, -2, 396, -4, 370], S.grad(0, 400, '#101836', '#7a92c8'));
        S.poly([-34, 0, 0, 0, -1, 380, -4, 370], '#000', 0.16);
        for (let y = 12; y < 360; y += 9) { const hw = 34 * (1 - y / 384); if (S.r() < 0.6) S.rect(-hw + 2, y, 2 * hw - 4, 1.5, '#ffe6b0', 0.1 + S.r() * 0.25); }
        S.dot(1, 384, 3.2, '#eaf2ff', 0.7); S.beacon(1, 402); S.launch(0, 372);
    }); },
    towerBridge(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c, g = S.grad(0, 100, '#e9dcc0', '#6f6450');
        c.strokeStyle = '#7dd3fc'; c.lineWidth = 1.2;
        for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * 42, 78); c.quadraticCurveTo(sg * 90, 30, sg * 150, 23); c.stroke(); }
        S.rect(-150, 19, 300, 3.6, '#0c1326'); S.lights(-148, 23, 148, 23, 30, '#bae6fd', 0.5, 0.85);
        S.rect(-32, 60, 64, 5, '#3aa0d8', 0.85);
        for (const tx of [-42, 42]) { S.rect(tx - 10, 0, 20, 84, g); S.wins(tx - 7, 26, 14, 50, { lit: 0.6, cw: 2.4, ch: 5, gx: 3, gy: 6, mode: 'grid' }); S.poly([tx - 10, 84, tx, 104, tx + 10, 84], '#2a2a33'); for (const dx of [-10, 7]) S.poly([tx + dx, 84, tx + dx + 1.5, 94, tx + dx + 3, 84], g); }
    }); },
    hallgrim(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const g = S.grad(0, 200, '#f4f7ff', '#8090b8');
        S.rect(4, 0, 100, 32, '#59628a'); S.poly([4, 32, 4, 46, 98, 46, 104, 32], '#1d2238');
        for (let i = 0; i < 6; i++) S.rect(22 + i * 13, 8, 2.6, 18, '#ffe6b0', 0.5);
        for (let i = 12; i >= 1; i--) { const h = 26 + 124 * Math.pow(1 - i / 12.5, 2.1); for (const sg of [-1, 1]) { const cx = sg > 0 ? 7 + (i - 1) * 5.4 : -7 - i * 5.4; S.rect(cx, 0, 5.4, h, g); S.rect(cx + (sg > 0 ? 4.9 : 0), 0, 0.5, h, 'rgba(0,0,0,0.25)'); } }
        S.rect(-7, 0, 14, 162, g); S.rect(-5, 162, 10, 12, g); S.rect(-3, 174, 6, 10, g); S.poly([-3, 184, 3, 184, 0, 202], g);
        S.line(0, 202, 0, 210, 0.6, '#f4f7ff'); S.line(-2, 207, 2, 207, 0.6, '#f4f7ff');
        S.circle(0, 150, 2.6, '#ffe9b8'); S.rect(-2, 0, 4, 12, '#1d2238'); S.rect(-1.2, 110, 2.4, 22, '#1d2238', 0.6);
        S.launch(0, 186);
    }); },
    harpa(S: Kit, x: number) { S.at(x, 0, 1, () => {
        S.poly([-55, 0, -48, 40, 30, 46, 58, 30, 52, 0], '#0b1326');
        const cols = ['#38bdf8', '#818cf8', '#34d399', '#e879f9', '#ffffff'];
        for (let i = 0; i < 110; i++) S.rect(S.rr(-46, 46), S.rr(3, 34), 5, 3.2, S.pick(cols), 0.2 + S.r() * 0.6);
    }); },
    christ(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const w = '#f4f7ff';
        S.dot(0, 16, 8, '#dbeafe', 0.4);
        S.poly([-3, 0, 3, 0, 2.2, 6, -2.2, 6], '#8f97b5'); S.poly([-2.2, 6, 2.2, 6, 1.6, 24, -1.6, 24], w);
        S.poly([-13, 21.4, -13, 23.2, 13, 23.2, 13, 21.4, 1.6, 19.6, -1.6, 19.6], w); S.circle(0, 26.6, 1.9, w);
    }); },
    obelisco(S: Kit, x: number, h: number) { S.at(x, 0, h / 225, () => {
        S.poly([-10, 0, 10, 0, 6.5, 205, 0, 225, -6.5, 205], S.grad(0, 225, '#f8fafc', '#7c86a6'));
        S.poly([0, 0, 10, 0, 6.5, 205, 0, 225], '#000', 0.2); S.rect(-1, 196, 2, 2.4, '#11131f');
        S.dot(0, 12, 14, '#eef2ff', 0.14);
    }); },
    congreso(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 150, '#f2e8d2', '#7d7158'), cu = S.grad(74, 116, '#86c5ae', '#3d6b5e');
        S.rect(-72, 0, 144, 40, g); S.wins(-66, 6, 132, 28, { lit: 0.5, cw: 2.6, ch: 7, gx: 5, gy: 6, mode: 'grid' });
        for (let i = 0; i < 6; i++) S.rect(-19 + i * 7.6, 0, 2.4, 40, g);
        S.poly([-24, 40, 0, 52, 24, 40], g); S.rect(-13, 40, 26, 34, g); for (let i = 0; i < 5; i++) S.rect(-11 + i * 5, 46, 1.4, 24, 'rgba(0,0,0,0.3)');
        S.dome(0, 74, 13, 42, cu); S.rect(-2, 113, 4, 12, '#3d6b5e'); S.line(0, 125, 0, 142, 0.6, '#ffd58a');
    }); },
    puenteMujer(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        for (const px of [-100, -50, 50, 100]) S.rect(px - 1.5, -6, 3, 10, '#0a0d18');
        S.rect(-115, 4, 230, 2.4, '#dfe7f5', 0.85);
        S.poly([-10, 4, -4, 4, 62, 112, 60, 113], '#eef2ff');
        for (let i = 0; i < 12; i++) { const t = (i + 3) / 15; S.line(-7 + 68 * t, 4 + 108 * t, -12 - i * 8, 6, 0.4, '#ffffff', 0.5); }
        S.lights(-113, 7, 113, 7, 24, '#e0f2fe', 0.45, 0.85); S.beacon(61, 114);
    }); },
    empire(S: Kit, x: number, h: number) { S.at(x, 0, h / 410, () => {
        const b = '#0b0f20', p = S.pal;
        S.rect(-34, 0, 68, 50, b); S.rect(-26, 50, 52, 40, b); S.rect(-19, 90, 38, 180, b); S.rect(-14, 270, 28, 26, b); S.rect(-10, 296, 20, 18, b); S.rect(-6.5, 314, 13, 14, b); S.rect(-3.5, 328, 7, 26, b);
        S.poly([-3.5, 354, 3.5, 354, 0.5, 410, -0.5, 410], '#c9d1e6');
        S.rect(4, 90, 15, 180, '#000', 0.3);
        S.wins(-32, 3, 64, 44, { cw: 2, ch: 4, gx: 2.2, gy: 3.2, lit: 0.45, mode: 'grid' }); S.wins(-24, 52, 48, 36, { cw: 2, ch: 4, gx: 2.2, gy: 3.2, lit: 0.42, mode: 'grid' }); S.wins(-17.5, 92, 35, 174, { cw: 2, ch: 4, gx: 2.2, gy: 3.2, lit: 0.4, mode: 'grid' });
        S.dot(0, 310, 16, p[0], 0.25);
        S.rect(-14, 270, 28, 26, p[0], 0.6); S.rect(-10, 296, 20, 18, '#ffffff', 0.62); S.rect(-6.5, 314, 13, 14, p[2], 0.65); S.rect(-3.5, 328, 7, 26, '#ffffff', 0.8);
        S.beacon(0, 412); S.launch(0, 298); S.launch(0, 356);
    }); },
    oneWTC(S: Kit, x: number, h: number) { S.at(x, 0, h / 440, () => {
        S.poly([-24, 0, 24, 0, 15, 372, -15, 372], S.grad(0, 372, '#0c1330', '#50659a'));
        S.poly([-24, 0, 24, 0, 0, 372], '#9bb5ff', 0.12);
        for (let y = 10; y < 365; y += 8) { const hw = 24 - y / 372 * 9; if (S.r() < 0.6) S.rect(-hw + 2, y, 2 * hw - 4, 1.6, '#ffe6b0', 0.1 + S.r() * 0.26); }
        S.rect(-15, 372, 30, 4, '#1b2444'); S.poly([-1.6, 376, 1.6, 376, 0.3, 440, -0.3, 440], '#cfd8ff'); S.dot(0, 378, 3, '#eaf2ff', 0.6);
        S.beacon(0, 442); S.launch(0, 376);
    }); },
    chrysler(S: Kit, x: number, h: number) { S.at(x, 0, h / 335, () => {
        const b = '#0b0f20';
        S.rect(-19, 0, 38, 205, b); S.rect(-15, 205, 30, 30, b); S.rect(6, 0, 13, 205, '#000', 0.3);
        S.wins(-17.5, 3, 35, 228, { cw: 2, ch: 4, gx: 2.2, gy: 3.2, lit: 0.4, mode: 'grid' });
        for (let i = 0; i < 6; i++) { const y = 235 + i * 11, rad = 14 - i * 2.1; S.dome(0, y, rad, rad * 1.3, S.grad(y, y + rad * 1.3, '#aeb8d6', '#eef2ff')); S.lights(-rad * 0.6, y + 2.4, rad * 0.6, y + 2.4, 2, '#fff8dc', 0.5, 0.9); }
        S.poly([-1.2, 298, 1.2, 298, 0.2, 335, -0.2, 335], '#e6ecff'); S.beacon(0, 337);
    }); },
    liberty(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const gr = '#5fae96';
        S.hill([[-40, 0], [-20, 5], [20, 5], [40, 0]], '#05080c'); S.rect(-16, 4, 32, 6, '#2a2a33'); S.poly([-9, 10, 9, 10, 6, 30, -6, 30], '#3a3a44');
        S.poly([-4, 30, 4, 30, 3, 56, -3, 56], gr); S.circle(0, 59, 2.4, gr);
        for (let i = -2; i <= 2; i++) S.line(0, 60.5, i * 1.6, 64.5, 0.4, gr);
        S.line(-2, 54, -7, 70, 1.8, gr); S.dot(-7, 72.5, 1.5, '#ffd24a', 1); S.rect(2.5, 44, 3, 6, gr);
        S.dot(0, 34, 6, '#bbf7d0', 0.12);
    }); },
    cn(S: Kit, x: number, h: number) { S.at(x, 0, h / 440, () => {
        S.poly([-10, 0, 10, 0, 3.4, 286, -3.4, 286], S.grad(0, 286, '#c3cae0', '#4a5276'));
        S.rect(-0.6, 8, 1.2, 274, S.pal[0], 0.8);
        S.poly([-3.4, 282, -15, 291, -15, 301, -9, 308, -6.5, 314, 6.5, 314, 9, 308, 15, 301, 15, 291, 3.4, 282], '#141a30');
        S.rect(-15, 293, 30, 3, '#ff3b3b', 0.9); S.lights(-14, 299.5, 14, 299.5, 9, '#ffe6b0', 0.55, 0.8);
        S.rect(-2.6, 314, 5.2, 44, '#8f97b5'); S.rect(-4.5, 354, 9, 6, '#141a30'); S.poly([-1.5, 360, 1.5, 360, 0.25, 440, -0.25, 440], '#c9d1e6');
        S.beacon(0, 442); S.beacon(0, 361); S.launch(0, 315); S.launch(0, 360); S.launch(0, 200);
    }); },
    rogers(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c;
        S.dome(0, 8, 70, 40, S.grad(8, 48, '#5b678f', '#e9eeff'));
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.6; c.beginPath();
        for (const rx of [22, 44]) c.ellipse(0, 8, rx, 40, 0, 0, PI);
        c.stroke();
        S.rect(-72, 0, 144, 9, '#141a30'); S.lights(-68, 5, 68, 5, 22, '#ffe6b0', 0.5, 0.8);
    }); },
    angel(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 117, '#f2e4c4', '#7a6a4c'), gold = '#ffd24a';
        S.rect(-18, 0, 36, 4, g); S.rect(-13, 4, 26, 5, g); S.rect(-7, 9, 14, 16, g); S.rect(-3, 25, 6, 88, g); S.rect(-5, 113, 10, 4, g);
        S.dot(0, 128, 7, gold, 0.3);
        S.poly([-2, 117, 2, 117, 1.2, 133, -1.2, 133], gold); S.circle(0, 134.6, 1.4, gold);
        S.poly([-1, 129, -11, 139, -3, 124], gold); S.poly([1, 129, 11, 139, 3, 124], gold); S.line(1, 131, 6, 139, 0.7, gold);
    }); },
    latino(S: Kit, x: number, h: number) { S.at(x, 0, h / 255, () => {
        const b = '#0b0f20';
        S.rect(-22, 0, 44, 70, b); S.rect(-17, 70, 34, 90, b); S.rect(-11, 160, 22, 40, b); S.rect(-6, 200, 12, 18, b);
        S.wins(-20, 3, 40, 64, { lit: 0.5 }); S.wins(-15.5, 72, 31, 86, { lit: 0.45 }); S.wins(-9.5, 162, 19, 36, { lit: 0.4, cw: 2.4, ch: 4, gx: 2.4, gy: 3 });
        S.poly([-1.2, 218, 1.2, 218, 0.2, 255, -0.2, 255], '#c9d1e6'); S.beacon(0, 257); S.launch(0, 219);
    }); },
    bellasArtes(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 30, '#f7f2e8', '#8f8a80'), o = S.grad(26, 50, '#c2410c', '#ffb347');
        S.rect(-50, 0, 100, 26, g); for (let i = 0; i < 9; i++) S.rect(-44 + i * 10.6, 3, 2, 18, 'rgba(0,0,0,0.28)');
        S.dome(0, 26, 20, 23, o); for (const dx of [-30, 30]) S.dome(dx, 26, 10, 11, o); S.line(0, 49, 0, 56, 0.6, '#ffd58a');
    }); },
    catedral(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 90, '#eadab8', '#6e5f45');
        S.rect(-70, 0, 140, 40, g); S.wins(-40, 8, 80, 24, { lit: 0.4, cw: 3, ch: 9, gx: 9, gy: 9, mode: 'grid' });
        for (const tx of [-57, 57]) { S.rect(tx - 13, 0, 26, 70, g); S.rect(tx - 3, 46, 6, 16, '#1a1208'); S.dome(tx, 70, 12, 18, g); S.line(tx, 88, tx, 96, 0.6, g); S.line(tx - 2, 93, tx + 2, 93, 0.6, g); }
        S.dome(0, 40, 16, 21, g); S.rect(-2.5, 60, 5, 7, g); S.dome(0, 0, 7, 20, '#1a1208'); S.dot(0, 7, 3, '#ffb347', 0.6);
    }); },
    popo(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-240, -8); c.lineTo(-240, 0); c.quadraticCurveTo(-62, 62, -16, 198); c.lineTo(14, 200); c.quadraticCurveTo(72, 62, 250, 0); c.lineTo(250, -8); c.closePath();
        c.fillStyle = S.COL[0]; c.fill();
        c.save(); c.clip(); c.fillStyle = S.grad(130, 200, 'rgba(225,235,255,0)', 'rgba(225,235,255,0.6)'); c.fillRect(-90, 130, 180, 80); c.restore();
        for (let i = 0; i < 8; i++) S.fog(4 + i * 16, 208 + i * 11, 20 + i * 9, 12 + i * 4, 0.14 - i * 0.013);
    }); },
    luxor(S: Kit, x: number) { S.at(x, 0, 1, () => {
        S.poly([-95, 0, 0, 112, 18, 0], '#0a0c18'); S.poly([18, 0, 0, 112, 95, 0], '#05060d');
        S.lights(-95, 0, 0, 112, 24, '#fff6d0', 0.5, 0.85); S.lights(95, 0, 0, 112, 24, '#fff6d0', 0.5, 0.85); S.lights(18, 0, 0, 112, 18, '#fff6d0', 0.5, 0.85);
        S.dot(0, 113, 3, '#ffffff', 0.9);
        S.beam(0, 112, { len: 1500, col: '#eaf2ff', w: 0.011, ang: PI / 2, a: 0.5 });
    }); },
    casino(S: Kit, x: number, w: number, h: number, neon: string) {
        S.rect(x, 0, w, h, '#0c0a1a'); S.rect(x + w * 0.62, 0, w * 0.38, h, '#000', 0.3);
        S.wins(x + 2, 3, w - 4, h - 16, { lit: 0.62, mode: 'grid' });
        S.dot(x + w / 2, h - 5, w * 0.22, neon, 0.22); S.rect(x, h - 9, w, 5, neon, 0.9);
        S.rect(x, 0, 1, h, neon, 0.65); S.rect(x + w - 1, 0, 1, h, neon, 0.65);
    },
    sphere(S: Kit, x: number, rad: number) {
        const c = S.c, cy = rad * 0.84;
        S.dot(x, cy, rad * 0.5, '#f472b6', 0.3);
        const g = c.createRadialGradient(x - rad * 0.3, cy + rad * 0.3, rad * 0.05, x, cy, rad);
        g.addColorStop(0, '#ffe08a'); g.addColorStop(0.35, '#fb7185'); g.addColorStop(0.7, '#7c3aed'); g.addColorStop(1, '#1e1b4b');
        S.circle(x, cy, rad, g);
        c.save(); c.beginPath(); c.arc(x, cy, rad, 0, TAU); c.clip();
        c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 0.5; c.beginPath();
        for (let i = -rad; i <= rad; i += 3.2) { c.moveTo(x + i, cy - rad); c.lineTo(x + i, cy + rad); c.moveTo(x - rad, cy + i); c.lineTo(x + rad, cy + i); }
        c.stroke(); c.restore();
    },
    strat(S: Kit, x: number, h: number) { S.at(x, 0, h / 400, () => {
        const g = S.grad(0, 270, '#b8bfd8', '#3f4666');
        S.poly([-16, 0, -10, 0, -2.5, 270, -4.5, 270], g); S.poly([16, 0, 10, 0, 2.5, 270, 4.5, 270], g); S.poly([-3, 0, 3, 0, 2, 270, -2, 270], g);
        S.poly([-4.5, 266, -15, 280, -15, 300, -10, 312, 10, 312, 15, 300, 15, 280, 4.5, 266], '#141230');
        S.rect(-15, 284, 30, 2, '#f472b6', 0.95); S.rect(-15, 294, 30, 2, '#22d3ee', 0.95); S.lights(-13, 304, 13, 304, 8, '#fff1d0', 0.5, 0.8);
        S.poly([-2, 312, 2, 312, 0.3, 400, -0.3, 400], '#cbd5e1'); S.rect(-0.5, 312, 1, 86, '#ff3b6b', 0.85);
        S.beacon(0, 402); S.launch(0, 313); S.launch(0, 270);
    }); },
    ggTower(S: Kit, x: number, th: number) {
        const g = S.grad(0, th, '#f06a3a', '#7a2412');
        S.rect(x - 9, -10, 5, th + 10, g); S.rect(x + 4, -10, 5, th + 10, g);
        for (const y of [70, 104, 136, 164, th - 6]) S.rect(x - 9, y, 18, 4.2, g);
        S.line(x - 6.5, 4, x + 6.5, 50, 0.9, '#8a2c14'); S.line(x + 6.5, 4, x - 6.5, 50, 0.9, '#8a2c14');
        S.dot(x, 20, 12, '#ff9a5c', 0.12);
    },
    transamerica(S: Kit, x: number, h: number) { S.at(x, 0, h / 265, () => {
        S.poly([-26, 0, 26, 0, 1, 250, 0, 265, -1, 250], S.grad(0, 265, '#0e1430', '#62739f'));
        S.rect(-13.5, 150, 3, 60, '#27325a'); S.rect(10.5, 150, 3, 60, '#27325a');
        for (let y = 8; y < 216; y += 8) { const hw = 26 * (1 - y / 262); if (S.r() < 0.65) S.rect(-hw + 2, y, 2 * hw - 4, 1.7, '#ffe6b0', 0.12 + S.r() * 0.28); }
        S.poly([-4.4, 222, 4.4, 222, 0, 265], '#fff7d6', 0.9); S.dot(0, 240, 6, '#fff7d6', 0.3); S.beacon(0, 267);
    }); },
    salesforce(S: Kit, x: number, h: number) { S.at(x, 0, h / 305, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-21, 0); c.lineTo(-21, 230); c.quadraticCurveTo(-20, 290, -10, 305); c.lineTo(10, 305); c.quadraticCurveTo(20, 290, 21, 230); c.lineTo(21, 0); c.closePath();
        c.fillStyle = S.grad(0, 305, '#0c1330', '#3d4f82'); c.fill();
        S.wins(-19, 3, 38, 252, { lit: 0.5, cw: 2.2, ch: 3.4, gx: 2, gy: 3, mode: 'rows' });
        S.rect(-15, 262, 30, 36, S.pal[0], 0.55); S.dot(0, 280, 12, S.pal[0], 0.22); S.launch(0, 306);
    }); },
    coit(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        const g = S.grad(0, 40, '#f4f7ff', '#8f97b5');
        S.rect(-4, 0, 8, 34, g); S.rect(-4.8, 34, 9.6, 5, g); for (let i = 0; i < 4; i++) S.rect(-3.4 + i * 2, 35, 1, 3, '#1b2038');
        S.dot(0, 10, 6, '#eef2ff', 0.18);
    }); },
    alcatraz(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        S.hill([[-60, 0], [-40, 8], [0, 13], [40, 8], [62, 0]], '#04070c');
        S.rect(-30, 10, 52, 9, '#0a0e16'); S.wins(-28, 11, 48, 7, { lit: 0.35, cw: 2, ch: 2.4, gx: 2.6, gy: 2, mode: 'grid' });
        S.rect(28, 9, 3, 24, '#c9d1e6'); S.dot(29.5, 34, 1.4, '#fff7d6', 1);
        S.beam(29.5, 34, { len: 420, col: '#fff7d6', w: 0.03, rot: true, sp: 1.6, a: 0.4 });
    }); },
    boat(S: Kit, x: number, y: number, s: number, sail?: boolean) { S.at(x, y, s, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-26, 3); c.quadraticCurveTo(0, -5, 26, 3); c.lineTo(22, 5); c.lineTo(-22, 5); c.closePath(); c.fillStyle = '#02040a'; c.fill();
        S.line(0, 4, 0, sail ? 60 : 22, 0.8, '#02040a');
        if (sail) S.poly([1, 58, 4, 8, 34, 8], 'rgba(230,222,200,0.2)');
        else { S.rect(-18, -6, 30, 1.2, '#02040a'); S.line(-8, 3, -8, -5, 0.7, '#02040a'); S.line(8, 3, 8, -5, 0.7, '#02040a'); }
        S.dot(20, 7.5, 1.1, '#ffb347', 0.95);
    }); },
    minaret(S: Kit, x: number, h: number, col: string) {
        S.rect(x - 1.6, 0, 3.2, h * 0.86, col); S.rect(x - 3, h * 0.55, 6, 1.8, col); S.rect(x - 3, h * 0.74, 6, 1.8, col);
        S.poly([x - 1.6, h * 0.86, x, h, x + 1.6, h * 0.86], col);
    },
    orientalPearl(S: Kit, x: number, h: number) { S.at(x, 0, h / 330, () => {
        const ball = (y: number, rad: number) => {
            const g = S.c.createRadialGradient(-rad * 0.3, y + rad * 0.3, rad * 0.1, 0, y, rad);
            g.addColorStop(0, '#ffd6ec'); g.addColorStop(0.6, '#e04f9c'); g.addColorStop(1, '#5a1f4a');
            S.circle(0, y, rad, g);
        };
        S.poly([-27, 0, -22, 0, -2, 94, -5, 94], '#3a2a4a'); S.poly([27, 0, 22, 0, 2, 94, 5, 94], '#3a2a4a');
        S.rect(-3.5, 0, 7, 266, S.grad(0, 266, '#d8b4fe', '#5b3a7a'));
        S.dot(0, 94, 32, '#f472b6', 0.2);
        ball(94, 24); ball(234, 17); ball(274, 7);
        S.lights(-23, 94, 23, 94, 10, '#fff1f8', 0.5, 0.8); S.lights(-16, 234, 16, 234, 7, '#fff1f8', 0.5, 0.8);
        S.poly([-1.4, 281, 1.4, 281, 0.3, 330, -0.3, 330], '#e9d5ff');
        S.beacon(0, 332); S.launch(0, 118); S.launch(0, 252);
    }); },
    shanghaiTower(S: Kit, x: number, h: number) { S.at(x, 0, h / 440, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-24, 0); c.bezierCurveTo(-26, 150, -14, 330, -7, 428); c.lineTo(-2, 440); c.lineTo(5, 424); c.bezierCurveTo(13, 330, 25, 150, 24, 0); c.closePath();
        c.fillStyle = S.grad(0, 440, '#0c1430', '#5d78b5'); c.fill();
        c.save(); c.clip();
        for (let y = 10; y < 410; y += 9) if (S.r() < 0.55) S.rect(-24, y, 48, 1.6, '#ffe6b0', 0.08 + S.r() * 0.22);
        c.strokeStyle = 'rgba(190,220,255,0.3)'; c.lineWidth = 0.7; c.beginPath();
        for (let y = -60; y < 440; y += 46) { c.moveTo(-30, y); c.quadraticCurveTo(0, y + 30, 30, y + 90); }
        c.stroke(); c.restore();
        S.dot(-1, 430, 4, '#eaf2ff', 0.7); S.beacon(-2, 442); S.launch(0, 425);
    }); },
    swfc(S: Kit, x: number, h: number) { S.at(x, 0, h / 370, () => {
        const c = S.c;
        c.beginPath(); c.moveTo(-19, 0); c.lineTo(19, 0); c.lineTo(11, 370); c.lineTo(-11, 370); c.closePath();
        c.moveTo(-7.5, 322); c.lineTo(-6, 354); c.lineTo(6, 354); c.lineTo(7.5, 322); c.closePath();
        c.fillStyle = S.grad(0, 370, '#0d1430', '#4c66a0'); c.fill('evenodd');
        for (let y = 10; y < 314; y += 9) { const hw = 19 - (y / 370) * 8; if (S.r() < 0.6) S.rect(-hw + 2, y, 2 * hw - 4, 1.6, '#ffe6b0', 0.1 + S.r() * 0.25); }
        S.rect(-11, 366, 22, 2, '#cfe3ff', 0.8); S.beacon(-10, 372); S.beacon(10, 372);
    }); },
    jinMao(S: Kit, x: number, h: number) { S.at(x, 0, h / 310, () => {
        let y = 0, w = 19;
        for (let i = 0; i < 13; i++) {
            const th = 42 * Math.pow(0.86, i);
            S.rect(-w, y, 2 * w, th + 0.5, '#0c1226');
            if (th > 9) S.wins(-w + 1.5, y + 2, 2 * w - 3, th - 5, { lit: 0.45, cw: 2, ch: 3.4, gx: 2, gy: 2.6, mode: 'grid' });
            S.rect(-w - 1.2, y + th - 2, 2 * w + 2.4, 2, '#ffd58a', 0.6);
            y += th; w *= 0.93;
        }
        S.poly([-2.2, y, 2.2, y, 0.3, 310, -0.3, 310], '#ffe6b0'); S.beacon(0, 312);
    }); },
    onion(S: Kit, x: number, y: number, rad: number, f: Fill, stripe?: string) {
        const c = S.c, top = y + rad * 2.3;
        c.beginPath(); c.moveTo(x - rad * 0.7, y);
        c.bezierCurveTo(x - rad * 1.5, y + rad * 0.9, x - rad * 0.5, y + rad * 1.6, x, top);
        c.bezierCurveTo(x + rad * 0.5, y + rad * 1.6, x + rad * 1.5, y + rad * 0.9, x + rad * 0.7, y);
        c.closePath(); c.fillStyle = f; c.fill();
        if (stripe) {
            c.save(); c.clip(); c.strokeStyle = stripe; c.lineWidth = rad * 0.22; c.beginPath();
            for (let i = -3; i <= 3; i++) { c.moveTo(x + i * rad * 0.45 - rad * 0.5, y); c.lineTo(x + i * rad * 0.45 + rad * 0.5, top); }
            c.stroke(); c.restore();
        }
        S.line(x, top, x, top + rad * 0.9, 0.5, '#ffd24a');
    },
    stBasil(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const brick = S.grad(0, 110, '#d06a45', '#5a2418');
        const towers: [number, number, number, string, string][] = [
            [-36, 44, 7, '#2f7d4f', '#f4d35e'], [-20, 58, 8, '#2b5fb5', '#ffffff'], [20, 60, 8, '#c0392b', '#f4f4f4'],
            [36, 46, 7, '#e0902a', '#2f7d4f'], [-8, 38, 5.5, '#d7b84a', '#c0392b'], [8, 36, 5.5, '#3d8f6a', '#f4d35e'],
        ];
        S.rect(-46, 0, 92, 24, brick);
        for (let i = 0; i < 9; i++) S.rect(-41 + i * 10, 6, 3, 9, '#ffcf8a', 0.55);
        S.rect(-7, 0, 14, 64, brick); S.poly([-9, 64, 0, 118, 9, 64], brick); S.rect(-9, 62, 18, 2.4, '#f4f4f4', 0.8);
        LM.onion(S, 0, 117, 3.6, '#ffd24a');
        for (const [tx, th, rad, col, stripe] of towers) {
            S.rect(tx - rad * 0.8, 0, rad * 1.6, th, brick); S.rect(tx - rad, th - 3, rad * 2, 3, '#f4f4f4', 0.75);
            LM.onion(S, tx, th, rad, col, stripe);
        }
    }); },
    spasskaya(S: Kit, x: number, h: number) { S.at(x, 0, h / 150, () => {
        const g = S.grad(0, 150, '#cf5a40', '#5a1f18');
        S.rect(-13, 0, 26, 62, g); S.rect(-14.5, 62, 29, 4, '#e9e2d0'); S.rect(-10, 66, 20, 26, g);
        S.circle(0, 79, 6.4, '#ffd24a'); S.circle(0, 79, 5.4, '#141018'); S.line(0, 79, 0, 83.5, 0.7, '#ffd24a'); S.line(0, 79, 3, 77.5, 0.7, '#ffd24a');
        S.rect(-11.5, 92, 23, 2.6, '#e9e2d0'); S.rect(-7, 94, 14, 13, g); S.poly([-7, 107, 7, 107, 0, 143], '#1f5a45');
        S.rect(-3, 0, 6, 16, '#1a0c08'); S.dot(0, 146, 1.7, '#ff3b3b', 1); S.launch(0, 108);
    }); },
    kremlinWall(S: Kit, x0: number, x1: number) {
        const g = S.grad(0, 26, '#b8503a', '#4a1a14');
        S.rect(x0, 0, x1 - x0, 20, g);
        for (let x = x0; x < x1 - 2; x += 5) S.poly([x, 20, x, 25, x + 1.1, 23.6, x + 2.2, 25, x + 2.2, 20], g);
        S.lights(x0 + 6, 3, x1 - 6, 3, Math.round((x1 - x0) / 22), '#ffcf8a', 0.7, 0.7);
    },
    ivanBell(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 120, '#f6f1e6', '#8c8798'), gold = S.grad(40, 140, '#b8860b', '#ffe07a');
        S.rect(16, 0, 62, 42, g);
        for (const [dx, y, rad] of [[30, 42, 5], [47, 50, 7], [64, 42, 5], [38, 42, 4], [56, 42, 4]]) { S.rect(dx - rad * 0.7, 42, rad * 1.4, y - 42 + 6, g); LM.onion(S, dx, y + 6, rad, gold); }
        S.rect(-8, 0, 16, 72, g); S.rect(-6.5, 72, 13, 30, g); S.rect(-5, 102, 10, 16, g);
        for (const y of [56, 84, 106]) S.rect(-2, y, 4, 8, '#1a1620');
        LM.onion(S, 0, 118, 6.6, gold);
    }); },
    sevenSister(S: Kit, x: number, h: number) { S.at(x, 0, h / 240, () => {
        const b = '#17131f';
        S.rect(-62, 0, 124, 48, b); S.rect(-34, 0, 68, 92, b); S.rect(-20, 92, 40, 58, b); S.rect(-12, 150, 24, 36, b); S.rect(-7, 186, 14, 16, b);
        for (const dx of [-52, 52]) { S.rect(dx - 9, 48, 18, 32, b); S.poly([dx - 5, 80, dx, 100, dx + 5, 80], b); }
        S.wins(-60, 3, 120, 42, { lit: 0.5, cw: 2.2, ch: 3.6, gx: 2.4, gy: 3, mode: 'grid' }); S.wins(-32, 50, 64, 40, { lit: 0.5, cw: 2.2, ch: 3.6, gx: 2.4, gy: 3, mode: 'grid' });
        S.wins(-18, 94, 36, 54, { lit: 0.45, cw: 2.2, ch: 3.6, gx: 2.4, gy: 3, mode: 'grid' });
        S.rect(-12, 150, 24, 36, '#ffcf8a', 0.25); S.poly([-4, 202, 4, 202, 0.4, 238, -0.4, 238], '#ffe6b0'); S.dot(0, 240, 1.4, '#ff3b3b', 1);
    }); },
    hagiaSophia(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const g = S.grad(0, 80, '#f6cfa2', '#8a5a3a');
        for (const [mx, mh] of [[-80, 104], [-62, 96], [62, 96], [80, 104]]) LM.minaret(S, mx, mh, '#e9d9c0');
        S.poly([-72, 0, -60, 0, -60, 40, -67, 40], g); S.poly([72, 0, 60, 0, 60, 40, 67, 40], g);
        S.rect(-60, 0, 120, 34, g);
        S.dome(-42, 30, 20, 14, g); S.dome(42, 30, 20, 14, g); S.dome(0, 34, 44, 18, g);
        S.rect(-26, 46, 52, 9, g); for (let i = 0; i < 9; i++) S.rect(-23 + i * 5.6, 48, 2, 4.5, '#2a160c');
        S.dome(0, 55, 27, 22, g); S.line(0, 77, 0, 85, 0.6, '#ffd24a');
        for (let i = 0; i < 7; i++) S.rect(-48 + i * 15, 8, 4, 12, '#ffcf8a', 0.5);
    }); },
    blueMosque(S: Kit, x: number, y: number, s: number) { S.at(x, y, s, () => {
        const g = S.grad(0, 90, '#eaf1ff', '#7f8fb5');
        for (const [mx, mh] of [[-98, 88], [-82, 112], [-66, 112], [66, 112], [82, 112], [98, 88]]) LM.minaret(S, mx, mh, '#dfe7f7');
        S.rect(-60, 0, 120, 26, g);
        for (let i = 0; i < 9; i++) S.dome(-52 + i * 13, 26, 6, 5, g);
        S.dome(-36, 28, 16, 12, g); S.dome(36, 28, 16, 12, g); S.dome(-20, 34, 18, 14, g); S.dome(20, 34, 18, 14, g);
        S.rect(-22, 42, 44, 8, g); S.dome(0, 50, 24, 24, g); S.line(0, 74, 0, 82, 0.6, '#ffd24a');
        for (let i = 0; i < 8; i++) S.rect(-50 + i * 14, 6, 3.4, 11, '#9fc2ff', 0.55);
    }); },
    galata(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        const g = S.grad(0, 72, '#f0d2a6', '#7d6248');
        S.rect(-9, 0, 18, 58, g); S.rect(-10.5, 58, 21, 4.5, g); S.lights(-9, 60.5, 9, 60.5, 6, '#ffe6b0', 0.45, 0.9);
        S.rect(-8, 62.5, 16, 9, g); S.poly([-9.5, 71.5, 0, 101, 9.5, 71.5], '#3a3340'); S.line(0, 101, 0, 108, 0.5, '#ffd24a');
        for (const wy of [14, 30, 46]) S.rect(-1.4, wy, 2.8, 6, '#2a160c');
    }); },
    colosseum(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const g = S.grad(0, 82, '#f4c58c', '#7a5230'), dark = '#3a1f0c';
        S.dot(0, 24, 70, '#ffb347', 0.07);
        S.poly([-112, 0, -112, 78, 30, 78, 46, 54, 112, 54, 112, 0], g);
        for (let t = 0; t < 3; t++) {
            const y = 4 + t * 17;
            for (let ax = -106; ax < 104; ax += 11) { S.rect(ax, y, 6, 8, dark); S.dome(ax + 3, y + 8, 3, 3.4, dark); S.rect(ax + 1.5, y, 3, 7, '#ffb347', 0.5); }
            S.rect(-112, y + 13.5, 224, 1, 'rgba(0,0,0,0.25)');
        }
        for (let ax = -104; ax < 26; ax += 11) S.rect(ax, 62, 3, 4.5, dark);
    }); },
    stPeters(S: Kit, x: number, s: number) { S.at(x, 0, s, () => {
        const c = S.c, g = S.grad(0, 150, '#f6ead0', '#857458'), lead = S.grad(74, 120, '#a9b8cf', '#55657f');
        S.rect(-75, 0, 150, 42, g); S.rect(-75, 42, 150, 6, g);
        for (let i = 0; i < 11; i++) S.rect(-70 + i * 13.8, 4, 2.4, 32, 'rgba(0,0,0,0.3)');
        for (let i = 0; i < 13; i++) S.rect(-72 + i * 12, 48, 1.4, 5, g);
        S.poly([-22, 42, 0, 52, 22, 42], g); S.rect(-5, 0, 10, 16, '#2a1c10'); S.dot(0, 8, 4, '#ffb347', 0.5);
        for (const dx of [-48, 48]) { S.rect(dx - 8, 48, 16, 8, g); S.dome(dx, 56, 9, 13, lead); }
        S.rect(-24, 48, 48, 26, g); for (let i = 0; i < 8; i++) S.rect(-21 + i * 6, 52, 1.6, 20, 'rgba(0,0,0,0.3)');
        S.dome(0, 74, 25, 44, lead);
        c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 0.5; c.beginPath();
        for (let i = -3; i <= 3; i++) { c.moveTo(i * 7.4, 74); c.quadraticCurveTo(i * 5.4, 104, 0, 118); }
        c.stroke();
        S.rect(-4, 116, 8, 14, g); S.dome(0, 130, 4, 5, lead); S.line(0, 135, 0, 144, 0.6, '#ffd24a'); S.line(-2, 141, 2, 141, 0.6, '#ffd24a');
    }); },
    vittoriano(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 70, '#ffffff', '#9a9aa8'), bronze = '#3f5a4a';
        S.rect(-92, 0, 184, 26, g); S.rect(-72, 26, 144, 26, g); S.rect(-76, 52, 152, 5, g);
        for (let i = 0; i < 16; i++) S.rect(-68 + i * 9, 28, 1.7, 22, 'rgba(0,0,0,0.32)');
        for (const dx of [-82, 82]) {
            S.rect(dx - 10, 26, 20, 36, g); S.poly([dx - 11, 62, dx, 68, dx + 11, 62], g);
            S.poly([dx - 7, 68, dx - 7, 72, dx - 4, 75, dx - 2, 72, dx + 1, 76, dx + 3, 72, dx + 6, 75, dx + 7, 72, dx + 7, 68], bronze);
            S.poly([dx - 1, 72, dx - 6, 84, dx, 78, dx + 6, 84, dx + 1, 72], bronze);
        }
        S.rect(-5, 26, 10, 9, g); S.poly([-4, 35, -4, 39, -1, 42, 1, 39, 4, 41, 4, 35], bronze);
        S.poly([-30, 0, 30, 0, 22, 14, -22, 14], 'rgba(0,0,0,0.14)'); S.lights(-88, 3, 88, 3, 16, '#fff6dc', 0.5, 0.8);
    }); },
    castelSantAngelo(S: Kit, x: number) { S.at(x, 0, 1, () => {
        const g = S.grad(0, 60, '#edc194', '#7a5236'), bronze = '#3f5a4a';
        S.rect(-54, 0, 108, 15, g); for (const dx of [-54, 46]) S.rect(dx, 0, 8, 20, g);
        S.rect(-36, 15, 72, 26, g); for (let i = 0; i < 14; i++) S.rect(-35 + i * 5.2, 41, 2.8, 3, g);
        S.rect(-16, 41, 32, 15, g); S.wins(-13, 44, 26, 9, { lit: 0.7, cw: 2.4, ch: 4, gx: 4, gy: 5, mode: 'grid' });
        S.poly([-1, 56, 1, 56, 0.8, 66, -0.8, 66], bronze); S.poly([-0.8, 63, -6, 70, -0.8, 66], bronze); S.poly([0.8, 63, 6, 70, 0.8, 66], bronze);
        S.dot(0, 28, 26, '#ffb347', 0.08);
    }); },
    pine(S: Kit, x: number, h: number) {
        const c = S.c, col = '#05090a';
        S.line(x, 0, x + h * 0.04, h * 0.86, Math.max(1, h * 0.04), col);
        c.fillStyle = col;
        c.beginPath(); c.ellipse(x + h * 0.04, h * 0.9, h * 0.4, h * 0.14, 0, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(x - h * 0.08, h * 0.98, h * 0.24, h * 0.1, 0, 0, TAU); c.fill();
    },
    hollywoodSign(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        const c = S.c;
        c.save(); c.scale(1, -1); // Text steht sonst kopf, weil die y-Achse nach oben zeigt
        c.font = '700 11px "Inter Variable", Arial, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(245,245,245,0.92)';
        c.fillText('H O L L Y W O O D', 0, 0);
        c.restore();
    }); },
    griffith(S: Kit, x: number, y: number) { S.at(x, y, 1, () => {
        const g = S.grad(0, 26, '#ffffff', '#a8a8b8'), dome = '#4a5a58';
        S.dot(0, 8, 24, '#ffffff', 0.07);
        S.rect(-38, 0, 76, 14, g); for (let i = 0; i < 9; i++) S.rect(-34 + i * 8.4, 2, 1.4, 10, 'rgba(0,0,0,0.3)');
        S.rect(-8, 14, 16, 4, g); S.dome(0, 18, 10, 11, dome); S.dome(-29, 14, 6.5, 7.5, dome); S.dome(29, 14, 6.5, 7.5, dome);
    }); },
    cityHallLA(S: Kit, x: number, h: number) { S.at(x, 0, h / 140, () => {
        const g = S.grad(0, 140, '#f8f6ee', '#8f8fa0');
        S.rect(-40, 0, 80, 34, g); S.wins(-37, 4, 74, 26, { lit: 0.5, cw: 2.4, ch: 4, gx: 3.6, gy: 4, mode: 'grid' });
        S.rect(-12, 0, 24, 96, g); S.wins(-10, 36, 20, 56, { lit: 0.4, cw: 2, ch: 4, gx: 2.6, gy: 3.6, mode: 'grid' });
        for (let i = 0; i < 5; i++) S.rect(-12 + i * 2.2, 96 + i * 6, 24 - i * 4.4, 6.4, g);
        S.rect(-1.4, 126, 2.8, 8, g); S.beacon(0, 136, '#ffffff'); S.launch(0, 127);
    }); },
    usBank(S: Kit, x: number, h: number) { S.at(x, 0, h / 310, () => {
        const b = '#0b0f20';
        S.rect(-18, 0, 36, 250, b); S.rect(-15, 250, 30, 30, b); S.rect(-12, 280, 24, 16, b); S.rect(6, 0, 12, 250, '#000', 0.3);
        S.wins(-16.5, 3, 33, 244, { lit: 0.42, cw: 2, ch: 4, gx: 2.2, gy: 3.2, mode: 'grid' });
        S.dot(0, 300, 10, '#eaf2ff', 0.25); S.rect(-12, 296, 24, 8, '#eaf2ff', 0.85); S.dome(0, 304, 12, 4, b);
        S.beacon(0, 310); S.launch(0, 297);
    }); },
    wilshire(S: Kit, x: number, h: number) { S.at(x, 0, h / 335, () => {
        const b = '#0b0f20';
        S.poly([-18, 0, 18, 0, 18, 262, -18, 250], b); S.rect(6, 0, 12, 258, '#000', 0.3);
        S.wins(-16.5, 3, 33, 242, { lit: 0.45, cw: 2, ch: 4, gx: 2.2, gy: 3.2, mode: 'rows' });
        S.poly([-18, 250, 18, 262, 12, 294, -18, 272], S.grad(250, 294, '#1d4ed8', '#93c5fd'), 0.85);
        S.poly([8, 290, 12, 294, 10.4, 335, 9.8, 335], '#dbeafe'); S.rect(-18.4, 0, 1, 268, '#60a5fa', 0.7);
        S.beacon(10, 337); S.launch(10, 296);
    }); },
};

/* ---------- Die Städte ---------- */
const DEFS: Record<string, CityDef> = {
    kiritimati: { sky: ['#01030d', '#06153a', '#0d3552'], glow: '#2aa7a0', glowA: 0.3, haze: '#123047', water: true, tall: 120, stars: 2.6, milky: true,
        build(S) {
            S.hill([[S.L, 3], [420, 7], [640, 15], [820, 19], [1010, 14], [1230, 7], [S.R, 3]], S.COL[2]);
            [[610, 14, 1], [700, 16, 1.2], [905, 16, 1.1], [990, 13, 0.9], [1090, 9, 1]].forEach(([x, y, s]) => S.at(x, y, s, () => {
                S.rect(-9, 0, 1.2, 9, S.COL[2]); S.rect(8, 0, 1.2, 9, S.COL[2]); S.rect(-11, 8, 22, 9, S.COL[2]);
                S.poly([-15, 16, 0, 30, 15, 16], '#0a0d14'); S.rect(-3, 10, 6, 5, '#ffb347', 0.9); S.dot(0, 12, 1.2, '#ffcf7a', 0.8);
            }));
            S.at(800, 17, 1, () => { S.poly([-36, 6, 0, 36, 36, 6], '#090c13'); for (let i = -3; i <= 3; i++) S.rect(i * 9 - 0.6, 0, 1.2, 7, '#090c13'); S.lights(-28, 4.5, 28, 4.5, 7, '#ffc266', 0.8, 0.9); });
            for (let i = 0; i < 30; i++) { const x = S.rr(360, 1260); S.palm(x, 5 + 12 * G(x, 820, 300), S.rr(28, 66), S.rr(-16, 16)); }
            S.lights(1180, 2, 1290, 2, 6, '#ffc266', 0.7, 0.9);
            S.launch(520, 8); S.launch(1120, 8);
        },
        fg(S) { LM.boat(S, 990, -16, 1); LM.boat(S, 560, -30, 1.3); } },

    auckland: { sky: ['#02040f', '#0a1438', '#1b2a5c'], glow: '#7aa2ff', haze: '#1f2c5c', water: true, tall: 300,
        build(S) {
            S.hill([[960, 0], [1110, 30], [1230, 60], [1270, 64], [1310, 60], [1430, 30], [1580, 0]], S.COL[0]);
            S.city(S.L, S.R, { h: [16, 56], w: [14, 30], d: 0 });
            S.arch(300, 560, { deck: 24, top: 58, col: '#0a0d18', lc: '#93c5fd', pylons: false });
            S.city(580, 1060, { h: [60, 175], w: [20, 38], d: 1, env: (_t, x) => 0.45 + 0.55 * G(x, 820, 170) });
            LM.skyTower(S, 800, 292);
            for (let i = 0; i < 9; i++) { const x = 1100 + i * 22; S.line(x, 0, x, S.rr(26, 44), 0.6, '#0a0d18'); }
        },
        fg(S) { LM.boat(S, 1020, -18, 1.1, true); LM.boat(S, 620, -34, 1.5, true); } },

    sydney: { sky: ['#02030d', '#0b1240', '#2a2360'], glow: '#ff9d6b', haze: '#262a5e', water: true, tall: 240,
        build(S) {
            S.city(S.L, S.R, { h: [14, 50], w: [14, 30], d: 0 });
            const up = S.arch(340, 740, { deck: 26, top: 88, col: '#0a0d18', lc: '#ffd58a' });
            for (let x = 370; x <= 710; x += 42) S.launch(x, up(x));
            S.city(900, 1340, { h: [70, 200], w: [22, 40], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 1120, 150) });
            LM.sydneyTower(S, 1105, 238);
            LM.opera(S, 835, 1.5);
        },
        fg(S) { for (const x of [520, 700, 960]) S.launch(x, -14); LM.boat(S, 600, -26, 1.2, true); } },

    tokyo: { sky: ['#03030f', '#10103a', '#3a1f55'], glow: '#ff7a9a', haze: '#2a2258', water: true, tall: 345,
        build(S) {
            LM.fuji(S, 520);
            S.city(S.L, S.R, { h: [20, 70], w: [12, 28], d: 0 });
            S.city(S.L, S.R, { h: [40, 150], w: [18, 36], d: 1, lit: 0.5, env: (_t, x) => 0.5 + 0.5 * G(x, 760, 330) });
            S.eiffel(790, 238, S.grad(0, 100, '#ffb169', '#ff5a1f'), { lights: '#fff1c2', beacon: true, slim: 0.82 });
            S.launch(790, 82); S.launch(790, 150);
            LM.skytree(S, 1090, 338);
            S.rect(S.L, 9, S.R - S.L, 2, '#06080f'); for (let x = S.L; x < S.R; x += 52) S.rect(x, 0, 3.5, 9, '#06080f');
            S.lights(S.L, 12, S.R, 12, Math.round((S.R - S.L) / 13), '#e0f2fe', 0.5, 0.8);
        } },

    seoul: { sky: ['#02040f', '#0c1238', '#27245a'], glow: '#8fb4ff', haze: '#232a5a', water: true, tall: 420,
        build(S) {
            S.ridge(S.L, S.R, { base: 30, amp: 120, f: 0.0035, seed: 11 });
            S.hill([[560, 0], [660, 55], [760, 108], [800, 116], [850, 104], [960, 50], [1060, 0]], mix(S.haze, '#000000', 0.45));
            LM.nTower(S, 803, 112);
            S.city(S.L, S.R, { h: [30, 120], w: [16, 34], d: 1, env: (_t, x) => 0.55 + 0.45 * G(x, 1130, 200) - 0.25 * G(x, 800, 160) });
            LM.lotte(S, 1110, 412);
            S.rect(S.L, 8, S.R - S.L, 2.2, '#05070f'); for (let x = S.L; x < S.R; x += 60) S.rect(x, 0, 4, 8, '#05070f');
            S.lights(S.L, 11, S.R, 11, Math.round((S.R - S.L) / 12), '#9fd0ff', 0.55, 0.85);
        } },

    singapore: { sky: ['#02030e', '#0b1140', '#2b1f5e'], glow: '#c084fc', haze: '#262562', water: true, tall: 290,
        build(S) {
            S.city(S.L, S.R, { h: [20, 70], w: [14, 30], d: 0 });
            S.city(300, 690, { h: [90, 270], w: [24, 42], d: 1, env: (_t, x) => 0.45 + 0.55 * G(x, 490, 130) });
            S.wheel(1150, 82, 66, { lights: ['#7dd3fc', '#c4b5fd', '#f0abfc'] });
            LM.mbs(S, 840, 1.25);
            LM.supertree(S, 990, 62, '#f0abfc'); LM.supertree(S, 1022, 48, '#a78bfa'); LM.supertree(S, 1052, 70, '#67e8f9');
        },
        fg(S) { for (const x of [600, 800, 1000]) S.launch(x, -14); } },

    bangkok: { sky: ['#03030d', '#111038', '#3b2152'], glow: '#ffa24d', haze: '#2a2350', water: true, tall: 345,
        build(S) {
            S.city(S.L, S.R, { h: [20, 80], w: [14, 30], d: 0 });
            S.city(840, S.R, { h: [60, 200], w: [20, 38], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 1070, 170) });
            LM.mahanakhon(S, 1070, 338);
            S.houses(S.L, 500, { h: [10, 22] });
            LM.thaiTemple(S, 420); LM.chedi(S, 505, 1);
            LM.watArun(S, 660, 1.5);
            for (const x of [540, 780, 800]) S.palm(x, 0, S.rr(26, 40), S.rr(-8, 8));
        },
        fg(S) { LM.boat(S, 900, -18, 1.1); LM.boat(S, 520, -32, 1.4); } },

    mumbai: { sky: ['#03030c', '#141033', '#3d2347'], glow: '#ff9a4d', haze: '#2b2247', water: true, tall: 300,
        build(S) {
            S.city(S.L, S.R, { h: [30, 110], w: [12, 26], d: 0 });
            S.city(S.L, S.R, { h: [60, 250], w: [14, 26], d: 1, env: (_t, x) => 0.3 + 0.7 * G(x, 1180, 180) + 0.45 * G(x, 330, 140) - 0.12 * G(x, 800, 120) });
            LM.seaLink(S, 470);
            LM.tajHotel(S, 985);
            LM.gateway(S, 780, 1.5);
        },
        fg(S) { LM.boat(S, 640, -20, 1.2); LM.boat(S, 1060, -34, 1.5); for (const x of [700, 880]) S.launch(x, -12); } },

    dubai: { sky: ['#02030d', '#0a1238', '#2c2a55'], glow: '#ffc470', haze: '#262c58', water: true, tall: 465,
        build(S) {
            S.city(S.L, S.R, { h: [20, 90], w: [14, 30], d: 0 });
            S.wheel(250, 74, 60, { lights: ['#ffffff', '#7dd3fc'] });
            S.city(560, 1130, { h: [80, 250], w: [20, 36], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 840, 220) });
            LM.dubaiFrame(S, 1190);
            LM.burj(S, 810, 458);
            LM.burjAlArab(S, 455);
            for (const x of [370, 400, 520, 545]) S.palm(x, 0, S.rr(22, 34), S.rr(-6, 6));
        } },

    cairo: { sky: ['#04030a', '#17102c', '#4a2a3a'], glow: '#ffab5e', haze: '#33243c', water: true, tall: 230, stars: 1.3,
        build(S) {
            LM.pyramid(S, 1050, 168, 262); LM.pyramid(S, 1250, 136, 216); LM.pyramid(S, 905, 74, 114);
            S.city(S.L, S.R, { h: [16, 50], w: [14, 28], d: 0, env: (_t, x) => 1 - 0.55 * G(x, 1080, 260) });
            LM.mosque(S, 430);
            S.city(S.L, S.R, { h: [25, 80], w: [16, 32], d: 1, top: 0, env: (_t, x) => 0.6 + 0.4 * G(x, 640, 200) - 0.5 * G(x, 1090, 280) - 0.35 * G(x, 430, 70) });
            LM.cairoTower(S, 650, 218);
            for (let i = 0; i < 16; i++) S.palm(S.rr(S.L, S.R), 0, S.rr(22, 40), S.rr(-9, 9));
        },
        fg(S) { LM.boat(S, 900, -18, 1.1, true); LM.boat(S, 560, -32, 1.5, true); } },

    capetown: { sky: ['#02030c', '#0b1236', '#2a2658'], glow: '#ffb37a', haze: '#252a55', water: true, tall: 250,
        build(S) {
            S.hill([[S.L, 30], [200, 50], [300, 130], [365, 204], [400, 168], [450, 172], [480, 216], [520, 224], [1040, 222], [1075, 212], [1100, 170], [1140, 110], [1190, 80], [1240, 120], [1285, 168], [1305, 162], [1340, 100], [1400, 70], [1520, 50], [S.R, 30]], S.COL[0]);
            for (let x = 520; x <= 1040; x += 36) S.fog(x, 226, 50, 11, 0.13);
            S.line(960, 60, 1034, 222, 0.4, '#aab4d4', 0.6); S.dot(1034, 223, 1, '#ffe6b0', 0.9);
            S.city(S.L, S.R, { h: [14, 44], w: [14, 28], d: 0 });
            S.city(480, 1150, { h: [30, 125], w: [18, 34], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 800, 200) });
            S.wheel(620, 34, 27, { lights: ['#ffffff', '#fbbf24'] });
            S.dome(1215, 0, 64, 20, 'rgba(210,222,245,0.55)'); S.rect(1151, 0, 128, 6, '#0b0f1c'); S.lights(1156, 9, 1274, 9, 16, '#ffffff', 0.5, 0.8);
        },
        fg(S) { LM.boat(S, 880, -20, 1.2, true); for (const x of [700, 900]) S.launch(x, -12); } },

    cottbus: { sky: ['#02030b', '#0a1030', '#1d2350'], glow: '#ffb86b', glowA: 0.34, haze: '#232a52', water: false, tall: 190, stars: 1.5, lights: 0.7,
        build(S) {
            LM.coolingTower(S, 1380, 1.25); LM.coolingTower(S, 1450, 1.25); LM.coolingTower(S, 220, 0.8);
            S.ridge(S.L, S.R, { base: 10, amp: 18, f: 0.02, seed: 5 });
            for (const [x, h] of [[395, 88], [428, 96], [462, 92], [492, 84]]) { S.line(x, 0, x, h, 0.9, '#0b0e18'); S.rect(x - 5, h, 10, 6, '#eaf4ff', 0.95); S.dot(x, h + 3, 4.5, '#eaf6ff', 0.6); }
            S.houses(S.L, S.R, { h: [16, 34], cols: ['#1a1622', '#221a1c', '#1c2024', '#241f18'], roof: ['#2a1512', '#151821', '#1f1a14'] });
            LM.oberkirche(S, 590, 1.15);
            LM.staatstheater(S, 1045, 1.15);
            S.poly([1232, 0, 1290, 40, 1348, 0], S.grad(0, 40, '#0b1711', '#1c3a2a'));
            for (let i = 0; i < 12; i++) S.tree(S.rr(1180, 1420), 0, S.rr(14, 30));
            LM.spremberger(S, 810, 1.3);
            for (let i = 0; i < 14; i++) S.tree(S.rr(S.L, S.R), 0, S.rr(12, 24));
        },
        fg(S) { for (let x = S.L; x < S.R; x += 62) { S.line(x, -26, x, -4, 0.8, '#05070b'); S.dot(x, -3, 1.6, '#ffcf8a', 0.95); } } },

    berlin: { sky: ['#02030b', '#0b1033', '#23234f'], glow: '#ffb070', haze: '#242a55', water: true, tall: 410,
        build(S) {
            S.city(S.L, S.R, { h: [20, 70], w: [16, 32], d: 0 });
            S.city(S.L, S.R, { h: [30, 80], w: [20, 40], d: 1, top: 0, env: (_t, x) => 0.7 + 1.1 * G(x, 1330, 90) - 0.55 * G(x, 610, 130) - 0.4 * G(x, 415, 90) });
            LM.reichstag(S, 415);
            LM.berlinerDom(S, 1010);
            LM.fernsehturm(S, 810, 402);
            LM.siegessaeule(S, 1150);
            LM.brandenburger(S, 620, 1.2);
            for (let i = 0; i < 12; i++) S.tree(S.rr(500, 760), 0, S.rr(12, 22));
        },
        fg(S) { LM.boat(S, 940, -18, 1.1); } },

    paris: { sky: ['#03030d', '#0f1037', '#3a2452'], glow: '#ffb46b', haze: '#2a2552', water: true, tall: 400,
        build(S) {
            S.hill([[1010, 0], [1090, 34], [1170, 64], [1205, 68], [1250, 60], [1340, 28], [1440, 0]], S.COL[0]);
            LM.sacreCoeur(S, 1205, 64, 0.9);
            S.city(1400, S.R + 40, { h: [60, 180], w: [18, 30], d: 0 });
            S.city(S.L, S.R, { h: [26, 44], w: [22, 44], d: 1, top: 6, lit: 0.5 });
            LM.notreDame(S, 1030, 1.05);
            LM.invalides(S, 610);
            LM.arcTriomphe(S, 455, 1.15);
            S.eiffel(800, 388, S.grad(0, 100, '#ffdf96', '#e08a1e'), { sparkle: true, beacon: true, beaconCol: '#ffffff', lights: '#fff6d0' });
            S.dot(800, 70, 46, '#ffb84d', 0.1);
            S.beam(800, 388, { len: 950, col: '#fff3cc', w: 0.035, rot: true, sp: 1, a: 0.34 });
            S.beam(800, 388, { len: 950, col: '#fff3cc', w: 0.035, rot: true, sp: 1, ph: PI, a: 0.34, fixedPh: true });
            [66, 132, 300].forEach(y => S.launch(800, y));
            for (let x = S.L; x < S.R; x += 90) S.tree(x + S.rr(0, 40), 0, S.rr(14, 22));
        },
        fg(S) { LM.boat(S, 620, -18, 1.3); } },

    london: { sky: ['#02030c', '#0b1034', '#24244f'], glow: '#ffae6e', haze: '#242a54', water: true, tall: 410,
        build(S) {
            S.city(S.L, S.R, { h: [20, 70], w: [16, 30], d: 0 });
            S.city(960, 1330, { h: [70, 190], w: [22, 38], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 1110, 130) });
            LM.gherkin(S, 1035, 188); LM.shard(S, 1165, 402);
            S.wheel(860, 92, 80, { lights: ['#fda4af', '#ffffff', '#93c5fd'] });
            for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.launch(860 + Math.cos(a) * 80, 92 + Math.sin(a) * 80); }
            LM.westminster(S, 575);
            LM.towerBridge(S, 1400, 1.1);
            S.rect(S.L, 10, 760 - S.L, 2.4, '#06080f'); 
            for (let x = S.L; x < 760; x += 56) S.rect(x, 0, 5, 10, '#06080f');
            S.lights(S.L, 13, 760, 13, 30, '#bbf7d0', 0.5, 0.85);
        },
        fg(S) { LM.boat(S, 900, -20, 1.2); } },

    reykjavik: { sky: ['#01040c', '#061a2e', '#0f3040'], glow: '#5eead4', glowA: 0.22, haze: '#16303f', water: true, tall: 260, stars: 2, aurora: true,
        build(S) {
            S.ridge(S.L, S.R, { base: 60, amp: 95, f: 0.0035, seed: 21, snow: 0.55 });
            S.hill([[S.L, 6], [400, 14], [640, 34], [800, 44], [960, 34], [1200, 14], [S.R, 6]], S.COL[1]);
            const cols = ['#2a1416', '#14202e', '#17261c', '#2b2414', '#1c1c26'], roof = ['#4a1c1c', '#1b3350', '#20402c', '#101420'];
            S.at(0, 20, 1, () => S.houses(540, 1070, { h: [10, 20], cols, roof }));
            LM.hallgrim(S, 800, 38, 1);
            S.houses(S.L, S.R, { h: [12, 24], cols, roof });
            LM.harpa(S, 1160);
        },
        fg(S) { LM.boat(S, 620, -20, 1.2); LM.boat(S, 1010, -34, 1.5); } },

    rio: { sky: ['#02030d', '#0b1340', '#2a2a66'], glow: '#ffbf70', haze: '#252c5e', water: true, tall: 330,
        build(S) {
            S.ridge(S.L, S.R, { base: 40, amp: 120, f: 0.004, seed: 8 });
            const rock = mix(S.haze, '#000000', 0.45);
            S.hill([[330, 0], [420, 110], [490, 230], [530, 292], [560, 296], [590, 270], [650, 160], [720, 70], [800, 0]], rock);
            LM.christ(S, 545, 292, 1.15);
            for (let i = 0; i < 130; i++) { const x = S.rr(390, 750); S.dot(x, S.rr(8, 30 + 60 * G(x, 540, 130)), 0.55, S.pick(WARM), 0.6); }
            S.hill([[940, 0], [985, 60], [1015, 92], [1050, 94], [1080, 62], [1100, 60], [1120, 130], [1145, 200], [1170, 216], [1200, 196], [1230, 120], [1262, 30], [1280, 0]], mix(S.haze, '#000000', 0.55));
            S.line(1035, 93, 1168, 213, 0.45, '#aab4d4', 0.7); S.dot(1100, 152, 1.1, '#ffe6b0', 0.95); S.dot(1035, 94, 1, '#ffe6b0', 0.9); S.dot(1168, 214, 1, '#ffe6b0', 0.9);
            S.city(S.L, S.R, { h: [30, 90], w: [14, 26], d: 1, lit: 0.6, top: 0, env: (_t, x) => 0.78 - 0.55 * G(x, 1150, 130) });
            S.rect(S.L, 0, S.R - S.L, 2.6, '#6b5a3a');
            for (let i = 0; i < 18; i++) S.palm(S.rr(S.L, S.R), 1, S.rr(20, 34), S.rr(-8, 8));
        },
        fg(S) { for (const x of [480, 640, 800, 960, 1120]) { S.rect(x - 9, -15, 18, 2, '#03050a'); S.dot(x, -12, 0.9, '#ffb347', 0.9); S.launch(x, -13); } } },

    buenosaires: { sky: ['#02030c', '#0b1238', '#28285a'], glow: '#ffb877', haze: '#252b58', water: true, tall: 320,
        build(S) {
            S.city(S.L, S.R, { h: [24, 80], w: [14, 30], d: 0 });
            S.city(S.L, S.R, { h: [40, 130], w: [18, 34], d: 1, env: (_t, x) => 0.45 + 0.75 * G(x, 1180, 150) + 0.2 * G(x, 500, 200) - 0.4 * G(x, 800, 80) - 0.35 * G(x, 520, 90) });
            S.tower(1090, 26, 232, { top: 1 }); S.tower(1150, 30, 282, { top: 2 }); S.tower(1212, 28, 300, { top: 3 });
            LM.congreso(S, 520);
            LM.obelisco(S, 800, 228);
        },
        fg(S) { LM.puenteMujer(S, 960, -12); } },

    newyork: { sky: ['#02030c', '#0a1136', '#232859'], glow: '#ffb56e', haze: '#232a58', water: true, tall: 450,
        build(S) {
            S.city(S.L, S.R, { h: [40, 130], w: [14, 30], d: 0 });
            S.city(S.L, S.R, { h: [70, 230], w: [20, 38], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 800, 330) + 0.2 * G(x, 440, 90) });
            LM.oneWTC(S, 445, 442);
            S.tower(1195, 17, 372, { top: 0, lit: 0.3 });
            LM.chrysler(S, 1045, 338);
            LM.empire(S, 800, 412);
        },
        fg(S) {
            S.susp(S.L - 40, S.R + 40, { t: [560, 960], th: 100, deck: 30, col: '#0a0c14', cable: '#151a2a', lc: '#ffd58a', tower: x => {
                const c = S.c;
                S.rect(x - 14, -16, 28, 116, '#1d1915'); S.rect(x - 15.5, 96, 31, 4, '#1d1915'); S.rect(x - 15, 28, 30, 2, '#2a241e');
                for (const dx of [-7, 7]) { c.beginPath(); c.moveTo(x + dx - 4, 34); c.lineTo(x + dx - 4, 66); c.quadraticCurveTo(x + dx - 4, 78, x + dx, 84); c.quadraticCurveTo(x + dx + 4, 78, x + dx + 4, 66); c.lineTo(x + dx + 4, 34); c.closePath(); c.fillStyle = '#0d1436'; c.fill(); }
                for (let i = 1; i <= 7; i++) for (const sg of [-1, 1]) S.line(x, 98, x + sg * i * 20, 31, 0.3, '#3a4160', 0.7);
            } });
            LM.liberty(S, 1130, -14, 0.95);
        } },

    toronto: { sky: ['#02030c', '#0a1238', '#222a5c'], glow: '#ff9f7a', haze: '#222b5a', water: true, tall: 450,
        build(S) {
            S.city(S.L, S.R, { h: [30, 110], w: [14, 30], d: 0 });
            S.city(S.L, S.R, { h: [50, 150], w: [18, 34], d: 1, env: (_t, x) => 0.5 + 0.95 * G(x, 1060, 150) - 0.45 * G(x, 680, 130) });
            LM.rogers(S, 660);
            LM.cn(S, 800, 442);
        },
        fg(S) {
            S.hill([[S.L, -18], [500, -12], [800, -10], [1100, -12], [S.R, -18]], '#03060a');
            for (let i = 0; i < 40; i++) { const x = S.rr(S.L, S.R); S.tree(x, -13 - Math.abs(x - 800) * 0.008, S.rr(10, 20), '#03060a'); }
        } },

    mexico: { sky: ['#03030c', '#12102f', '#35234a'], glow: '#ffa85c', haze: '#2a2448', water: false, tall: 310, lights: 1.5,
        build(S) {
            LM.popo(S, 1230);
            S.hill([[800, 0], [890, 70], [950, 132], [990, 152], [1030, 140], [1070, 154], [1110, 122], [1170, 60], [1250, 0]], S.COL[0], { snow: 105, top: 154 });
            S.ridge(S.L, S.R, { base: 20, amp: 60, f: 0.004, seed: 4 });
            S.city(S.L, S.R, { h: [20, 70], w: [14, 30], d: 0 });
            S.city(S.L, S.R, { h: [30, 110], w: [18, 34], d: 1, env: (_t, x) => 0.5 + 0.9 * G(x, 380, 120) - 0.4 * G(x, 800, 110) - 0.38 * G(x, 1060, 110) - 0.3 * G(x, 650, 70) });
            S.tower(405, 30, 292, { top: 3 }); S.tower(455, 27, 250, { top: 1 });
            LM.latino(S, 545, 258);
            LM.bellasArtes(S, 660);
            LM.catedral(S, 1060);
            LM.angel(S, 815, 1.25);
            for (let i = 0; i < 14; i++) S.tree(S.rr(700, 930), 0, S.rr(12, 22));
        } },

    lasvegas: { sky: ['#03020c', '#150f33', '#42204f'], glow: '#ff5fa2', glowA: 0.5, haze: '#2e2150', water: false, tall: 410, stars: 0.6, lights: 2.2,
        lightCols: ['#ffd58a', '#f472b6', '#22d3ee', '#facc15', '#fb923c', '#ffffff', '#a78bfa'],
        build(S) {
            S.ridge(S.L, S.R, { base: 40, amp: 95, f: 0.003, seed: 9 });
            S.city(S.L, S.R, { h: [20, 60], w: [16, 34], d: 0, cols: this.lightCols });
            LM.casino(S, 240, 72, 150, '#facc15'); LM.casino(S, 520, 56, 122, '#22d3ee'); LM.casino(S, 672, 60, 160, '#f472b6');
            LM.casino(S, 858, 54, 110, '#fb923c'); LM.casino(S, 1228, 76, 168, '#a78bfa'); LM.casino(S, 1330, 60, 120, '#22d3ee');
            LM.luxor(S, 420);
            S.eiffel(615, 192, S.grad(0, 100, '#ffdf96', '#c9801a'), { lights: '#fff6d0', beacon: true });
            LM.sphere(S, 985, 50);
            S.wheel(1135, 98, 86, { lights: ['#f472b6', '#22d3ee', '#facc15', '#a78bfa'] });
            LM.strat(S, 800, 402);
            S.beam(276, 150, { len: 700, col: '#facc15', w: 0.02, ang: PI / 2, sweep: 0.5, sp: 1.2, a: 0.3 });
            S.beam(702, 160, { len: 700, col: '#f472b6', w: 0.02, ang: PI / 2, sweep: 0.6, sp: 0.9, a: 0.3 });
            S.beam(1266, 168, { len: 700, col: '#a78bfa', w: 0.02, ang: PI / 2, sweep: 0.5, sp: 1.4, a: 0.3 });
            for (let i = 0; i < 12; i++) S.palm(S.rr(S.L, S.R), 0, S.rr(22, 36), S.rr(-6, 6));
        } },

    sanfrancisco: { sky: ['#02030c', '#0b1236', '#27285a'], glow: '#ffa56b', haze: '#262a56', water: true, tall: 320,
        build(S) {
            S.ridge(S.L, 660, { base: 30, amp: 120, f: 0.004, seed: 14, env: t => 1 - 0.65 * t * t });
            S.hill([[860, 0], [930, 28], [1010, 44], [1200, 60], [1400, 40], [S.R, 20]], S.COL[0]);
            for (let i = 0; i < 90; i++) { const x = S.rr(900, S.R); S.dot(x, S.rr(4, 14 + 30 * G(x, 1200, 260)), 0.5, S.pick(WARM), 0.55); }
            LM.coit(S, 965, 38);
            S.city(985, 1400, { h: [60, 180], w: [20, 36], d: 1, env: (_t, x) => 0.5 + 0.5 * G(x, 1160, 140) });
            LM.transamerica(S, 1085, 268); LM.salesforce(S, 1215, 308);
            S.susp(S.L - 60, 930, { t: [440, 790], th: 196, deck: 58, col: '#7a2412', cable: '#c4441f', cw: 1.5, lc: '#ffd58a', tower: x => LM.ggTower(S, x, 196) });
            S.rect(905, 0, 30, 58, '#1b1410');
            for (let i = 0; i < 16; i++) S.fog(S.rr(S.L, 900), S.rr(14, 80), S.rr(120, 240), S.rr(14, 30), 0.1);
        },
        fg(S) { LM.alcatraz(S, 640, -16); } },

    honolulu: { sky: ['#02040e', '#0a1740', '#1d3566'], glow: '#ff9e8a', glowA: 0.32, haze: '#1f3058', water: true, tall: 190, stars: 1.6,
        build(S) {
            S.ridge(S.L, S.R, { base: 50, amp: 105, f: 0.005, seed: 17 });
            S.hill([[850, 0], [925, 50], [1000, 114], [1040, 152], [1075, 152], [1110, 126], [1180, 118], [1250, 126], [1300, 100], [1370, 40], [1460, 0]], mix(S.haze, '#000000', 0.5));
            S.dot(1058, 153, 0.9, '#ffe6b0', 0.8);
            S.city(300, 950, { h: [40, 140], w: [18, 32], d: 1, lit: 0.55, top: 0, env: (_t, x) => 0.5 + 0.5 * G(x, 640, 200) });
            S.rect(S.L, 0, S.R - S.L, 2.6, '#6b5a3a');
            for (let i = 0; i < 26; i++) S.palm(S.rr(S.L, S.R), 1, S.rr(22, 44), S.rr(-12, 12));
        },
        fg(S) { LM.boat(S, 980, -18, 1.1); for (const x of [540, 700, 860]) { S.rect(x - 9, -15, 18, 2, '#03050a'); S.launch(x, -13); } } },

    shanghai: { sky: ['#03030e', '#0f1140', '#33205c'], glow: '#ff7ab8', haze: '#28245c', water: true, tall: 450,
        build(S) {
            S.city(S.L, S.R, { h: [30, 100], w: [14, 30], d: 0 });
            S.city(S.L, S.R, { h: [60, 210], w: [20, 36], d: 1, lit: 0.5, env: (_t, x) => 0.45 + 0.55 * G(x, 900, 260) - 0.3 * G(x, 610, 70) });
            LM.jinMao(S, 800, 312); LM.swfc(S, 890, 372); LM.shanghaiTower(S, 990, 442);
            LM.orientalPearl(S, 610, 332);
        },
        fg(S) { LM.boat(S, 760, -18, 1.2); LM.boat(S, 1080, -32, 1.5); for (const x of [520, 700, 880]) S.launch(x, -12); } },

    moscow: { sky: ['#02030c', '#0c1136', '#2a2452'], glow: '#ffb27a', haze: '#252a56', water: true, tall: 340, stars: 1.2,
        build(S) {
            S.city(S.L, S.R, { h: [20, 70], w: [16, 30], d: 0 });
            S.city(S.L, 420, { h: [120, 330], w: [20, 34], d: 1, top: 3, env: (_t, x) => 0.4 + 0.6 * G(x, 300, 90) });
            S.city(1010, S.R, { h: [30, 70], w: [20, 38], d: 1, top: 0 });
            LM.sevenSister(S, 1190, 245);
            LM.ivanBell(S, 540);
            LM.kremlinWall(S, 430, 1010);
            LM.spasskaya(S, 760, 185);
            LM.stBasil(S, 905, 1.6);
        },
        fg(S) { LM.boat(S, 700, -20, 1.2); for (const x of [560, 820, 980]) S.launch(x, -12); } },

    istanbul: { sky: ['#03030d', '#101238', '#3a2550'], glow: '#ffa862', haze: '#2a2550', water: true, tall: 220, stars: 1.3,
        build(S) {
            S.ridge(S.L, S.R, { base: 20, amp: 50, f: 0.004, seed: 31 });
            S.hill([[S.L, 8], [330, 22], [520, 40], [760, 46], [1000, 36], [1180, 16], [S.R, 6]], S.COL[1]);
            for (let i = 0; i < 170; i++) { const x = S.rr(S.L, S.R); S.dot(x, S.rr(3, 8 + 34 * G(x, 760, 330)), 0.5, S.pick(WARM), 0.55); }
            LM.galata(S, 390, 24);
            LM.hagiaSophia(S, 640, 38, 1.45);
            LM.blueMosque(S, 960, 34, 1.3);
            S.houses(S.L, S.R, { h: [10, 22], lit: 0.6 });
            S.susp(1130, S.R + 80, { t: [1210, 1420], th: 118, deck: 34, col: '#141a30', cable: '#c084fc', lc: '#f0abfc', tower: x => S.rect(x - 2.2, 0, 4.4, 118, '#8f97b5') });
        },
        fg(S) { LM.boat(S, 620, -18, 1.3); LM.boat(S, 930, -32, 1.6, true); for (const x of [540, 780, 1020]) S.launch(x, -12); } },

    rome: { sky: ['#03030c', '#111034', '#3a2444'], glow: '#ffae66', haze: '#2a2348', water: true, tall: 220, stars: 1.4,
        build(S) {
            S.ridge(S.L, S.R, { base: 12, amp: 30, f: 0.006, seed: 41 });
            S.city(S.L, S.R, { h: [18, 40], w: [18, 36], d: 0 });
            S.city(S.L, S.R, { h: [22, 40], w: [20, 40], d: 1, top: 0, lit: 0.5 });
            LM.stPeters(S, 440, 1.45);
            LM.castelSantAngelo(S, 640);
            LM.vittoriano(S, 1130);
            LM.colosseum(S, 860, 1.35);
            for (let i = 0; i < 9; i++) LM.pine(S, S.rr(S.L, S.R), S.rr(34, 58));
        },
        fg(S) { LM.boat(S, 700, -20, 1.2); for (const x of [560, 800, 1040]) S.launch(x, -12); } },

    losangeles: { sky: ['#03030d', '#151238', '#472650'], glow: '#ff8f6b', glowA: 0.48, haze: '#2c2450', water: false, tall: 345, stars: 0.7, lights: 2,
        build(S) {
            S.ridge(S.L, S.R, { base: 70, amp: 80, f: 0.0035, seed: 51 });
            S.hill([[S.L, 60], [360, 96], [470, 128], [560, 132], [660, 110], [780, 70], [900, 40], [S.R, 30]], S.COL[0]);
            LM.hollywoodSign(S, 570, 104);
            for (let i = 0; i < 110; i++) { const x = S.rr(S.L, 900); S.dot(x, S.rr(6, 20 + 60 * G(x, 540, 200)), 0.5, S.pick(WARM), 0.5); }
            LM.griffith(S, 430, 100);
            S.city(S.L, S.R, { h: [14, 40], w: [16, 34], d: 0 });
            S.city(900, 1300, { h: [70, 220], w: [22, 38], d: 1, env: (_t, x) => 0.45 + 0.55 * G(x, 1090, 140) });
            LM.cityHallLA(S, 840, 142);
            LM.usBank(S, 1040, 312); LM.wilshire(S, 1135, 338);
            S.beam(640, 16, { len: 620, col: '#ffffff', w: 0.018, ang: PI / 2, sweep: 0.6, sp: 1.1, a: 0.26 });
            S.beam(700, 16, { len: 620, col: '#ffffff', w: 0.018, ang: PI / 2, sweep: 0.6, sp: 0.8, a: 0.26 });
            for (let i = 0; i < 16; i++) S.palm(S.rr(S.L, S.R), 0, S.rr(44, 78), S.rr(-5, 5));
        } },

    _default: { water: true, tall: 260,
        build(S) { S.city(S.L, S.R, { h: [20, 70], w: [14, 30], d: 0 }); S.city(S.L, S.R, { h: [50, 220], w: [20, 38], d: 1, env: (_t, x) => 0.45 + 0.55 * G(x, 800, 260) }); } }
};


/* ---------- Himmel ---------- */
function drawSky(c: CanvasRenderingContext2D, city: City, def: CityDef, W: number, H: number, hy: number, dpr: number, thumb: boolean): void {
    const r = mulberry(hash(city.id + ':sky'));
    const sky = def.sky || ['#02030b', '#0a1030', '#1c1f4a'];
    let g = c.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, sky[0]); g.addColorStop(0.6, sky[1]); g.addColorStop(1, sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, hy + 2);
    c.fillStyle = '#01030a'; c.fillRect(0, hy, W, H - hy);

    const n = Math.round(W * hy / 2600 * (def.stars ?? 1));
    for (let i = 0; i < n; i++) {
        const y = Math.pow(r(), 1.5) * hy * 0.92, x = r() * W;
        const s = (r() < 0.06 ? 1.5 + r() * 0.8 : 0.4 + r() * 0.9) * (thumb ? 0.7 : 1);
        const tint = r();
        c.globalAlpha = (0.25 + r() * 0.75) * (1 - y / hy * 0.75);
        c.fillStyle = tint < 0.12 ? '#bcd4ff' : tint < 0.2 ? '#ffe2b8' : '#ffffff';
        c.fillRect(x, y, s, s);
    }
    c.globalAlpha = 1;
    if (def.milky) {
        for (let i = 0; i < 9; i++) { const t = i / 8, x = W * (0.12 + 0.76 * t), y = hy * (0.06 + 0.6 * t), rad = hy * 0.3; const mg = c.createRadialGradient(x, y, 0, x, y, rad); mg.addColorStop(0, 'rgba(150,170,255,0.07)'); mg.addColorStop(1, 'rgba(150,170,255,0)'); c.fillStyle = mg; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
        for (let i = 0; i < n * 2; i++) { const t = r(), off = (r() + r() + r() - 1.5) * hy * 0.16; c.globalAlpha = 0.15 + r() * 0.4; c.fillStyle = '#ffffff'; const s = 0.4 + r() * 0.6; c.fillRect(W * (0.1 + 0.8 * t) + off * 0.6, hy * (0.04 + 0.64 * t) - off, s, s); }
        c.globalAlpha = 1;
    }
    if (def.aurora) {
        c.save(); c.globalCompositeOperation = 'lighter';
        ['#34d399', '#22d3ee', '#a78bfa'].forEach((col, b) => {
            const len = hy * (0.36 - b * 0.05), base = hy * (0.1 + b * 0.09);
            const ag = c.createLinearGradient(0, 0, 0, len);
            ag.addColorStop(0, rgba(col, 0)); ag.addColorStop(0.82, rgba(col, 0.2)); ag.addColorStop(1, rgba(col, 0));
            c.fillStyle = ag;
            for (let x = 0; x < W; x += 3) {
                const y = base + Math.sin(x * 0.004 + b * 2) * hy * 0.06 + Math.sin(x * 0.013 + b) * hy * 0.025;
                const a = 0.55 + 0.45 * Math.sin(x * 0.021 + b * 3) * Math.sin(x * 0.0033 + b);
                if (a <= 0) continue;
                c.globalAlpha = a; c.translate(x, y); c.fillRect(0, 0, 3.6, len); c.translate(-x, -y);
            }
        });
        c.restore();
    }
    // Mond (Sichel)
    const left = r() < 0.5;
    const mx = W * (left ? 0.13 + r() * 0.08 : 0.8 + r() * 0.08), my = hy * (0.13 + r() * 0.1);
    const mr = Math.max(thumb ? 5 : 11, Math.min(44, Math.min(W, H) * 0.034));
    g = c.createRadialGradient(mx, my, 0, mx, my, mr * 6);
    g.addColorStop(0, 'rgba(255,244,214,0.2)'); g.addColorStop(1, 'rgba(255,244,214,0)');
    c.fillStyle = g; c.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
    const size = Math.ceil((mr * 2 + 4) * dpr), mc = document.createElement('canvas');
    mc.width = mc.height = size;
    const m = mc.getContext('2d')!;
    m.scale(dpr, dpr); m.translate(mr + 2, mr + 2);
    m.fillStyle = '#fdf3d7'; m.beginPath(); m.arc(0, 0, mr, 0, TAU); m.fill();
    m.globalCompositeOperation = 'destination-out';
    m.beginPath(); m.arc((left ? 1 : -1) * mr * 0.55, -mr * 0.18, mr * 0.95, 0, TAU); m.fill();
    c.drawImage(mc, mx - mr - 2, my - mr - 2, mr * 2 + 4, mr * 2 + 4);
    // Lichtglocke der Stadt
    const gl = def.glow || '#ffb15c', ga = def.glowA ?? 0.42;
    g = c.createLinearGradient(0, hy * 0.4, 0, hy);
    g.addColorStop(0, rgba(gl, 0)); g.addColorStop(1, rgba(gl, ga));
    c.fillStyle = g; c.fillRect(0, hy * 0.4, W, hy * 0.6);
    c.save(); c.translate(W / 2, hy); c.scale(1, 0.42);
    g = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.6);
    g.addColorStop(0, rgba(gl, ga * 0.7)); g.addColorStop(1, rgba(gl, 0));
    c.fillStyle = g; c.fillRect(-W, -W * 0.6, W * 2, W * 0.6);
    c.restore();
}

/* ---------- Wasser mit gespiegelter Skyline ---------- */
function drawWater(c: CanvasRenderingContext2D, front: HTMLCanvasElement, def: CityDef, W: number, H: number, hy: number, dpr: number, r: () => number): void {
    const wh = H - hy;
    if (wh <= 2) return;
    const snap = document.createElement('canvas');
    snap.width = front.width; snap.height = Math.max(1, Math.ceil(hy * dpr));
    snap.getContext('2d')!.drawImage(front, 0, 0);
    const haze = def.haze || '#27305a', gl = def.glow || '#ffb15c';
    let g = c.createLinearGradient(0, hy, 0, H);
    g.addColorStop(0, mix(haze, '#000000', 0.42)); g.addColorStop(1, '#01030a');
    c.fillStyle = g; c.fillRect(0, hy, W, wh);
    g = c.createLinearGradient(0, hy, 0, hy + wh * 0.7);
    g.addColorStop(0, rgba(gl, 0.3)); g.addColorStop(1, rgba(gl, 0));
    c.fillStyle = g; c.fillRect(0, hy, W, wh * 0.7);
    const step = 2, ratio = 1.45;
    for (let y = 0; y < wh; y += step) {
        const sy = hy - (y + step) * ratio;
        if (sy < 0) break;
        const t = y / wh;
        c.globalAlpha = 0.66 * Math.pow(1 - t, 1.15);
        c.drawImage(snap, 0, sy * dpr, snap.width, step * ratio * dpr, Math.sin(y * 0.55 + t * 9) * (0.6 + t * 5), hy + y, W, step);
    }
    const n = Math.round(W * wh / 2600);
    for (let i = 0; i < n; i++) {
        const t = Math.pow(r(), 1.7);
        c.globalAlpha = 0.04 + r() * 0.14;
        c.fillStyle = r() < 0.5 ? gl : '#cfe0ff';
        c.fillRect(r() * W, hy + 3 + t * (wh - 4), 6 + r() * 26 * (0.4 + t), 1);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#02030a'; c.fillRect(0, hy - 1, W, 2);
}

/* ---------- Land: Lichtermeer mit Straßenzügen ---------- */
function drawLand(c: CanvasRenderingContext2D, def: CityDef, W: number, H: number, hy: number, r: () => number): void {
    const gh = H - hy;
    if (gh <= 2) return;
    const haze = def.haze || '#27305a', cols = def.lightCols || WARM, dens = def.lights ?? 1;
    const g = c.createLinearGradient(0, hy, 0, H);
    g.addColorStop(0, mix(haze, '#000000', 0.72)); g.addColorStop(1, '#020308');
    c.fillStyle = g; c.fillRect(0, hy, W, gh);
    for (let i = -5; i <= 5; i++) {
        const off = i * W * 0.28 + (r() - 0.5) * W * 0.1;
        for (let j = 1; j <= 26; j++) {
            const t = Math.pow(j / 26, 2.1), x = W / 2 + off * (0.06 + t), y = hy + 2 + t * gh, s = 0.7 + t * 2.4;
            c.globalAlpha = 0.14; c.fillStyle = cols[0]; c.fillRect(x - s * 1.5, y - s * 1.5, s * 3, s * 3);
            c.globalAlpha = 0.75; c.fillRect(x - s / 2, y - s / 2, s, s);
        }
    }
    const n = Math.round(W * gh / 620 * dens);
    for (let i = 0; i < n; i++) {
        const t = Math.pow(r(), 1.6), s = 0.5 + t * 1.9, x = r() * W, y = hy + 2 + t * gh;
        c.fillStyle = cols[(r() * cols.length) | 0];
        c.globalAlpha = 0.1; c.fillRect(x - s * 1.5, y - s * 1.5, s * 3, s * 3);
        c.globalAlpha = 0.3 + r() * 0.6; c.fillRect(x - s / 2, y - s / 2, s, s);
    }
    c.globalAlpha = 1;
    c.fillStyle = '#02030a'; c.fillRect(0, hy - 1, W, 2);
}


/* ---------- Szene bauen ---------- */
interface Composed { bg: HTMLCanvasElement; front: HTMLCanvasElement; hy: number; k: number; ox: number; env: Env; def: CityDef }

function compose(city: City, W: number, H: number, dpr: number, thumb: boolean): Composed {
  const def = DEFS[city.id] ?? DEFS._default;
  const tall = def.tall ?? 300;
  const hy = Math.round(H * 0.8);
  let k = thumb ? Math.min(W / 1050, (hy * 0.92) / tall) : Math.max(W / 1320, H * 0.00062);
  k = Math.min(k, hy / (tall * 1.1));
  const ox = W / 2 - 800 * k;
  const env: Env = { L: -ox / k - 4, R: (W - ox) / k + 4, beacons: [], sparkles: [], beams: [], launch: [] };
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);

  const bg = document.createElement('canvas');
  bg.width = pw; bg.height = ph;
  const bc = bg.getContext('2d')!;
  bc.scale(dpr, dpr);
  drawSky(bc, city, def, W, H, hy, dpr, thumb);

  const front = document.createElement('canvas');
  front.width = pw; front.height = ph;
  const fc = front.getContext('2d')!;
  const design = () => fc.setTransform(k * dpr, 0, 0, -k * dpr, ox * dpr, hy * dpr);
  design();
  const S = kit(fc, city, def, env);
  def.build(S);
  const water = def.water !== false;
  if (water) S.lights(env.L, 1.4, env.R, 1.4, Math.round((env.R - env.L) / 15), '#ffd58a', 0.55, 0.75);
  fc.setTransform(dpr, 0, 0, dpr, 0, 0);
  const groundRng = mulberry(hash(city.id + ':ground'));
  if (water) drawWater(fc, front, def, W, H, hy, dpr, groundRng); else drawLand(fc, def, W, H, hy, groundRng);
  if (def.fg) { design(); def.fg(S); }
  fc.setTransform(1, 0, 0, 1, 0, 0);
  return { bg, front, hy, k, ox, env, def };
}

/** Baut die Szene für die Vollbild-Stadtansicht. */
export function buildScene(city: City, W: number, H: number, dpr: number): Scene {
  const { bg, front, hy, k, ox, env, def } = compose(city, W, H, dpr, false);
  const toPx = <P extends Point>(p: P): P => { p.x = ox + p.x * k; p.y = hy - p.y * k; return p; };
  env.beacons.forEach(toPx);
  env.sparkles.forEach(toPx);
  env.launch.forEach(toPx);
  env.beams.forEach(b => { toPx(b); b.len *= k; });
  return {
    bg, front, hy, k,
    water: def.water !== false,
    glow: def.glow ?? '#ffb15c',
    beacons: env.beacons, sparkles: env.sparkles, beams: env.beams, launch: env.launch,
  };
}

/** Rendert Himmel und Skyline als ein Vorschaubild. */
export function buildThumb(city: City, W: number, H: number, dpr: number): HTMLCanvasElement {
  const { bg, front } = compose(city, W, H, dpr, true);
  const c = bg.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(front, 0, 0);
  return bg;
}
