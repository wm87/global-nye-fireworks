/**
 * Feuerwerks-Show der Stadtansicht.
 *
 * Drei übereinanderliegende Canvas-Ebenen:
 *   1. Himmel (statisch)  2. Feuerwerk  3. Skyline, Wasser, Spiegelungen, Lichter
 * Das Feuerwerk steigt dadurch hinter der Skyline auf; Explosionen beleuchten die
 * Fassaden und spiegeln sich im Wasser.
 */
import type { City } from '../data/cities';
import { sound } from '../lib/sound';
import { buildScene, rgba, type Point, type Scene } from './skyline';

export type BurstType = 'peony' | 'double' | 'ring' | 'willow' | 'palm' | 'crackle' | 'glitter' | 'heart';

interface Rocket {
  x0: number; y0: number; tx: number; ty: number; x: number; y: number;
  t: number; dur: number; wob: number; color: string; type: BurstType; size: number;
}
interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; max: number; col: string;
  /** Größe, Schwerkraft, Luftwiderstand, Flackern, Knistern am Ende */
  s: number; g: number; d: number; tw: boolean; cr: boolean;
}
interface ParticleOpts { s?: number; g?: number; d?: number; tw?: boolean; cr?: boolean }
interface Flash { x: number; y: number; col: string; a: number; rad: number }
interface LaunchOpts { from?: Point; color?: string; type?: BurstType; size?: number }

const TAU = Math.PI * 2;
const MAX_PARTICLES = 5000;
const REFLECTION_RATIO = 1.45;
// Mehrfachnennungen = höhere Wahrscheinlichkeit
const BURSTS: BurstType[] = [
  'peony', 'peony', 'peony', 'peony', 'double', 'double', 'ring', 'willow', 'willow',
  'palm', 'crackle', 'crackle', 'glitter', 'heart', 'heart',
];
const pickFrom = <T,>(a: T[]): T => a[(Math.random() * a.length) | 0];

export class FireworkShow {
  private readonly bgCanvas: HTMLCanvasElement;
  private readonly fwCanvas: HTMLCanvasElement;
  private readonly frontCanvas: HTMLCanvasElement;
  private readonly bgCtx: CanvasRenderingContext2D;
  private readonly fwCtx: CanvasRenderingContext2D;
  private readonly frCtx: CanvasRenderingContext2D;

  private city: City | null = null;
  private scene: Scene | null = null;
  private vw = 0;
  private vh = 0;
  private dpr = 1;
  /** Skalierung der Effekte relativ zur Bildschirmgröße */
  private sc = 1;
  private raf = 0;
  private paused = false;
  private intense = false;
  private lastTs = 0;
  private clock = 0;
  /** Wird bei jedem Start/Stopp erhöht, damit verzögerte Abschüsse alter Shows verfallen */
  private token = 0;
  private launchAcc = 0;
  private nextLaunch = 500;
  private volleyAcc = 0;
  private nextVolley = 3200;
  private resizeTimer = 0;
  private readonly rockets: Rocket[] = [];
  private readonly parts: Particle[] = [];
  private readonly flashes: Flash[] = [];

  constructor(bg: HTMLCanvasElement, fw: HTMLCanvasElement, front: HTMLCanvasElement) {
    this.bgCanvas = bg;
    this.fwCanvas = fw;
    this.frontCanvas = front;
    const get = (cv: HTMLCanvasElement): CanvasRenderingContext2D => {
      const c = cv.getContext('2d');
      if (!c) throw new Error('2D-Canvas wird von diesem Browser nicht unterstützt.');
      return c;
    };
    this.bgCtx = get(bg);
    this.fwCtx = get(fw);
    this.frCtx = get(front);
  }

