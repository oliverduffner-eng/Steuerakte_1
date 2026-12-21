import { jahreswerte, jahreswerteAnzeige, UNTERSTUETZTE_JAHRE } from '../jahreswerte';

describe('Jahreswerte (SPEC 8.1)', () => {
  it('Werte laut SPEC 8.1', () => {
    expect(jahreswerte(2023).grundfreibetragCent.wert).toBe(1090800);
    expect(jahreswerte(2026).grundfreibetragCent.wert).toBe(1234800);
    expect(jahreswerte(2027).grundfreibetragCent).toMatchObject({ wert: 1256400, status: 'entwurf' });
    expect(jahreswerte(2026).soliFreigrenzeCent.wert).toBe(2035000);
    expect(jahreswerte(2027).soliFreigrenzeCent.wert).toBeNull();
    expect(jahreswerte(2024).kinderbetreuung.wert).toEqual({ satzProzent: 6667, hoechstbetragCent: 400000 });
    expect(jahreswerte(2025).kinderbetreuung.wert).toEqual({ satzProzent: 8000, hoechstbetragCent: 480000 });
    expect(jahreswerte(2027).handwerker35a).toMatchObject({ wert: { satzProzent: 1500, hoechstbetragCent: 90000 }, status: 'entwurf' });
    expect(jahreswerte(2026).handwerker35a.wert).toEqual({ satzProzent: 2000, hoechstbetragCent: 120000 });
    // 2027: 1.800 € zuzüglich Zulage (Altersvorsorgereformgesetz, E-66); SPEC 8.1 nannte 2.340 € = 1.800 + 540 Grundzulage
    expect(jahreswerte(2027).altersvorsorgeHoechstbetrag10aCent.wert).toBe(180000);
    expect(jahreswerte(2026).altersvorsorgedepot.wert).toBeNull();
    expect(jahreswerte(2026).kontofuehrungCent.wert).toBe(1600);
    expect(jahreswerte(2026).gwgGrenzeNettoCent.wert).toBe(80000);
  });
  it('nicht in SPEC 8.1: Status ungeprüft', () => {
    expect(jahreswerte(2026).telefonPauschal.status).toBe('ungeprueft');
    expect(jahreswerte(2027).haushaltsnah35a.status).toBe('ungeprueft');
  });
  it('Anzeige für alle Jahre ohne Fehler, mit lesbaren Texten', () => {
    for (const j of UNTERSTUETZTE_JAHRE) expect(jahreswerteAnzeige(j).length).toBeGreaterThan(15);
    const z = jahreswerteAnzeige(2023);
    expect(z.find((x) => x.titel === 'Entfernungspauschale')?.text).toBe('0,30 € bis 20 km, 0,38 € ab dem 21. km; ohne eigenen Pkw höchstens 4.500 €');
    expect(z.find((x) => x.titel === 'GWG-Grenze')?.text).toBe('800 € netto (952 € brutto)');
    expect(z.find((x) => x.titel === 'Kinderbetreuung')?.text).toContain('66,67 %');
  });
});
