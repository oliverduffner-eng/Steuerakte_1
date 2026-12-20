import { pruefeBuchung, hatFehler, vuvZuordnung } from '../buchungen';
import { jahreswerte } from '../jahreswerte';
import { lstbHatFehler, pruefeLstb, summeZeile, zeilenFuerJahr } from '../lohnsteuer';
import { freibetragsErgebnis, kleinunternehmerStatus, par18Ergebnis } from '../par18';
import { pruefeSerie, termine, MAX_TERMINE } from '../serien';
import type { BuchungEingabe, Lohnsteuerbescheinigung } from '../typen';
import { verteileCent } from '../verteilung';
import { einkuenfteVuv, objektErgebnis, objektHatFehler, pruefeObjekt, verteileAufPersonen } from '../vuv';
import { zehnTageHinweis } from '../zehnTage';
import { buchung, objekt, paar } from './hilfen';

describe('verteileCent', () => {
  it('50/50 bei ungeradem Betrag: Summe bleibt exakt', () => {
    const m = verteileCent(10001, [
      { schluessel: 'A', anteil: 5000 },
      { schluessel: 'B', anteil: 5000 },
    ]);
    expect(m.get('A')).toBe(5001);
    expect(m.get('B')).toBe(5000);
  });
  it('Drittel: 100,00 € → 33,34 / 33,33 / 33,33', () => {
    const m = verteileCent(10000, [
      { schluessel: 'x', anteil: 3334 },
      { schluessel: 'y', anteil: 3333 },
      { schluessel: 'z', anteil: 3333 },
    ]);
    expect([m.get('x'), m.get('y'), m.get('z')]).toEqual([3334, 3333, 3333]);
  });
  it('negative Beträge (Verlust) werden symmetrisch verteilt', () => {
    const m = verteileCent(-10001, [
      { schluessel: 'A', anteil: 5000 },
      { schluessel: 'B', anteil: 5000 },
    ]);
    expect((m.get('A') ?? 0) + (m.get('B') ?? 0)).toBe(-10001);
    expect(m.get('A')).toBe(-5001);
  });
  it('Anteile ungleich 100 % → Fehler', () => {
    expect(() => verteileCent(100, [{ schluessel: 'A', anteil: 9999 }])).toThrow();
  });
});

