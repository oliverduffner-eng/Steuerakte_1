import {
  monatsRaster,
  naechsterMonat,
  formatDeutschesDatum,
  heuteIso,
  istGueltigesIsoDatum,
  parseDeutschesDatum,
  steuerjahrAusDatum,
  vortag,
} from '../datum';

describe('Datum', () => {
  it.each([
    ['2026-12-31', true],
    ['2024-02-29', true],
    ['2025-02-29', false],
    ['2026-13-01', false],
    ['2026-04-31', false],
    ['26-01-01', false],
    ['2026-1-1', false],
  ])('istGueltigesIsoDatum(%s) = %p', (d, ok) => expect(istGueltigesIsoDatum(d)).toBe(ok));

  it('Steuerjahr aus Datum', () => {
    expect(steuerjahrAusDatum('2027-01-05')).toBe(2027);
    expect(() => steuerjahrAusDatum('2027-02-30')).toThrow();
  });

  it.each([
    ['05.03.2026', '2026-03-05'],
    ['5.3.2026', '2026-03-05'],
    ['31.12.26', '2026-12-31'],
    ['29.02.2024', '2024-02-29'],
  ])('parseDeutschesDatum(%s) = %s', (e, iso) => expect(parseDeutschesDatum(e)).toBe(iso));

  it.each(['29.02.2025', '32.01.2026', '2026-01-01', '1.1', ''])('ungültig: %p', (e) =>
    expect(parseDeutschesDatum(e)).toBeNull(),
  );

  it('formatDeutschesDatum', () => expect(formatDeutschesDatum('2026-03-05')).toBe('05.03.2026'));

  it('heuteIso nutzt die Ortszeit', () => {
    expect(heuteIso(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(heuteIso(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('vortag', () => {
    expect(vortag('2026-01-01')).toBe('2025-12-31');
    expect(vortag('2024-03-01')).toBe('2024-02-29');
  });
});

describe('Kalender', () => {
  it('Dezember 2026 beginnt am Dienstag, 5 Wochen', () => {
    const r = monatsRaster(2026, 12);
    expect(r[0]).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(r).toHaveLength(5);
    expect(r[4]).toEqual([28, 29, 30, 31, null, null, null]);
  });
  it('Februar 2027 (Montag, 28 Tage) genau 4 Wochen; Februar 2028 hat 29 Tage', () => {
    expect(monatsRaster(2027, 2)).toHaveLength(4);
    expect(monatsRaster(2027, 2)[0][0]).toBe(1);
    expect(monatsRaster(2028, 2).flat().filter((x) => x !== null)).toHaveLength(29);
  });
  it('Monat blättern über den Jahreswechsel', () => {
    expect(naechsterMonat(2026, 12, 1)).toEqual({ jahr: 2027, monat: 1 });
    expect(naechsterMonat(2027, 1, -1)).toEqual({ jahr: 2026, monat: 12 });
    expect(naechsterMonat(2026, 5, 1)).toEqual({ jahr: 2026, monat: 6 });
  });
});
