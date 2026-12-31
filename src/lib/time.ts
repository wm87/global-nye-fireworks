/** Zeitzonen- und Silvester-Logik. Alles rein rechnerisch, ohne DOM. */

export interface TimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface NyeStatus {
  /** Ortszeit als HH:MM:SS */
  timeStr: string;
  /** Ortsdatum als TT.MM.JJJJ */
  dateStr: string;
  /** Das Jahr, das gefeiert wird bzw. auf das der Countdown läuft */
  targetYear: number;
  /** Sekunden bis Mitternacht; negativ, solange gefeiert wird */
  diffSec: number;
  isCelebrating: boolean;
  countdownStr: string;
}

/** Kulanzfenster nach lokaler Mitternacht, in dem weiterhin „Frohes neues Jahr“ gilt. */
export const NYE_GRACE_SEC = 86400;

const formatters = new Map<string, Intl.DateTimeFormat>();
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Zerlegt einen Zeitpunkt in die Wanduhr-Bestandteile einer IANA-Zeitzone. */
export function getTimeParts(tz: string, date: Date = new Date()): TimeParts {
  let fmt = formatters.get(tz);
  if (!fmt) {
    // Das Anlegen eines Formatters ist teuer, daher einmal pro Zeitzone cachen
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(tz, fmt);
  }
  const parts: TimeParts = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const p of fmt.formatToParts(date)) {
    if (p.type in parts) parts[p.type as keyof TimeParts] = parseInt(p.value, 10);
  }
  if (parts.hour === 24) parts.hour = 0;
  return parts;
}

export function formatCountdown(diffSec: number): string {
  const days = Math.floor(diffSec / 86400);
  const hms = `${pad2(Math.floor((diffSec % 86400) / 3600))}:${pad2(Math.floor((diffSec % 3600) / 60))}:${pad2(diffSec % 60)}`;
  return days > 0 ? `${days}T ${hms}` : hms;
}

/** Silvester-Status einer Zeitzone: Ortszeit, Countdown und ob gerade gefeiert wird. */
export function getNyeStatus(tz: string, now: Date = new Date()): NyeStatus {
  const p = getTimeParts(tz, now);
  const timeStr = `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  const dateStr = `${pad2(p.day)}.${pad2(p.month)}.${p.year}`;

  // Ortszeit als „UTC“ behandeln, damit sich Differenzen ohne Zeitzonen-Rechnung bilden lassen
  const localNow = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const sinceNewYear = Math.floor((localNow - Date.UTC(p.year, 0, 1)) / 1000);
  const isCelebrating = sinceNewYear >= 0 && sinceNewYear <= NYE_GRACE_SEC;

  if (isCelebrating) {
    return { timeStr, dateStr, targetYear: p.year, diffSec: -sinceNewYear, isCelebrating, countdownStr: `🎉 FROHES ${p.year}!` };
  }
  const targetYear = p.year + 1;
  const diffSec = Math.floor((Date.UTC(targetYear, 0, 1) - localNow) / 1000);
  return { timeStr, dateStr, targetYear, diffSec, isCelebrating, countdownStr: formatCountdown(diffSec) };
}

/** Jahreszahl für Kopfzeile und Globus (bezogen auf Mitteleuropa). */
export function getPrimaryTargetYear(now: Date = new Date()): number {
  return getNyeStatus('Europe/Berlin', now).targetYear;
}

/** Längengrad, auf dem gerade (Sonnenzeit) Mitternacht ist. */
export function getMidnightLongitude(now: Date = new Date()): number {
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  const lon = (24 - utcHours) * 15;
  return lon > 180 ? lon - 360 : lon;
}
