import { afaAnlage, afaGebaeude, afaGrundlage, afaPlan, gebaeudeanteilAusVertrag, gebaeudeanteilUeberschlag, afaSatzGebaeude, fehltFuerAfa, gwgGrenzeBruttoCent, istUeberGwgGrenze, kontofuehrung, pruefung15, telefonPauschal, verpflegung } from '../rechner';
import { buchung, objekt } from './hilfen';

describe('kleine Rechner', () => {
  it('Kontoführung 16 €', () => expect(kontofuehrung(2026).betragCent).toBe(1600));
  it('Telefon: 20 %, höchstens 20 € je Monat', () => {
    expect(telefonPauschal(2026, 5000, 12).betragCent).toBe(12000); // 20 % von 50 € = 10 €
    expect(telefonPauschal(2026, 15000, 12).betragCent).toBe(24000); // 30 € → 20 €
    expect(telefonPauschal(2026, 4999, 1).jeMonatCent).toBe(1000); // 9,998 → 10,00 €
    expect(() => telefonPauschal(2026, 5000, 13)).toThrow();
  });
  it('Verpflegung mit Kürzung für Mahlzeiten', () => {
    expect(verpflegung(2026, { tage8h: 3, anAbreise: 2, tage24h: 2 }).betragCent).toBe(5 * 1400 + 2 * 2800);
    // Frühstück 5,60 €, Mittagessen 11,20 €
    expect(verpflegung(2026, { tage8h: 0, anAbreise: 2, tage24h: 1, mahlzeitenKurz: { fruehstueck: 2 }, mahlzeiten24h: { mittag: 1 } }).betragCent).toBe(
      2 * 1400 + 2800 - 2 * 560 - 1120,
    );
    expect(verpflegung(2026, { tage8h: 1, anAbreise: 0, tage24h: 0, mahlzeitenKurz: { mittag: 1, abend: 1 } }).betragCent).toBe(0);
  });
  it('Verpflegung: Kürzung eines kurzen Tages mindert keine anderen Tage (§ 9 Abs. 4a Satz 8)', () => {
    // 8-Std.-Tag mit allen drei Mahlzeiten (22,40 € Kürzung, höchstens 14 €) und zwei 24-Std.-Tage ohne Mahlzeiten
    expect(verpflegung(2026, { tage8h: 1, anAbreise: 0, tage24h: 2, mahlzeitenKurz: { fruehstueck: 1, mittag: 1, abend: 1 } }).betragCent).toBe(2 * 2800);
    // 24-Std.-Tag mit allen Mahlzeiten: Kürzung genau 28 €
    expect(verpflegung(2026, { tage8h: 1, anAbreise: 0, tage24h: 1, mahlzeiten24h: { fruehstueck: 1, mittag: 1, abend: 1 } }).betragCent).toBe(1400);
  });
  it('Verpflegung: mehr Mahlzeiten einer Art als Tage → Fehler', () => {
    expect(() => verpflegung(2026, { tage8h: 1, anAbreise: 0, tage24h: 0, mahlzeitenKurz: { mittag: 2 } })).toThrow(/höchstens eine Mahlzeit/);
    expect(() => verpflegung(2026, { tage8h: 0, anAbreise: 0, tage24h: 1, mahlzeiten24h: { abend: 2 } })).toThrow(/höchstens eine Mahlzeit/);
  });
  it('GWG-Hinweis bei Jahren ohne Werte: kein Absturz', () => {
    expect(istUeberGwgGrenze(2020, 200000)).toBe(false);
    expect(istUeberGwgGrenze(2021, 200000)).toBe(false);
  });
  it('GWG-Grenze brutto 952 €', () => {
    expect(gwgGrenzeBruttoCent(2026)).toBe(95200);
    expect(istUeberGwgGrenze(2026, 95200)).toBe(false);
    expect(istUeberGwgGrenze(2026, 95201)).toBe(true);
  });
});