describe('Objekte und Vermietung', () => {
  const o = objekt({ id: 'o1', eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }] });
  const vuv = [
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'einnahme', kategorie: 'miete', betragCent: 900000 }),
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'einnahme', kategorie: 'nk_vorauszahlung', betragCent: 240000 }),
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'schuldzinsen', betragCent: 350001 }),
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'nk_ausgabe', betragCent: 250000 }),
    // Herstellungsaufwand wirkt nicht sofort
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'herstellung', betragCent: 1000000 }),
    // anderes Jahr und Papierkorb zählen nicht
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'einnahme', kategorie: 'miete', betragCent: 50000, steuerjahr: 2025, datum: '2025-12-01' }),
    buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'einnahme', kategorie: 'miete', betragCent: 50000, geloeschtAm: '2026-04-01T00:00:00Z' }),
  ];

  it('Ergebnis Miteigentum 50/50: 11.400 − 6.000,01 = 5.399,99 €', () => {
    const e = objektErgebnis(o, vuv, 2026);
    expect(e.einnahmenCent).toBe(1140000);
    expect(e.ausgabenCent).toBe(600001);
    expect(e.ergebnisCent).toBe(539999);
    expect(e.jePerson.get('A')).toBe(270000);
    expect(e.jePerson.get('B')).toBe(269999);
    expect(einkuenfteVuv([o], vuv, 2026, 'A') + einkuenfteVuv([o], vuv, 2026, 'B')).toBe(539999);
  });

  it('Miteigentum mit Dritten: A 50 %, Rest gehört Geschwistern → A bekommt nur die Hälfte', () => {
    const teil = objekt({ eigentum: [{ person: 'A', anteilProzent: 5000 }] });
    const m = verteileAufPersonen(-100001, teil);
    expect(m.get('A')).toBe(-50001);
    expect(m.has('B')).toBe(false);
    expect([...m.keys()]).toEqual(['A']);
  });

  it('Herstellungsaufwand zählt 0 €', () => {
    const b = [buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'herstellung', betragCent: 500000 })];
    expect(objektErgebnis(o, b, 2026).ausgabenCent).toBe(0);
  });

  it('Verlust wird je Person ausgewiesen', () => {
    const o2 = objekt({ id: 'o2', eigentum: [{ person: 'B', anteilProzent: 10000 }] });
    const b = [buchung({ einkunftsart: 'vuv', objektId: 'o2', person: 'B', typ: 'ausgabe', kategorie: 'erhaltung', betragCent: 300000 })];
    expect(einkuenfteVuv([o, o2], b, 2026, 'B')).toBe(-300000);
    expect(einkuenfteVuv([o, o2], b, 2026, 'A')).toBe(0);
  });

  it('Anteil bei teilweiser Eigennutzung wirkt über den Anteil der Buchung', () => {
    const b = [buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'grundsteuer', betragCent: 60000, anteilProzent: 6000 })];
    expect(objektErgebnis(o, b, 2026).ausgabenCent).toBe(36000);
  });

  it('pruefeObjekt', () => {
    expect(objektHatFehler(pruefeObjekt(o, paar, 2026))).toBe(false);
    expect(pruefeObjekt({ ...o, name: ' ' }, paar, 2026).name).toBeDefined();
    expect(pruefeObjekt({ ...o, eigentum: [] }, paar, 2026).eigentum).toBeDefined();
    expect(pruefeObjekt({ ...o, eigentum: [{ person: 'A', anteilProzent: 6000 }, { person: 'B', anteilProzent: 5000 }] }, paar, 2026).eigentum).toMatch(/100 %/);
    expect(pruefeObjekt({ ...o, eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'A', anteilProzent: 5000 }] }, paar, 2026).eigentum).toBeDefined();
    expect(pruefeObjekt({ ...o, eigentum: [{ person: 'A', anteilProzent: 0 }] }, paar, 2026).eigentum).toBeDefined();
    expect(pruefeObjekt({ ...o, vermieteterAnteilProzent: 0 }, paar, 2026).vermieteterAnteil).toBeDefined();
    expect(pruefeObjekt({ ...o, kaufdatum: '2026-02-30' }, paar, 2026).kauf).toBeDefined();
    expect(pruefeObjekt({ ...o, gebaeudeanteilProzent: 10001 }, paar, 2026).kauf).toBeDefined();
    const einer = { ...paar, personen: [paar.personen[0]] };
    expect(pruefeObjekt(o, einer, 2026).eigentum).toBeDefined();
  });

  it('Zuordnung: Alleineigentum → Person, Miteigentum → gemeinsam', () => {
    expect(vuvZuordnung(objekt())).toBe('A');
    expect(vuvZuordnung(o)).toBe('gemeinsam');
  });
});

describe('pruefeBuchung für Vermietung und §18', () => {
  const o = objekt({ id: 'o1', eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }] });
  const e = (x: Partial<BuchungEingabe>): BuchungEingabe => ({
    einkunftsart: 'vuv',
    person: 'gemeinsam',
    objektId: 'o1',
    typ: 'einnahme',
    datum: '2026-03-01',
    steuerjahr: 2026,
    kategorie: 'miete',
    betragCent: 80000,
    anteilProzent: 10000,
    steuerfrei: false,
    beschreibung: '',
    belegVerweis: '',
    ...x,
  });
  it('V+V mit Miteigentum: gemeinsam erlaubt, auch bei Einzelveranlagung', () => {
    expect(hatFehler(pruefeBuchung(e({}), paar, [o]))).toBe(false);
    expect(hatFehler(pruefeBuchung(e({}), { ...paar, veranlagung: 'einzel' }, [o]))).toBe(false);
  });
  it('V+V ohne Objekt oder mit falscher Person', () => {
    expect(pruefeBuchung(e({ objektId: undefined }), paar, [o]).objektId).toBeDefined();
    expect(pruefeBuchung(e({ objektId: 'gibtsnicht' }), paar, [o]).objektId).toBeDefined();
    expect(pruefeBuchung(e({ person: 'A' }), paar, [o]).person).toBeDefined();
  });
  it('Objekt nur bei V+V, gemeinsam nicht bei §18', () => {
    expect(pruefeBuchung(e({ einkunftsart: 'par18', kategorie: 'honorar', person: 'A' }), paar, [o]).objektId).toBeDefined();
    expect(pruefeBuchung(e({ einkunftsart: 'par18', kategorie: 'honorar', person: 'gemeinsam', objektId: undefined }), paar, [o]).person).toBeDefined();
  });
  it('zuFreibetrag nur bei §18-Ausgaben', () => {
    const p18 = e({ einkunftsart: 'par18', person: 'A', objektId: undefined, typ: 'ausgabe', kategorie: 'fahrt', zuFreibetrag: 'uebungsleiter' });
    expect(hatFehler(pruefeBuchung(p18, paar, []))).toBe(false);
    expect(pruefeBuchung({ ...p18, typ: 'einnahme', kategorie: 'honorar' }, paar, []).zuFreibetrag).toBeDefined();
    expect(pruefeBuchung(e({ zuFreibetrag: 'ehrenamt' }), paar, [o]).zuFreibetrag).toBeDefined();
  });
});

