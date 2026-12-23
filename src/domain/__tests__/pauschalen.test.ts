import { buerotageSchaetzen, entfernungspauschale, homeofficePauschale, rechenhilfeStart } from '../pauschalen';

describe('Entfernungspauschale', () => {
  it('2026: 25 km × 132 Tage × 0,38 € = 1.254,00 €', () => {
    const e = entfernungspauschale(2026, 25, 132, true);
    expect(e.betragCent).toBe(125400);
    expect(e.gekappt).toBe(false);
    expect(e.beschreibung).toBe('Pendlerpauschale 25 km × 132 Tage');
    expect(e.rechenweg).toBe('132 Tage × 25 km × 0,38 € = 1.254,00 €');
  });
  it('2025: 25 km × 220 Tage = 220 × (20 × 0,30 + 5 × 0,38) = 1.738,00 €', () => {
    const e = entfernungspauschale(2025, 25, 220, true);
    expect(e.betragCent).toBe(220 * (600 + 190));
    expect(e.betragCent).toBe(173800);
    expect(e.rechenweg).toBe('220 Tage × (20 km × 0,30 € + 5 km × 0,38 €) = 1.738,00 €');
  });
  it('2024: bis 20 km nur 0,30 €', () => {
    expect(entfernungspauschale(2024, 20, 100, false).betragCent).toBe(60000);
  });
  it('2023: 21 km → 20 × 0,30 + 1 × 0,38 = 6,38 € je Tag', () => {
    expect(entfernungspauschale(2023, 21, 1, true).betragCent).toBe(638);
  });
  it('ohne eigenen Pkw höchstens 4.500 €', () => {
    // 2026: 80 km × 220 Tage × 0,38 = 6.688,00 €
    const ohne = entfernungspauschale(2026, 80, 220, false);
    expect(ohne.ungekapptCent).toBe(668800);
    expect(ohne.betragCent).toBe(450000);
    expect(ohne.gekappt).toBe(true);
    const mit = entfernungspauschale(2026, 80, 220, true);
    expect(mit.betragCent).toBe(668800);
    expect(mit.gekappt).toBe(false);
  });
  it('genau 4.500,00 € ohne Pkw ist nicht gekappt', () => {
    // 2023: 70 km = 20 × 0,30 + 50 × 0,38 = 25,00 € je Tag × 180 Tage = 4.500,00 €
    expect(entfernungspauschale(2023, 70, 180, false)).toMatchObject({ betragCent: 450000, gekappt: false });
    expect(entfernungspauschale(2023, 70, 181, false)).toMatchObject({ betragCent: 450000, gekappt: true });
  });
  it('Rechenweg bei Deckelung', () => {
    expect(entfernungspauschale(2026, 80, 220, false).rechenweg).toBe(
      '220 Tage × 80 km × 0,38 € = 6.688,00 €, begrenzt auf 4.500,00 € (ohne eigenen Pkw)',
    );
  });
  it('2026 über 20 km: einheitlicher Rechenweg ohne Staffel', () => {
    expect(entfernungspauschale(2026, 45, 10, true).rechenweg).toBe('10 Tage × 45 km × 0,38 € = 171,00 €');
  });
  it('Grenzwerte 366 Tage und 1000 km', () => {
    expect(entfernungspauschale(2026, 1000, 366, true).betragCent).toBe(1000 * 38 * 366);
    expect(() => entfernungspauschale(2026, 1001, 1, true)).toThrow();
  });
  it('2027 wie 2026', () => {
    expect(entfernungspauschale(2027, 10, 10, true).betragCent).toBe(3800);
  });
  it('nur volle Kilometer, plausible Tage', () => {
    expect(() => entfernungspauschale(2026, 12.5, 100, true)).toThrow(/volle Kilometer/);
    expect(() => entfernungspauschale(2026, 0, 100, true)).toThrow();
    expect(() => entfernungspauschale(2026, 10, 0, true)).toThrow();
    expect(() => entfernungspauschale(2026, 10, 367, true)).toThrow();
    expect(() => entfernungspauschale(2022, 10, 10, true)).toThrow();
  });
});

