import { MAX_ERINNERUNGEN, planeErinnerungen } from '../erinnerungen';

const aus = { fristen: false, vorauszahlungen: false, belege: 'aus' as const, mitBerater: false };

describe('Erinnerungen planen', () => {
  it('alles aus: keine Erinnerung', () => {
    expect(planeErinnerungen('2026-12-21', 'BY', aus)).toEqual([]);
  });

  it('Abgabefrist 2026 (31.07.2027, Samstag → Montag 02.08.2027): 4 Wochen und 1 Woche vorher', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true });
    expect(l.map((e) => [e.id, e.datum, e.uhrzeit])).toEqual([
      ['abgabe-2026-28', '2027-07-05', '09:00'],
      ['abgabe-2026-7', '2027-07-26', '09:00'],
    ]);
    expect(l[1].text).toContain('02.08.2027');
    expect(l[1].titel).toBe('Steuererklärung 2026: noch eine Woche');
  });

  it('mit Steuerberater: Frist 2025 endet 28.02.2027 (Sonntag → 01.03.2027); 2026 (29.02.2028) liegt zu weit voraus', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true, mitBerater: true });
    expect(l.map((e) => [e.id, e.datum])).toEqual([['abgabe-2025-28', '2027-02-01'], ['abgabe-2025-7', '2027-02-22']]);
    expect(l[0].text).toContain('01.03.2027');
  });

  it('Vorauszahlungen: 3 Tage vor dem 10.03./10.06./10.09./10.12. (verschoben auf Werktag)', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, vorauszahlungen: true });
    expect(l.map((e) => e.datum)).toEqual(['2027-03-07', '2027-06-07', '2027-09-07', '2027-12-07']);
    expect(l[0].text).toContain('10.03.2027');
  });

  it('Belege monatlich am 1. um 18 Uhr, wöchentlich sonntags; höchstens MAX_ERINNERUNGEN', () => {
    const m = planeErinnerungen('2026-12-21', 'BY', { ...aus, belege: 'monatlich' });
    expect(m[0]).toMatchObject({ datum: '2027-01-01', uhrzeit: '18:00' });
    expect(m).toHaveLength(13);
    const w = planeErinnerungen('2026-12-21', 'BY', { ...aus, belege: 'woechentlich' });
    expect(w[0].datum).toBe('2026-12-27');
    expect(w).toHaveLength(MAX_ERINNERUNGEN);
    expect(w.every((e, i) => i === 0 || e.datum > w[i - 1].datum)).toBe(true);
  });

  it('nie für heute oder die Vergangenheit', () => {
    const l = planeErinnerungen('2027-07-05', 'BY', { ...aus, fristen: true });
    // 2026: 4-Wochen-Termin ist heute → entfällt; 2027 (Frist 31.07.2028) liegt im Planungszeitraum
    expect(l.map((e) => e.id)).toEqual(['abgabe-2026-7', 'abgabe-2027-28', 'abgabe-2027-7']);
  });
});