describe('§ 3 Nr. 26 / 26a: freibetragsErgebnis', () => {
  it('Einnahmen unter Freibetrag, Ausgaben darunter: Ergebnis 0', () => {
    expect(freibetragsErgebnis(200000, 50000, 330000)).toMatchObject({ steuerfreiCent: 200000, ergebnisCent: 0, restFreibetragCent: 130000 });
  });
  it('Einnahmen unter Freibetrag, Ausgaben übersteigen Einnahmen: Verlust (BFH VIII R 17/16)', () => {
    // 1.000 € Einnahmen, 1.500 € Ausgaben → −500 €
    expect(freibetragsErgebnis(100000, 150000, 330000).ergebnisCent).toBe(-50000);
  });
  it('Einnahmen über Freibetrag, Ausgaben unter Freibetrag: Überschuss steuerpflichtig', () => {
    // 4.000 € Einnahmen, 2026 Freibetrag 3.300 €, Ausgaben 1.000 € → 700 €
    expect(freibetragsErgebnis(400000, 100000, 330000).ergebnisCent).toBe(70000);
  });
  it('Einnahmen und Ausgaben über Freibetrag: Ausgaben wirken, soweit sie den Freibetrag übersteigen', () => {
    // 5.000 € Einnahmen, 4.000 € Ausgaben, Freibetrag 3.000 € (2025) → 2.000 − 1.000 = 1.000 €
    expect(freibetragsErgebnis(500000, 400000, 300000).ergebnisCent).toBe(100000);
  });
  it('keine Einnahmen', () => {
    expect(freibetragsErgebnis(0, 0, 96000)).toMatchObject({ ergebnisCent: 0, restFreibetragCent: 96000 });
  });
});

describe('§18: par18Ergebnis', () => {
  const b = [
    buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie: 'honorar', betragCent: 500000 }),
    buchung({ einkunftsart: 'par18', typ: 'ausgabe', kategorie: 'software', betragCent: 120000 }),
    buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie: 'uebungsleiter', betragCent: 360000 }),
    buchung({ einkunftsart: 'par18', typ: 'ausgabe', kategorie: 'fahrt', betragCent: 40000, zuFreibetrag: 'uebungsleiter' }),
    buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie: 'ehrenamt', betragCent: 50000 }),
    buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie: 'honorar', betragCent: 99900, person: 'B' }),
  ];
  it('2026: Honorar 5.000 − 1.200 + Übungsleiter (3.600 − 3.300) + Ehrenamt 0 = 4.100 €', () => {
    const r = par18Ergebnis(b, 2026, 'A');
    expect(r.einnahmenCent).toBe(500000);
    expect(r.ausgabenCent).toBe(120000);
    expect(r.uebungsleiter.steuerfreiCent).toBe(330000);
    expect(r.uebungsleiter.ergebnisCent).toBe(30000);
    expect(r.ehrenamt.ergebnisCent).toBe(0);
    expect(r.ehrenamt.restFreibetragCent).toBe(46000);
    expect(r.gewinnCent).toBe(410000);
  });
  it('2025 mit Freibetrag 3.000 €: Übungsleiter 3.600 − 3.000 = 600 € → 4.400 €', () => {
    const r = par18Ergebnis(b.map((x) => ({ ...x, steuerjahr: 2025 })), 2025, 'A');
    expect(r.gewinnCent).toBe(440000);
  });
  it('Person B getrennt', () => {
    expect(par18Ergebnis(b, 2026, 'B').gewinnCent).toBe(99900);
  });
});