describe('Homeoffice-Pauschale', () => {
  it('100 Tage × 6 € = 600,00 €', () => {
    const h = homeofficePauschale(2026, 100);
    expect(h.betragCent).toBe(60000);
    expect(h.rechenweg).toBe('100 Tage × 6,00 € = 600,00 €');
  });
  it('210 Tage = 1.260 € (genau Höchstbetrag)', () => {
    expect(homeofficePauschale(2025, 210)).toMatchObject({ betragCent: 126000, gekappt: false });
  });
  it('230 Tage → begrenzt auf 1.260 €', () => {
    expect(homeofficePauschale(2024, 230)).toMatchObject({ betragCent: 126000, gekappt: true });
  });
  it('ungültige Tage', () => {
    expect(() => homeofficePauschale(2026, 0)).toThrow();
    expect(() => homeofficePauschale(2026, 1.5)).toThrow();
  });
});

describe('Pendlerpauschale direkt beim Erfassen (Olis Beispiel: 230 Tage × km × Satz)', () => {
  it('2026: 230 Tage × 25 km × 0,38 € = 2.185,00 €', () => {
    const e = entfernungspauschale(2026, 25, 230, true);
    expect(e.betragCent).toBe(230 * 25 * 38);
    expect(e.betragCent).toBe(218500);
    expect(e.beschreibung).toBe('Pendlerpauschale 25 km × 230 Tage');
  });
  it('2025: 230 Tage × (20 km × 0,30 € + 5 km × 0,38 €) = 1.817,00 €', () => {
    expect(entfernungspauschale(2025, 25, 230, true).betragCent).toBe(230 * (20 * 30 + 5 * 38));
  });
  it('liest km und Tage aus der erzeugten Beschreibung zurück', () => {
    expect(rechenhilfeStart('Pendlerpauschale 25 km × 230 Tage')).toEqual({ km: '25', tage: '230', mitPkw: true });
    expect(rechenhilfeStart('Pendlerpauschale 60 km × 230 Tage (ohne Pkw)')).toEqual({ km: '60', tage: '230', mitPkw: false });
    expect(rechenhilfeStart('Homeoffice-Pauschale 88 Tage')).toEqual({ km: '', tage: '88', mitPkw: true });
    expect(rechenhilfeStart('Fahrten zur Arbeit')).toEqual({ km: '', tage: '', mitPkw: true });
    expect(rechenhilfeStart('Notiz: Pendlerpauschale 25 km × 230 Tage geschätzt')).toEqual({ km: '', tage: '', mitPkw: true });
  });
  it('ohne Pkw: Beschreibung hält die Begrenzung fest, damit sie beim Bearbeiten erhalten bleibt', () => {
    const e = entfernungspauschale(2026, 60, 230, false);
    expect(e.betragCent).toBe(450000); // 230 × 60 × 0,38 € = 5.244 €, begrenzt auf 4.500 €
    expect(e.beschreibung).toBe('Pendlerpauschale 60 km × 230 Tage (ohne Pkw)');
    expect(rechenhilfeStart(e.beschreibung).mitPkw).toBe(false);
  });
});