  /** Startet die Show für eine Stadt. */
  start(city: City): void {
    this.stop();
    this.city = city;
    this.token++;
    this.paused = false;
    this.lastTs = 0;
    this.clock = 0;
    this.launchAcc = 0;
    this.nextLaunch = 500;
    this.volleyAcc = 0;
    this.nextVolley = 3200;
    this.setup();
    window.addEventListener('resize', this.onResize);
    for (let i = 0; i < 5; i++) this.later(i * 170, () => this.launchRocket());
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.token++;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.resizeTimer);
    window.removeEventListener('resize', this.onResize);
    this.raf = 0;
    this.city = null;
    this.scene = null;
    this.rockets.length = 0;
    this.parts.length = 0;
    this.flashes.length = 0;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Dichtere Show, sobald in der Stadt das neue Jahr begonnen hat. */
  setIntense(intense: boolean): void {
    this.intense = intense;
  }

  /** Zündet eine Rakete zum angegebenen Punkt (Viewport-Koordinaten). */
  launchAt(clientX: number, clientY: number): void {
    if (!this.scene || this.paused) return;
    this.launchRocket(clientX, Math.min(clientY, this.scene.hy - 40), { size: 1 + Math.random() * 0.4 });
  }

  /** Großes Finale: Trommelfeuer, Salven, Herzen, Goldregen und Silberglitzer. */
  finale(): void {
    if (!this.scene) return;
    const { vw, vh } = this;
    for (let i = 0; i < 34; i++) this.later(i * 95, () => this.launchRocket(undefined, undefined, { size: 0.9 + Math.random() * 0.6 }));
    for (let i = 0; i < 4; i++) this.later(600 + i * 800, () => this.volley());
    [[0.32, 0.26], [0.68, 0.26], [0.5, 0.17]].forEach(([fx, fy], i) =>
      this.later(900 + i * 220, () => this.launchRocket(vw * fx, vh * fy, { type: 'heart', size: 1.5 })));
    for (let i = 0; i < 7; i++) {
      this.later(3400 + i * 60, () => this.launchRocket(vw * (0.1 + (0.8 * i) / 6), vh * (0.16 + Math.random() * 0.08), { type: 'willow', size: 1.5 }));
    }
    for (let i = 0; i < 5; i++) {
      this.later(4300 + i * 50, () => this.launchRocket(vw * (0.18 + (0.64 * i) / 4), vh * (0.12 + Math.random() * 0.06), { type: 'glitter', size: 1.6, color: '#ffffff' }));
    }
  }

  private later(ms: number, fn: () => void): void {
    const token = this.token;
    setTimeout(() => {
      if (token === this.token && this.scene) fn();
    }, ms);
  }