describe('Kleinunternehmer-Ampel', () => {
  const h = (cent: number, jahr = 2026, kategorie = 'honorar') =>
    buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie, betragCent: cent, steuerjahr: jahr, datum: `${jahr}-05-01` });
  it('Grenzen 2026: 25.000 € / 100.000 €', () => {
    const g = jahreswerte(2026).kleinunternehmer.wert;
    expect(g).toEqual({ vorjahrCent: 2500000, laufendCent: 10000000 });
    expect(jahreswerte(2024).kleinunternehmer.wert).toEqual({ vorjahrCent: 2200000, laufendCent: 5000000 });
  });
  it('grün unter 80 %', () => {
    expect(kleinunternehmerStatus([h(1999999)], 2026, 'A').ampel).toBe('gruen');
  });
  it('gelb ab 80 % der Vorjahresgrenze (20.000 €)', () => {
    expect(kleinunternehmerStatus([h(2000000)], 2026, 'A').ampel).toBe('gelb');
  });
  it('gelb über 25.000 €, rot über 100.000 €', () => {
    expect(kleinunternehmerStatus([h(2500001)], 2026, 'A').ampel).toBe('gelb');
    expect(kleinunternehmerStatus([h(10000001)], 2026, 'A').ampel).toBe('rot');
  });
  it('rot, wenn das Vorjahr über der Grenze lag', () => {
    const s = kleinunternehmerStatus([h(2500001, 2025), h(100)], 2026, 'A');
    expect(s.ampel).toBe('rot');
    expect(s.vorjahrUmsatzCent).toBe(2500001);
  });
  it('2024 alte Grenzen: 22.000 € / 50.000 €', () => {
    expect(kleinunternehmerStatus([h(1760000, 2024)], 2024, 'A').ampel).toBe('gelb');
    expect(kleinunternehmerStatus([h(1759999, 2024)], 2024, 'A').ampel).toBe('gruen');
    expect(kleinunternehmerStatus([h(5000001, 2024)], 2024, 'A').ampel).toBe('rot');
  });
  it('Übergang 2024 → 2025: Vorjahr 23.000 € liegt unter der neuen Grenze 25.000 €', () => {
    expect(kleinunternehmerStatus([h(2300000, 2024), h(100, 2025)], 2025, 'A').ampel).toBe('gruen');
  });
  it('Übungsleiter- und Ehrenamtseinnahmen zählen nicht zum Umsatz (E-24)', () => {
    expect(kleinunternehmerStatus([h(2400000, 2026, 'uebungsleiter'), h(100)], 2026, 'A').umsatzCent).toBe(100);
  });
});

