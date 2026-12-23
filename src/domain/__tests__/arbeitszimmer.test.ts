import { istMittelpunkt, monateOhneMittelpunkt, tageAusserhalb, pruefeArbeitszimmerAngaben, vergleicheArbeitszimmer, type ArbeitszimmerAngaben } from '../arbeitszimmer';

// Erfundenes Beispiel
const basis: ArbeitszimmerAngaben = {
  jahr: 2026,
  eigenerRaum: true,
  schwerpunkt: 'zuhause',
  mehrAlsHaelfteZuhause: true,
  von: '2026-01-01',
  bis: '2026-12-31',
  zimmerQm: 12,
  wohnungQm: 100,
  grundkostenJahrCent: 1200000, // 12.000 € Miete
  eigenerAnteilProzent: 10000,
  nutzungskostenJahrCent: 600000, // 6.000 € Energie, Wasser, Reinigung
  zimmerkostenCent: 0,
  homeofficeTage: 220,
  homeofficeTageUebrigeMonate: 0,
};

describe('Arbeitszimmer oder Homeoffice-Pauschale (E-79, E-80)', () => {
  it('Mittelpunkt: qualitativ zu Hause, oder gleichwertig mit mehr als der Hälfte der Zeit', () => {
    expect(istMittelpunkt('zuhause', false)).toBe(true);
    expect(istMittelpunkt('gleichwertig', true)).toBe(true);
    expect(istMittelpunkt('gleichwertig', false)).toBe(false);
    expect(istMittelpunkt('auswaerts', true)).toBe(false);
  });
  it('volle Monate ohne Mittelpunkt: ab 15.03. → 2, bis 10.10. → 2, ganzes Jahr → 0', () => {
    expect(monateOhneMittelpunkt(2026, '2026-03-15', '2026-12-31')).toBe(2);
    expect(monateOhneMittelpunkt(2026, '2026-01-01', '2026-10-10')).toBe(2);
    expect(monateOhneMittelpunkt(2026, '2026-01-01', '2026-12-31')).toBe(0);
  });
  it('ganzes Jahr: (12.000 + 6.000) × 12 % = 2.160 € schlagen Pauschale 1.260 € und Homeoffice 1.260 €', () => {
    const r = vergleicheArbeitszimmer(basis);
    expect(r.zulaessig).toBe(true);
    expect(r.homeofficeCent).toBe(126000); // 220 × 6 = 1.320, gedeckelt
    expect(r.pauschaleCent).toBe(126000);
    expect(r.tatsaechlichCent).toBe(216000);
    expect(r.arbeitszimmerArt).toBe('tatsaechlich');
    expect(r.empfehlung).toBe('arbeitszimmer');
    expect(r.mehrCent).toBe(90000);
  });
  it('Mittelpunkt ab 15.03.: Pauschale 10/12 = 1.050 €, Kosten taggenau 292/365 = 1.728 €', () => {
    const r = vergleicheArbeitszimmer({ ...basis, von: '2026-03-15', homeofficeTageUebrigeMonate: 30 });
    expect(r.pauschaleCent).toBe(105000);
    expect(r.tatsaechlichCent).toBe(172800); // 2.160 × 292/365
    expect(r.arbeitszimmerGesamtCent).toBe(172800 + 18000); // + 30 Tage × 6 € außerhalb
  });
  it('Ehegatten, gemeinsame Miete, Zimmer 60 % der Fläche: Miete nur bis zum eigenen Anteil 50 %, Energie nach Fläche voll', () => {
    const r = vergleicheArbeitszimmer({ ...basis, zimmerQm: 60, eigenerAnteilProzent: 5000 });
    // Miete: min(12.000 × 60 % = 7.200, 12.000 × 50 % = 6.000) = 6.000; Energie: 6.000 × 60 % = 3.600
    expect(r.tatsaechlichCent).toBe(960000);
    // Zimmer kleiner als der eigene Anteil: keine Begrenzung
    expect(vergleicheArbeitszimmer({ ...basis, eigenerAnteilProzent: 5000 }).tatsaechlichCent).toBe(216000);
  });
  it('kleines Zimmer, günstige Wohnung: Jahrespauschale 1.260 € statt 600 € tatsächlich; gleich hoch wie Homeoffice → Homeoffice', () => {
    const r = vergleicheArbeitszimmer({ ...basis, grundkostenJahrCent: 400000, nutzungskostenJahrCent: 200000, zimmerQm: 10 });
    expect(r.tatsaechlichCent).toBe(60000);
    expect(r.arbeitszimmerArt).toBe('pauschale');
    expect(r.empfehlung).toBe('homeoffice');
  });
  it('wenige Homeoffice-Tage: Pauschale 1.260 € schlägt 80 Tage × 6 € = 480 €', () => {
    const r = vergleicheArbeitszimmer({ ...basis, grundkostenJahrCent: 0, nutzungskostenJahrCent: 0, homeofficeTage: 80 });
    expect(r.homeofficeCent).toBe(48000);
    expect(r.empfehlung).toBe('arbeitszimmer');
    expect(r.mehrCent).toBe(78000);
  });
  it('gleichwertig und mehr als die Hälfte zu Hause: zulässig; Zimmerkosten 500 € kommen dazu; Rundung auf Cent', () => {
    const r = vergleicheArbeitszimmer({ ...basis, schwerpunkt: 'gleichwertig', zimmerQm: 11, wohnungQm: 97, grundkostenJahrCent: 1500000, nutzungskostenJahrCent: 0, zimmerkostenCent: 50000 });
    expect(r.tatsaechlichCent).toBe(170103 + 50000); // 15.000 × 11/97 = 1.701,03 €
    expect(vergleicheArbeitszimmer({ ...basis, schwerpunkt: 'gleichwertig', mehrAlsHaelfteZuhause: false }).zulaessig).toBe(false);
  });
  it('Arbeitsecke oder kein Mittelpunkt: unzulässig, Empfehlung Homeoffice, Gründe genannt', () => {
    const r = vergleicheArbeitszimmer({ ...basis, eigenerRaum: false, schwerpunkt: 'auswaerts' });
    expect(r.zulaessig).toBe(false);
    expect(r.gruende).toHaveLength(2);
    expect(r.arbeitszimmerGesamtCent).toBe(0);
    expect(r.empfehlung).toBe('homeoffice');
  });
  it('Wohnung gehört allein dem Partner (0 %): nur Nebenkosten nach Fläche (720 €) → Jahrespauschale besser', () => {
    const r = vergleicheArbeitszimmer({ ...basis, eigenerAnteilProzent: 0, homeofficeTage: 100 });
    expect(r.tatsaechlichCent).toBe(72000);
    expect(r.arbeitszimmerArt).toBe('pauschale');
    expect(r.arbeitszimmerGesamtCent).toBe(126000);
  });
  it('Grenze eigener Anteil greift und Zimmerkosten 300 € kommen dazu', () => {
    const r = vergleicheArbeitszimmer({ ...basis, zimmerQm: 60, eigenerAnteilProzent: 5000, zimmerkostenCent: 30000 });
    expect(r.tatsaechlichCent).toBe(960000 + 30000);
  });
  it('Jahrespauschale ab 15.03.: keine Tagespauschale für die 14 Märztage; 30 Tage außerhalb → nur 16 × 6 €', () => {
    expect(tageAusserhalb(2026, '2026-03-15', '2026-12-31')).toEqual({ gesamt: 73, angebrochen: 14 });
    const r = vergleicheArbeitszimmer({ ...basis, von: '2026-03-15', grundkostenJahrCent: 0, nutzungskostenJahrCent: 0, homeofficeTage: 100, homeofficeTageUebrigeMonate: 30 });
    expect(r.arbeitszimmerArt).toBe('pauschale');
    expect(r.arbeitszimmerGesamtCent).toBe(105000 + 9600);
  });
  it('Schaltjahr 2028: 2 volle Monate und 60 Tage (mit 29.02.) außerhalb; Pauschale ab 01.03. = 10/12', () => {
    const r = vergleicheArbeitszimmer({ ...basis, jahr: 2027, von: '2027-03-01', bis: '2027-12-31' });
    expect(r.pauschaleCent).toBe(105000);
    expect(monateOhneMittelpunkt(2028, '2028-03-01', '2028-12-31')).toBe(2);
    expect(tageAusserhalb(2028, '2028-03-01', '2028-12-31')).toEqual({ gesamt: 60, angebrochen: 0 });
  });
  it('Pauschale allein höher, aber tatsächliche Kosten gewinnen wegen der Tage außerhalb (ab 15.03., 30 Tage außerhalb)', () => {
    // tatsächlich: (Miete 6.250 €) × 12 % × 292/365 = 600 €; Pauschale 1.050 €
    const r = vergleicheArbeitszimmer({ ...basis, von: '2026-03-15', grundkostenJahrCent: 625000, nutzungskostenJahrCent: 0, homeofficeTage: 100, homeofficeTageUebrigeMonate: 30 });
    expect(r.tatsaechlichCent).toBe(60000);
    // Pauschale + 16 Tage = 1.146 €; tatsächlich + 30 Tage = 780 € → Pauschale
    expect([r.arbeitszimmerArt, r.arbeitszimmerGesamtCent]).toEqual(['pauschale', 114600]);
    // tatsächlich 1.000 €: 1.000 + 180 = 1.180 € > 1.146 € → tatsächlich, obwohl Pauschale allein höher
    const t = vergleicheArbeitszimmer({ ...basis, von: '2026-03-15', grundkostenJahrCent: 1041667, nutzungskostenJahrCent: 0, homeofficeTage: 100, homeofficeTageUebrigeMonate: 30 });
    expect(t.tatsaechlichCent).toBe(100000);
    expect(t.pauschaleCent).toBeGreaterThan(t.tatsaechlichCent);
    expect([t.arbeitszimmerArt, t.arbeitszimmerGesamtCent]).toEqual(['tatsaechlich', 118000]);
    expect(t.rechenweg.join('\n')).toContain('30 Tage = 180,00 €');
  });
  it('Eingabefehler werden gemeldet', () => {
    expect(pruefeArbeitszimmerAngaben({ ...basis, von: '2025-12-01', zimmerQm: 120 })).toHaveLength(2);
    expect(pruefeArbeitszimmerAngaben({ ...basis, von: '2026-06-01', bis: '2026-05-01' })).toHaveLength(1);
    expect(pruefeArbeitszimmerAngaben({ ...basis, eigenerAnteilProzent: 10001 })).toHaveLength(1);
    // bis 10.10.: nur 82 Tage außerhalb
    expect(pruefeArbeitszimmerAngaben({ ...basis, bis: '2026-10-10', homeofficeTageUebrigeMonate: 100 })).toHaveLength(1);
    expect(pruefeArbeitszimmerAngaben({ ...basis, homeofficeTageUebrigeMonate: 300 })).toHaveLength(1);
    expect(() => vergleicheArbeitszimmer({ ...basis, bis: '2026-13-01' })).toThrow(/Zeitraum/);
  });
});