  private readonly onResize = (): void => {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => {
      if (!this.city) return;
      this.rockets.length = 0;
      this.parts.length = 0;
      this.setup();
    }, 150);
  };

  private setup(): void {
    if (!this.city) return;
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    // Auflösung begrenzen, damit auch 4K-Displays flüssig bleiben
    this.dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5e6 / (this.vw * this.vh))));
    this.sc = Math.max(0.55, Math.min(1.6, Math.min(this.vw, this.vh) / 820));
    for (const cv of [this.bgCanvas, this.fwCanvas, this.frontCanvas]) {
      cv.width = Math.round(this.vw * this.dpr);
      cv.height = Math.round(this.vh * this.dpr);
    }
    this.scene = buildScene(this.city, this.vw, this.vh, this.dpr);
    this.bgCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.bgCtx.drawImage(this.scene.bg, 0, 0);
    this.fwCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.frCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawFront(0);
  }

  private launchRocket(tx?: number, ty?: number, o: LaunchOpts = {}): void {
    const { scene, city, vw, vh, sc } = this;
    if (!scene || !city) return;
    let x0: number, y0: number;
    if (o.from) {
      // Abschuss direkt von einem Wahrzeichen
      x0 = o.from.x;
      y0 = o.from.y;
      tx ??= x0 + (Math.random() - 0.5) * 300 * sc;
      ty ??= Math.max(vh * 0.05, y0 - (70 + Math.random() * 190) * sc);
    } else {
      x0 = tx !== undefined ? tx + (Math.random() - 0.5) * vw * 0.1 : vw * (0.08 + Math.random() * 0.84);
      y0 = scene.hy + 4;
      tx ??= x0 + (Math.random() - 0.5) * vw * 0.14;
      ty ??= vh * (0.08 + Math.random() * 0.34);
    }
    ty = Math.min(ty, scene.hy - 40);
    const dist = Math.hypot(tx - x0, ty - y0);
    this.rockets.push({
      x0, y0, tx, ty, x: x0, y: y0, t: 0,
      dur: Math.min(1400, 420 + dist * 0.85),
      wob: Math.random() * TAU,
      color: o.color ?? pickFrom(city.colors),
      type: o.type ?? pickFrom(BURSTS),
      size: o.size ?? (o.from ? 0.5 + Math.random() * 0.25 : 0.8 + Math.random() * 0.5),
    });
  }

  private addPart(x: number, y: number, ang: number, spd: number, col: string, life: number, o: ParticleOpts = {}): void {
    if (this.parts.length >= MAX_PARTICLES) return;
    this.parts.push({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life, max: life, col,
      s: o.s ?? 2.2, g: o.g ?? 0.045, d: o.d ?? 0.968, tw: o.tw ?? false, cr: o.cr ?? false,
    });
  }

  private explode(x: number, y: number, color: string, type: BurstType, size: number): void {
    const { city, sc, vw, vh } = this;
    if (!city) return;
    const others = city.colors.filter(c => c !== color);
    const c2 = others.length ? pickFrom(others) : '#ffffff';
    const v = sc * size;
    const rnd = Math.random;
    const ps = 2.3 * Math.sqrt(sc) * (0.85 + size * 0.2);

    switch (type) {
      case 'ring': {
        const n = Math.round(64 * size), tilt = 0.35 + rnd() * 0.65, rot = rnd() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, px = Math.cos(a) * 5.4 * v, py = Math.sin(a) * 5.4 * v * tilt;
          this.addPart(x, y, Math.atan2(px * Math.sin(rot) + py * Math.cos(rot), px * Math.cos(rot) - py * Math.sin(rot)), Math.hypot(px, py), color, 1150, { s: ps });
        }
        for (let i = 0; i < n * 0.4; i++) this.addPart(x, y, rnd() * TAU, (0.5 + rnd() * 2) * v, c2, 900, { s: ps * 0.9 });
        break;
      }
      case 'willow': {
        const n = Math.round(115 * size);
        for (let i = 0; i < n; i++) {
          this.addPart(x, y, rnd() * TAU, (1.2 + rnd() * 4.4) * v, rnd() < 0.8 ? '#ffc56b' : '#fff1c9', 2100 + rnd() * 900, { s: ps * 0.9, g: 0.034, d: 0.982 });
        }
        break;
      }
      case 'palm': {
        const arms = 8 + ((rnd() * 4) | 0);
        for (let a = 0; a < arms; a++) {
          const ang = (a / arms) * TAU + (rnd() - 0.5) * 0.25;
          for (let j = 0; j < 15; j++) {
            this.addPart(x, y, ang + (rnd() - 0.5) * 0.07, (1.6 + j * 0.42) * v, j > 10 ? color : '#ffcf7a', 1500 + rnd() * 400, { s: ps * 1.1, g: 0.06, d: 0.972 });
          }
        }
        for (let i = 0; i < 26; i++) this.addPart(x, y, rnd() * TAU, rnd() * 1.6 * v, '#ffffff', 500, { s: ps * 0.8 });
        break;
      }
      case 'double': {
        const n = Math.round(95 * size);
        for (let i = 0; i < n; i++) this.addPart(x, y, (i / n) * TAU + rnd() * 0.08, (5.4 + rnd() * 0.7) * v, color, 1350 + rnd() * 300, { s: ps });
        for (let i = 0; i < n * 0.6; i++) this.addPart(x, y, rnd() * TAU, (2.4 + rnd() * 0.9) * v, c2, 1150 + rnd() * 300, { s: ps });
        break;
      }
      case 'crackle': {
        const n = Math.round(95 * size);
        for (let i = 0; i < n; i++) this.addPart(x, y, rnd() * TAU, (0.8 + Math.sqrt(rnd()) * 5) * v, color, 850 + rnd() * 450, { s: ps, cr: true });
        break;
      }
      case 'glitter': {
        const n = Math.round(110 * size);
        for (let i = 0; i < n; i++) {
          this.addPart(x, y, rnd() * TAU, (0.6 + Math.sqrt(rnd()) * 5.2) * v, rnd() < 0.6 ? '#ffffff' : color, 1700 + rnd() * 800, { s: ps * 0.9, g: 0.022, d: 0.955, tw: true });
        }
        break;
      }
      case 'heart': {
        // Parametrische Herzkurve
        const n = 96, k = (0.26 + rnd() * 0.06) * v, heart = rnd() < 0.5 ? '#fb7185' : '#f43f5e';
        for (let i = 0; i < n; i++) {
          const t = (i / n) * TAU;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          this.addPart(x, y, Math.atan2(hy, hx), Math.hypot(hx, hy) * k * (0.94 + rnd() * 0.12), rnd() < 0.78 ? heart : '#fef08a', 1700 + rnd() * 500, { s: ps * 1.1, g: 0.018, d: 0.978 });
        }
        break;
      }
      default: {
        const n = Math.round(125 * size);
        for (let i = 0; i < n; i++) {
          this.addPart(x, y, rnd() * TAU, (0.6 + Math.sqrt(rnd()) * 5.4) * v, rnd() < 0.78 ? color : c2, 1150 + rnd() * 500, { s: ps });
        }
      }
    }

    // Lichtblitz am Himmel + Beleuchtung der Skyline
    const ctx = this.fwCtx, fr = 150 * v;
    const g = ctx.createRadialGradient(x, y, 0, x, y, fr);
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.18, rgba(color, 0.42));
    g.addColorStop(1, rgba(color, 0));
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.fillRect(x - fr, y - fr, fr * 2, fr * 2);
    if (this.flashes.length < 5) {
      this.flashes.push({ x, y, col: color, a: Math.min(1, 0.2 + size * 0.5), rad: Math.max(vw, vh) * (0.22 + size * 0.22) });
    }
    sound.playBoom(Math.min(0.34, 0.11 + size * 0.14) * (0.8 + Math.random() * 0.4), (x / vw) * 2 - 1);
  }

  private volley(): void {
    const { scene, city, vw, vh, sc } = this;
    if (!scene || !city) return;
    const color = pickFrom(city.colors);
    if (scene.launch.length >= 2 && Math.random() < 0.55) {
      // Wahrzeichen-Salve: alle Abschusspunkte feuern symmetrisch
      scene.launch.forEach((p, i) => this.later(i * 70, () => {
        for (const sg of [-1, 1]) {
          this.launchRocket(p.x + sg * (70 + Math.random() * 90) * sc, p.y - (40 + Math.random() * 70) * sc, { from: p, color, type: 'peony', size: 0.5 });
        }
      }));
    } else {
      // Fächer über die ganze Breite
      const n = 7, type = pickFrom(BURSTS);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        this.later(i * 110, () => this.launchRocket(vw * (0.12 + 0.76 * t), vh * (0.2 - Math.sin(t * Math.PI) * 0.09), { color, type, size: 0.9 }));
      }
    }
  }

  private drawFront(dtMs: number): void {
    const scene = this.scene;
    if (!scene) return;
    const f = this.frCtx, { vw, vh, dpr, clock } = this, hy = scene.hy;
    f.globalCompositeOperation = 'source-over';
    f.globalAlpha = 1;
    f.clearRect(0, 0, vw, vh);
    f.drawImage(scene.front, 0, 0, vw, vh);

    // Explosionen beleuchten Fassaden und Wasser
    if (this.flashes.length) {
      f.globalCompositeOperation = 'source-atop';
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const fl = this.flashes[i];
        const g = f.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.rad);
        g.addColorStop(0, rgba(fl.col, 0.24 * fl.a));
        g.addColorStop(1, rgba(fl.col, 0));
        f.fillStyle = g;
        f.fillRect(fl.x - fl.rad, fl.y - fl.rad, fl.rad * 2, fl.rad * 2);
        fl.a -= dtMs / 520;
        if (fl.a <= 0) this.flashes.splice(i, 1);
      }
    }
    f.globalCompositeOperation = 'lighter';

    // Feuerwerk spiegelt sich im Wasser
    if (scene.water && vh - hy > 4) {
      const srcTop = Math.max(0, hy - (vh - hy) * REFLECTION_RATIO);
      f.save();
      f.beginPath();
      f.rect(0, hy, vw, vh - hy);
      f.clip();
      f.globalAlpha = 0.42;
      f.translate(0, hy + hy / REFLECTION_RATIO);
      f.scale(1, -1 / REFLECTION_RATIO);
      f.drawImage(this.fwCanvas, 0, srcTop * dpr, this.fwCanvas.width, (hy - srcTop) * dpr, 0, srcTop, vw, hy - srcTop);
      f.restore();
      // Glitzern auf den Wellen
      for (let i = 0; i < 16; i++) {
        const ph = clock * 0.0011 + i * 1.7, a = Math.sin(ph * 1.3 + i) * 0.16;
        if (a <= 0) continue;
        const hx = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1, hv = Math.abs(Math.sin(i * 311.7) * 43758.5453) % 1;
        f.globalAlpha = a;
        f.fillStyle = scene.glow;
        f.fillRect(hx * vw + Math.sin(ph) * 8, hy + 5 + Math.pow(hv, 1.5) * (vh - hy - 8), 14 + hx * 30, 1);
      }
    }

    // Suchscheinwerfer / Leuchtturm-Strahlen
    for (const b of scene.beams) {
      let ang = b.ang, len = b.len;
      if (b.rot) {
        const d = Math.cos(clock * 0.0006 * b.sp + b.ph);
        len *= Math.abs(d);
        ang = d > 0 ? 0.07 : Math.PI - 0.07;
        if (len < 6) continue;
      } else if (b.sweep) {
        ang += Math.sin(clock * 0.0005 * b.sp + b.ph) * b.sweep;
      }
      const ex = b.x + Math.cos(ang) * len, ey = b.y - Math.sin(ang) * len;
      const g = f.createLinearGradient(b.x, b.y, ex, ey);
      g.addColorStop(0, rgba(b.col, b.a ?? 0.35));
      g.addColorStop(1, rgba(b.col, 0));
      f.globalAlpha = 1;
      f.fillStyle = g;
      f.beginPath();
      f.moveTo(b.x, b.y);
      f.lineTo(b.x + Math.cos(ang - b.w) * len, b.y - Math.sin(ang - b.w) * len);
      f.lineTo(b.x + Math.cos(ang + b.w) * len, b.y - Math.sin(ang + b.w) * len);
      f.closePath();
      f.fill();
    }

    // Flugwarnlichter
    const br = Math.max(1.1, 1.5 * scene.k);
    for (const b of scene.beacons) {
      const a = Math.pow(0.5 + 0.5 * Math.sin(clock * 0.004 * b.sp + b.ph), 4);
      if (a < 0.03) continue;
      f.fillStyle = b.col;
      f.globalAlpha = a * 0.22;
      f.beginPath();
      f.arc(b.x, b.y, br * 3.6, 0, TAU);
      f.fill();
      f.globalAlpha = a;
      f.beginPath();
      f.arc(b.x, b.y, br, 0, TAU);
      f.fill();
    }

    // Funkeln (z. B. Eiffelturm)
    if (scene.sparkles.length) {
      f.fillStyle = '#ffffff';
      const n = Math.ceil(scene.sparkles.length / 7), s = Math.max(1.2, 1.5 * scene.k);
      for (let i = 0; i < n; i++) {
        const p = pickFrom(scene.sparkles);
        f.globalAlpha = 0.6 + Math.random() * 0.4;
        f.fillRect(p.x - s / 2, p.y - s / 2, s, s);
        f.globalAlpha = 0.25;
        f.fillRect(p.x - s * 1.5, p.y - s * 0.25, s * 3, s * 0.5);
        f.fillRect(p.x - s * 0.25, p.y - s * 1.5, s * 0.5, s * 3);
      }
    }
    f.globalAlpha = 1;
    f.globalCompositeOperation = 'source-over';
  }

  private readonly loop = (ts: number): void => {
    if (!this.city) return;
    this.raf = requestAnimationFrame(this.loop);
    const dtMs = this.lastTs ? Math.min(50, ts - this.lastTs) : 16.7;
    this.lastTs = ts;
    const scene = this.scene;
    if (this.paused || !scene) return;
    // Auf 60 fps normierter Zeitschritt: die Show läuft auf jedem Monitor gleich schnell
    const dt = dtMs / 16.667;
    const ctx = this.fwCtx, { vw, vh, sc, rockets, parts } = this, hy = scene.hy;
    this.clock += dtMs;

    // Nachleuchten: alte Pixel sanft ausblenden
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(0,0,0,${1 - Math.pow(0.8, dt)})`;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalCompositeOperation = 'lighter';

    // Automatische Show
    this.launchAcc += dtMs;
    if (this.launchAcc >= this.nextLaunch) {
      this.launchAcc = 0;
      this.nextLaunch = (this.intense ? 330 : 520) * (0.5 + Math.random());
      this.launchRocket();
      if (Math.random() < 0.3) this.launchRocket();
      if (scene.launch.length && Math.random() < 0.45) this.launchRocket(undefined, undefined, { from: pickFrom(scene.launch) });
    }
    this.volleyAcc += dtMs;
    if (this.volleyAcc >= this.nextVolley) {
      this.volleyAcc = 0;
      this.nextVolley = 5000 + Math.random() * 5000;
      this.volley();
    }

    // Raketen
    ctx.lineCap = 'round';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dtMs / r.dur;
      const t = Math.min(1, r.t), ease = 1 - Math.pow(1 - t, 2.2);
      const nx = r.x0 + (r.tx - r.x0) * t + Math.sin(t * 9 + r.wob) * 3 * (1 - t) * sc;
      const ny = r.y0 + (r.ty - r.y0) * ease;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#ffe2b0';
      ctx.lineWidth = 1.9 * Math.sqrt(sc);
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      r.x = nx;
      r.y = ny;
      if (Math.random() < 0.8) {
        this.addPart(nx, ny, Math.PI / 2 + (Math.random() - 0.5) * 0.7, Math.random() * 1.1, '#ffb866', 220 + Math.random() * 160, { s: 1.4, g: 0.03, d: 0.93 });
      }
      if (r.t >= 1) {
        this.explode(r.tx, r.ty, r.color, r.type, r.size);
        rockets[i] = rockets[rockets.length - 1];
        rockets.pop();
      }
    }

    // Partikel (Entfernen per Tausch mit dem letzten Element statt teurem splice)
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const drag = Math.pow(p.d, dt);
      p.vx *= drag;
      p.vy = p.vy * drag + p.g * sc * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dtMs;
      if (p.life <= 0 || p.y > hy + 8) {
        const crackles = p.cr && p.life <= 0 && Math.random() < 0.5;
        parts[i] = parts[parts.length - 1];
        parts.pop();
        if (crackles) {
          for (let k = 0; k < 3; k++) {
            this.addPart(p.x, p.y, Math.random() * TAU, (0.5 + Math.random() * 1.6) * sc, '#fff3c9', 160 + Math.random() * 200, { s: 1.5, tw: true, d: 0.9 });
          }
          sound.playCrackle(0.03, (p.x / vw) * 2 - 1);
        }
        continue;
      }
      const lf = p.life / p.max;
      let a = lf > 0.5 ? 1 : lf * 2;
      if (p.tw && Math.random() < 0.45) a *= 0.2;
      const s = p.s;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.col;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      if (lf > 0.78) {
        // weißglühender Kern direkt nach der Explosion
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = (lf - 0.78) * 4;
        ctx.fillRect(p.x - s / 4, p.y - s / 4, s / 2, s / 2);
      }
    }
    ctx.globalAlpha = 1;
    this.drawFront(dtMs);
  };
}