describe('AfA Anlagenverzeichnis', () => {
  const handy = { kostenCent: 119900, nutzungsdauerJahre: 5, anschaffungsdatum: '2026-04-15' };
  it('Smartphone 1.199 €, 5 Jahre, ab April: 9/12 im ersten Jahr, Summe = Kosten', () => {
    expect(afaAnlage(handy, 2026)).toBe(Math.round((119900 * 9) / 60));
    expect(afaAnlage(handy, 2027)).toBe(Math.round((119900 * 21) / 60) - Math.round((119900 * 9) / 60));
    let s = 0;
    for (let j = 2025; j <= 2032; j++) s += afaAnlage(handy, j);
    expect(s).toBe(119900);
    expect(afaAnlage(handy, 2031)).toBeGreaterThan(0); // Rest bis März 2031
    expect(afaAnlage(handy, 2032)).toBe(0);
  });
  it('Notebook mit Nutzungsdauer 1 Jahr: voll im Anschaffungsjahr', () => {
    const nb = { kostenCent: 149900, nutzungsdauerJahre: 1, anschaffungsdatum: '2026-11-30' };
    expect(afaAnlage(nb, 2026)).toBe(149900);
    expect(afaAnlage(nb, 2027)).toBe(0);
    // Nutzungsdauer 1 Jahr bei nicht digitalen Wirtschaftsgütern: monatsgenau (§ 7 Abs. 1 Satz 4 EStG)
    const sonst = { ...nb, art: 'sonstiges' };
    expect(afaAnlage({ ...nb, art: 'computer' }, 2026)).toBe(149900);
    expect(afaAnlage(sonst, 2026) + afaAnlage(sonst, 2027)).toBe(149900);
    expect(afaAnlage(sonst, 2027)).toBeGreaterThan(0);
  });
  it('Ausgeschieden: AfA bis einschließlich Abgangsmonat', () => {
    const w = { ...handy, ausgeschiedenAm: '2027-06-10' };
    expect(afaAnlage(w, 2027)).toBe(Math.round((119900 * 15) / 60) - Math.round((119900 * 9) / 60));
    expect(afaAnlage(w, 2028)).toBe(0);
  });
});

describe('AfA Gebäude', () => {
  it('Satz nach Fertigstellung', () => {
    expect([afaSatzGebaeude(1910), afaSatzGebaeude(1925), afaSatzGebaeude(2022), afaSatzGebaeude(2023)]).toEqual([250, 200, 200, 300]);
  });
  it('Beispiel: 300.000 € + 30.000 € Nebenkosten, Gebäude 75 %, Baujahr 1995, Kauf 01.10.2026', () => {
    const o = objekt({ kaufdatum: '2026-10-01', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 3000000, gebaeudeanteilProzent: 7500 });
    const a = afaGebaeude(o, 2026)!;
    expect(a.bemessungsgrundlageCent).toBe(24750000);
    expect(a.jahresAfaCent).toBe(495000);
    expect(a.afaJahrCent).toBe(123750); // 3/12
    expect(afaGebaeude(o, 2027)!.afaJahrCent).toBe(495000);
    expect(afaGebaeude(o, 2025)!.afaJahrCent).toBe(0);
    // nach 50 Jahren ist Schluss
    // nach gut 50 Jahren ist Schluss: bis 2075 = 123.750 + 49 × 495.000 = 24.378.750; Rest 2076 = 371.250
    expect(afaGebaeude(o, 2076)!.afaJahrCent).toBe(371250);
    expect(afaGebaeude(o, 2077)!.afaJahrCent).toBe(0);
  });
  it('Verkauf: AfA im Verkaufsjahr bis einschließlich Verkaufsmonat, danach 0 (R 7.4 Abs. 8 EStR)', () => {
    const o = objekt({ kaufdatum: '2026-10-01', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 3000000, gebaeudeanteilProzent: 7500, verkauftAm: '2030-05-20' });
    expect(afaGebaeude(o, 2029)!.afaJahrCent).toBe(495000);
    expect(afaGebaeude(o, 2030)!.afaJahrCent).toBe(206250); // 5/12 von 4.950 €
    expect(afaGebaeude(o, 2030)!.beschreibung).toContain('5 Monate, Verkauf');
    expect(afaGebaeude(o, 2031)!.afaJahrCent).toBe(0);
    // Kauf und Verkauf im selben Jahr: Oktober bis Dezember = 3 Monate
    expect(afaGebaeude({ ...o, verkauftAm: '2026-12-31' }, 2026)!.afaJahrCent).toBe(123750);
    expect(afaGebaeude({ ...o, verkauftAm: '2026-11-15' }, 2026)!.afaJahrCent).toBe(82500); // 2/12
  });
  it('fehlende Angaben', () => {
    expect(fehltFuerAfa(objekt())).toBe('Für die AfA fehlt: Kaufdatum, Baujahr, Kaufpreis, Gebäudeanteil.');
    expect(afaGebaeude(objekt(), 2026)).toBeNull();
  });
});

