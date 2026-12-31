import { describe, expect, it } from 'vitest';
import { formatCountdown, getMidnightLongitude, getNyeStatus, getTimeParts } from './time';

describe('getTimeParts', () => {
  it('rechnet einen UTC-Zeitpunkt in die Ortszeit um', () => {
    const p = getTimeParts('Asia/Tokyo', new Date('2026-12-31T15:30:05Z'));
    expect(p).toEqual({ year: 2027, month: 1, day: 1, hour: 0, minute: 30, second: 5 });
  });
});

describe('getNyeStatus', () => {
  it('zählt vor Mitternacht bis zum neuen Jahr herunter', () => {
    const st = getNyeStatus('Europe/Berlin', new Date('2026-12-31T22:59:50Z')); // 23:59:50 MEZ
    expect(st.isCelebrating).toBe(false);
    expect(st.targetYear).toBe(2027);
    expect(st.diffSec).toBe(10);
    expect(st.countdownStr).toBe('00:00:10');
    expect(st.dateStr).toBe('31.12.2026');
  });

  it('feiert ab lokaler Mitternacht 24 Stunden lang', () => {
    const start = getNyeStatus('Europe/Berlin', new Date('2026-12-31T23:00:00Z'));
    expect(start.isCelebrating).toBe(true);
    expect(start.targetYear).toBe(2027);
    expect(start.countdownStr).toContain('2027');

    const late = getNyeStatus('Europe/Berlin', new Date('2027-01-01T22:00:00Z'));
    expect(late.isCelebrating).toBe(true);
  });

  it('zählt nach dem Kulanzfenster zum nächsten Jahr und nie negativ', () => {
    const st = getNyeStatus('Europe/Berlin', new Date('2027-01-15T12:00:00Z'));
    expect(st.isCelebrating).toBe(false);
    expect(st.targetYear).toBe(2028);
    expect(st.diffSec).toBeGreaterThan(0);
  });

  it('lässt Kiritimati vor Honolulu feiern', () => {
    const now = new Date('2026-12-31T10:30:00Z');
    expect(getNyeStatus('Pacific/Kiritimati', now).isCelebrating).toBe(true);
    expect(getNyeStatus('Pacific/Honolulu', now).isCelebrating).toBe(false);
  });
});

describe('formatCountdown', () => {
  it('zeigt Tage nur, wenn welche übrig sind', () => {
    expect(formatCountdown(3661)).toBe('01:01:01');
    expect(formatCountdown(86400 * 2 + 5)).toBe('2T 00:00:05');
  });
});

describe('getMidnightLongitude', () => {
  it('liegt um 00:00 UTC auf dem Nullmeridian und um 12:00 UTC an der Datumsgrenze', () => {
    expect(getMidnightLongitude(new Date('2026-06-01T00:00:00Z'))).toBe(0);
    expect(Math.abs(getMidnightLongitude(new Date('2026-06-01T12:00:00Z')))).toBe(180);
    expect(getMidnightLongitude(new Date('2026-06-01T18:00:00Z'))).toBe(90);
  });
});