describe('Bürotage vereinfacht (Urlaub und Krankheit nur als Anzahl)', () => {
  it('Bayern 2026: 261 Werktage Mo–Fr − 9 Feiertage an Werktagen = 252; − 30 Urlaub − 5 Krankheit = 217', () => {
    const e = buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 30, krankheit: 5 });
    expect(e.werktage).toBe(252);
    expect(e.tage).toBe(217);
    expect(e.rechenweg).toBe('252 Arbeitstage 2026 − 30 Urlaub − 5 Krankheit = 217 Tage');
  });
  it('3 Bürotage je Woche: 252 × 3/5 = 151,2 → 151; Urlaub/Krankheit in eigenen Bürotagen: 151 − 18 − 3 = 130 Tage', () => {
    const e = buerotageSchaetzen(2026, 'BY', { tageProWoche: 3, urlaub: 18, krankheit: 3 });
    expect(e.tage).toBe(130);
    expect(e.rechenweg).toBe('252 Arbeitstage 2026 × 3/5 = 151 Bürotage − 18 Urlaub − 3 Krankheit = 130 Tage');
  });
  it('anderes Bundesland: NW 2026 hat 253 Arbeitstage (ein Feiertag weniger als BY); 2 Tage je Woche: 253 × 2/5 = 101,2 → 101', () => {
    expect(buerotageSchaetzen(2026, 'NW', { tageProWoche: 5, urlaub: 0, krankheit: 0 }).werktage).toBe(253);
    expect(buerotageSchaetzen(2026, 'NW', { tageProWoche: 2, urlaub: 0, krankheit: 0 }).tage).toBe(101);
  });
  it('Zeitraum: nur 01.07.–31.12.2026 in BY (Olis Beispiel: Krankheit 7, Urlaub 15)', () => {
    // 2. Halbjahr 2026 BY: 132 Mo–Fr minus Feiertage 03.10. (Sa, zählt nicht), 15.08. (Sa), 01.11. (So), 25./26.12. (Fr/Sa) → 131
    const e = buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 15, krankheit: 7, von: '2026-07-01', bis: '2026-12-31' });
    expect(e.werktage).toBe(131);
    expect(e.tage).toBe(109);
    expect(e.rechenweg).toBe('131 Arbeitstage 01.07.–31.12.2026 − 15 Urlaub − 7 Krankheit = 109 Tage');
  });
  it('Zeitraum ungültig: anderes Jahr oder Ende vor Beginn', () => {
    expect(() => buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2025-12-01', bis: '2026-12-31' })).toThrow(/im Jahr 2026/);
    expect(() => buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2026-08-01', bis: '2026-07-31' })).toThrow(/vor seinem Beginn/);
  });
  it('Zeitraum mit Teilzeit: 01.07.–31.12.2026 BY, 3 Tage je Woche: 131 × 3/5 = 78,6 → 79 − 9 − 2 = 68', () => {
    const e = buerotageSchaetzen(2026, 'BY', { tageProWoche: 3, urlaub: 9, krankheit: 2, von: '2026-07-01', bis: '2026-12-31' });
    expect(e.tage).toBe(68);
    expect(e.rechenweg).toBe('131 Arbeitstage 01.07.–31.12.2026 × 3/5 = 79 Bürotage − 9 Urlaub − 2 Krankheit = 68 Tage');
  });
  it('ein Tag: Mittwoch 01.07.2026 = 1 Arbeitstag; Feiertag 25.12.2026 allein = 0', () => {
    expect(buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2026-07-01', bis: '2026-07-01' }).rechenweg).toBe('1 Arbeitstag 01.07.–01.07.2026 − 0 Urlaub − 0 Krankheit = 1 Tag');
    expect(buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2026-12-25', bis: '2026-12-25' }).tage).toBe(0);
    // 1 Arbeitstag × 3/5 = 0,6 → 1 Bürotag (Einzahl)
    expect(buerotageSchaetzen(2026, 'BY', { tageProWoche: 3, urlaub: 0, krankheit: 0, von: '2026-07-01', bis: '2026-07-01' }).rechenweg).toBe('1 Arbeitstag 01.07.–01.07.2026 × 3/5 = 1 Bürotag − 0 Urlaub − 0 Krankheit = 1 Tag');
  });
  it('ungültiges Datum 30.02. wird abgelehnt; Schaltjahr 2028 zählt den 29.02. (Dienstag)', () => {
    expect(() => buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2026-02-30', bis: '2026-03-01' })).toThrow(/gültige Daten/);
    expect(buerotageSchaetzen(2028, 'BY', { tageProWoche: 5, urlaub: 0, krankheit: 0, von: '2028-02-29', bis: '2028-02-29' }).tage).toBe(1);
  });
  it('ungültige Eingaben werden abgelehnt', () => {
    expect(() => buerotageSchaetzen(2026, 'BY', { tageProWoche: 6, urlaub: 0, krankheit: 0 })).toThrow();
    expect(() => buerotageSchaetzen(2026, 'BY', { tageProWoche: 5, urlaub: 300, krankheit: 0 })).toThrow();
  });
});
