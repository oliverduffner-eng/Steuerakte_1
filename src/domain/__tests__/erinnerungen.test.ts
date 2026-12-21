import { MAX_ERINNERUNGEN, planeErinnerungen } from '../erinnerungen';

const aus = { fristen: false, vorauszahlungen: false, belege: 'aus' as const, mitBerater: false };

describe('Erinnerungen planen', () => {
  it('alles aus: keine Erinnerung', () => {
    expect(planeErinnerungen('2026-12-21', 'BY', aus)).toEqual([]);
  });

  it('Abgabefrist 2026 (31.07.2027, Samstag → Montag 02.08.2027): 4 Wochen und 1 Woche vorher', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true }).filter((e) => e.id.startsWith('abgabe'));
    expect(l.map((e) => [e.id, e.datum, e.uhrzeit])).toEqual([
      ['abgabe-2026-28', '2027-07-05', '09:00'],
      ['abgabe-2026-7', '2027-07-26', '09:00'],
    ]);
    expect(l[1].text).toContain('02.08.2027');
    expect(l[1].titel).toBe('Steuererklärung 2026: noch eine Woche');
  });

  it('mit Steuerberater: Frist 2025 endet 28.02.2027 (Sonntag → 01.03.2027); 2026 (29.02.2028) liegt zu weit voraus', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true, mitBerater: true }).filter((e) => e.id.startsWith('abgabe'));
    expect(l.map((e) => [e.id, e.datum])).toEqual([['abgabe-2025-28', '2027-02-01'], ['abgabe-2025-7', '2027-02-22']]);
    expect(l[0].text).toContain('01.03.2027');
  });

  it('Vorauszahlungen: eine Woche vor dem 10.03./10.06./10.09./10.12. (SPEC §11)', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, vorauszahlungen: true });
    expect(l.map((e) => e.datum)).toEqual(['2027-03-03', '2027-06-03', '2027-09-03', '2027-12-03']);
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
    const l = planeErinnerungen('2027-07-05', 'BY', { ...aus, fristen: true }).filter((e) => e.id.startsWith('abgabe'));
    // 2026: 4-Wochen-Termin ist heute → entfällt; 2027 (Frist 31.07.2028) liegt im Planungszeitraum
    expect(l.map((e) => e.id)).toEqual(['abgabe-2026-7', 'abgabe-2027-28', 'abgabe-2027-7']);
  });

  it('freiwillige Erklärung 2022 (Frist 31.12.2026): Vorlauf vorbei → heute 18 Uhr, falls noch vor 18 Uhr, sonst morgen; nie nach Fristende', () => {
    const f = (heute: string, zeit?: string) =>
      planeErinnerungen(heute, 'BY', { ...aus, fristen: true }, zeit).filter((e) => e.id === 'freiwillig-2022').map((e) => [e.datum, e.uhrzeit]);
    expect(f('2026-12-21', '10:00')).toEqual([['2026-12-21', '18:00']]);
    expect(f('2026-12-21', '19:30')).toEqual([['2026-12-22', '18:00']]);
    expect(f('2026-12-30', '19:30')).toEqual([['2026-12-31', '18:00']]);
    expect(f('2026-12-31', '19:30')).toEqual([]);
    expect(planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true }, '10:00').find((e) => e.id === 'freiwillig-2022')?.text).toContain('31.12.2026');
  });
  it('freiwillige Erklärung 2022 endet 31.12.2026 → Nachhol-Termin; 2023 (31.12.2027) 8 Wochen vorher; Jahresende 01.12.2027', () => {
    const l = planeErinnerungen('2026-12-21', 'BY', { ...aus, fristen: true }).filter((e) => !e.id.startsWith('abgabe') && e.id !== 'freiwillig-2022');
    expect(l.map((e) => [e.id, e.datum])).toEqual([['freiwillig-2023', '2027-11-05'], ['jahresende-2027', '2027-12-01']]);
  });

  it('Datensicherung: 30 Tage nach der letzten, überfällig oder nie → heute 18 Uhr bzw. morgen', () => {
    const s = (letzte: string | null, zeit = '10:00') => planeErinnerungen('2026-12-21', 'BY', { ...aus, sicherung: true, letzteSicherung: letzte }, zeit).map((e) => e.datum);
    expect(s('2026-12-10')).toEqual(['2027-01-09']);
    // überfällig oder nie: heute 18 Uhr (erneutes Öffnen am selben Tag plant denselben Termin), nach 18 Uhr morgen
    expect(s('2026-10-01')).toEqual(['2026-12-21']);
    expect(s(null)).toEqual(['2026-12-21']);
    expect(s(null, '18:30')).toEqual(['2026-12-22']);
    // genau 30 Tage: Fälligkeitstag ist heute → heute 18 Uhr
    expect(s('2026-11-21')).toEqual(['2026-12-21']);
  });
});