describe('Serien', () => {
  it('monatlich am 31.: Februar → letzter Tag (Schaltjahr 2024)', () => {
    expect(termine({ rhythmus: 'monatlich', tagImMonat: 31, beginn: '2024-01-15' }, '2024-04-30')).toEqual([
      '2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30',
    ]);
  });
  it('Beginn nach dem Tag im Monat: erster Termin im Folgemonat', () => {
    expect(termine({ rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-15' }, '2026-03-31')).toEqual(['2026-02-01', '2026-03-01']);
  });
  it('vierteljährlich, Ende begrenzt', () => {
    expect(termine({ rhythmus: 'vierteljaehrlich', tagImMonat: 15, beginn: '2026-01-01', ende: '2026-08-01' }, '2026-12-31')).toEqual([
      '2026-01-15', '2026-04-15', '2026-07-15',
    ]);
  });
  it('jährlich über den Jahreswechsel', () => {
    expect(termine({ rhythmus: 'jaehrlich', tagImMonat: 10, beginn: '2024-03-10' }, '2026-12-31')).toEqual(['2024-03-10', '2025-03-10', '2026-03-10']);
  });
  it('Stichtag vor Beginn: keine Termine', () => {
    expect(termine({ rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-05-01' }, '2026-04-30')).toEqual([]);
  });
  it('höchstens MAX_TERMINE', () => {
    expect(termine({ rhythmus: 'monatlich', tagImMonat: 1, beginn: '1990-01-01' }, '2026-12-31')).toHaveLength(MAX_TERMINE);
  });
  it('pruefeSerie', () => {
    expect(pruefeSerie({ rhythmus: 'monatlich', tagImMonat: 0, beginn: '2026-01-01' })).not.toBeNull();
    expect(pruefeSerie({ rhythmus: 'monatlich', tagImMonat: 5, beginn: '2026-01-01', ende: '2025-12-31' })).not.toBeNull();
    expect(pruefeSerie({ rhythmus: 'monatlich', tagImMonat: 5, beginn: '2026-01-01' })).toBeNull();
  });
});

describe('10-Tage-Regel', () => {
  it('Miete am 5. Januar → Vorschlag Vorjahr', () => {
    expect(zehnTageHinweis('2026-01-05', 'miete', 2026)).toMatchObject({ vorschlagJahr: 2025, knopf: 'Zählt für 2025' });
  });
  it('schon umgestellt → kein Hinweis', () => {
    expect(zehnTageHinweis('2026-01-05', 'miete', 2025)).toBeNull();
  });
  it('Grenzen genau: 10.01. und 22.12. mit Hinweis', () => {
    expect(zehnTageHinweis('2026-01-10', 'miete', 2026)?.vorschlagJahr).toBe(2025);
    expect(zehnTageHinweis('2026-12-22', 'miete', 2026)?.vorschlagJahr).toBe(2027);
  });
  it('Ende Dezember → Vorschlag Folgejahr; 21.12. noch nicht', () => {
    expect(zehnTageHinweis('2026-12-22', 'versicherung', 2026)?.vorschlagJahr).toBe(2027);
    expect(zehnTageHinweis('2026-12-21', 'versicherung', 2026)).toBeNull();
    expect(zehnTageHinweis('2026-01-11', 'miete', 2026)).toBeNull();
  });
  it('nicht wiederkehrende Kategorie → kein Hinweis', () => {
    expect(zehnTageHinweis('2026-01-05', 'erhaltung', 2026)).toBeNull();
  });
});

describe('Lohnsteuerbescheinigung', () => {
  const l = (x: Partial<Lohnsteuerbescheinigung> = {}): Lohnsteuerbescheinigung => ({
    id: 'l1', person: 'A', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { '3': 4500000, '4': 650000 }, ...x,
  });
  it('Zeilen je Jahr', () => {
    expect(zeilenFuerJahr(2024).some((z) => z.nr === '11')).toBe(true);
    expect(zeilenFuerJahr(2026).some((z) => z.nr === '11')).toBe(false);
    expect(zeilenFuerJahr(2025).some((z) => z.nr === '28')).toBe(true);
    expect(zeilenFuerJahr(2026).some((z) => z.nr === '28')).toBe(false);
  });
  it('Prüfung', () => {
    expect(lstbHatFehler(pruefeLstb(l(), paar))).toBe(false);
    expect(pruefeLstb(l({ arbeitgeber: '' }), paar).arbeitgeber).toBeDefined();
    expect(pruefeLstb(l({ zeilen: { '11': 100 } }), paar).zeilen?.['11']).toBeDefined();
    expect(pruefeLstb(l({ zeilen: { '3': -1 } }), paar).zeilen?.['3']).toBeDefined();
    expect(pruefeLstb(l({ zeilen: {} }), paar).allgemein).toBeDefined();
    expect(pruefeLstb(l({ zeilen: { '3': 100, '4': 200 } }), paar).zeilen?.['4']).toBeDefined();
    expect(pruefeLstb(l({ jahr: 2020 }), paar).jahr).toBeDefined();
  });
  it('Summe über zwei Arbeitgeber', () => {
    const liste = [l(), l({ id: 'l2', zeilen: { '3': 500000 } }), l({ id: 'l3', person: 'B' }), l({ id: 'l4', jahr: 2025 })];
    expect(summeZeile(liste, 'A', 2026, '3')).toBe(5000000);
  });
});