describe('15-%-Prüfung', () => {
  const o = objekt({ kaufdatum: '2026-03-15', kaufpreisCent: 20000000, anschaffungsnebenkostenCent: 0, gebaeudeanteilProzent: 8000, fertigstellungsjahr: 1980 });
  // Gebäude-AK 160.000 €, Grenze 24.000 € netto
  it('grün, gelb, rot; jährlich übliche Arbeiten und Zeit nach 3 Jahren zählen nicht', () => {
    const b = (betrag: number, datum: string, x = {}) => buchung({ einkunftsart: 'vuv', objektId: 'o1', kategorie: 'erhaltung', betragCent: betrag, datum, ...x });
    expect(pruefung15(o, [b(1190000, '2026-05-01')])).toMatchObject({ grenzeCent: 2400000, aufwandNettoCent: 1000000, ampel: 'gruen', bis: '2029-03-14' });
    expect(pruefung15(o, [b(2380000, '2027-05-01')])!.ampel).toBe('gelb'); // 20.000 netto = 83 %
    expect(pruefung15(o, [b(2380000, '2027-05-01'), b(595000, '2029-03-14')])!.ampel).toBe('rot'); // 25.000
    expect(pruefung15(o, [b(2380000, '2027-05-01'), b(595000, '2029-03-15')])!.ampel).toBe('gelb');
    expect(pruefung15(o, [b(2380000, '2027-05-01'), b(595000, '2028-01-01', { jaehrlichUeblich: true })])!.ampel).toBe('gelb');
    expect(pruefung15(objekt(), [])).toBeNull();
  });
});

describe('AfA-Plan, Grundlage und Gebäudeanteil (Olis Wunsch 22.12.2026)', () => {
  const haus = {
    id: 'o1', name: 'Beispielhaus', art: 'haus' as const, eigentum: [{ person: 'A' as const, anteilProzent: 10000 }], vermieteterAnteilProzent: 10000,
    kaufdatum: '2026-10-01', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 3000000, gebaeudeanteilProzent: 7500,
    gebaeudeanteilQuelle: 'kaufvertrag' as const, notiz: '', archiviert: false,
  };
  it('Plan: BMG 247.500 €, 2 % = 4.950 €; 2026: 3/12 = 1.237,50 €; Summe = BMG, Restwert 0 im letzten Jahr', () => {
    const p = afaPlan(haus);
    expect(p[0]).toEqual({ jahr: 2026, afaCent: 123750, restwertCent: 24750000 - 123750 });
    expect(p[1]).toEqual({ jahr: 2027, afaCent: 495000, restwertCent: 24750000 - 123750 - 495000 });
    expect(p.reduce((s, z) => s + z.afaCent, 0)).toBe(24750000);
    expect(p[p.length - 1].restwertCent).toBe(0);
    // 50 Jahre ab Oktober 2026: letzte Rate im Jahr 2076 (9 Monate)
    expect(p[p.length - 1]).toEqual({ jahr: 2076, afaCent: 371250, restwertCent: 0 });
  });
  it('Plan bei Verkauf im Kaufjahr: nur ein Jahr, Okt. bis Dez. = 3/12', () => {
    const p = afaPlan({ ...haus, verkauftAm: '2026-12-20' });
    expect(p).toEqual([{ jahr: 2026, afaCent: 123750, restwertCent: 24750000 - 123750 }]);
  });
  it('Plan endet im Verkaufsjahr', () => {
    const p = afaPlan({ ...haus, verkauftAm: '2028-05-15' });
    expect(p.map((z) => z.jahr)).toEqual([2026, 2027, 2028]);
    expect(p[2].afaCent).toBe(206250); // 5/12 von 4.950 €
  });
  it('Grundlage nach Fertigstellungsjahr', () => {
    expect(afaGrundlage(1900)).toContain('2,5 %');
    expect(afaGrundlage(1900)).toContain('Buchst. c');
    expect(afaGrundlage(2024)).toContain('Buchst. a');
    expect(afaGrundlage(1995)).toContain('Buchst. b');
    expect(afaGrundlage(2024)).toContain('3 %');
  });
  it('Gebäudeanteil aus Kaufvertrag: 240.000 € von 300.000 € = 80 %', () => {
    expect(gebaeudeanteilAusVertrag(30000000, 24000000)).toBe(8000);
    expect(() => gebaeudeanteilAusVertrag(30000000, 40000000)).toThrow();
  });
  it('Überschlag: 300.000 €, Bodenrichtwert 400 €/m², 150 m² → Boden 60.000 €, Gebäude 80 %', () => {
    const u = gebaeudeanteilUeberschlag(30000000, 40000, 150);
    expect(u.bodenwertCent).toBe(6000000);
    expect(u.anteil).toBe(8000);
    expect(() => gebaeudeanteilUeberschlag(30000000, 400000, 1000)).toThrow();
  });
});
