/** Steuerberechnung mit erfundenen Beispielfällen (keine echten Daten). */
import { buchung } from '../../__tests__/hilfen';
import type { Haushalt, Kapitalertrag, Kind, Lohnsteuerbescheinigung, PersonAngaben } from '../../typen';
import { LEERE_ANGABEN } from '../../typen';
import { altersvorsorgezulage2027, behindertenPauschbetrag, berechneSteuer, einkommensteuerTarif, pflegePauschbetrag, vergleicheVeranlagung, zumutbareBelastung, type Steuerdaten } from '../steuer';
import { grundtarifEuro, tarifCent } from '../tarif';
import { berechnungswerte, jahreswerte } from '../../jahreswerte';

const allein: Haushalt = { veranlagung: 'einzel', bundesland: 'NI', personen: [{ id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false }] };
const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'NI',
  personen: [
    { id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false },
    { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: false },
  ],
};

const lstb = (person: 'A' | 'B', zeilen: Record<string, number>, jahr = 2026): Lohnsteuerbescheinigung => ({ id: `l${person}${jahr}`, person, jahr, arbeitgeber: 'Beispiel GmbH', zeilen });
const euro = (e: number) => e * 100;
const daten = (x: Partial<Steuerdaten> = {}): Steuerdaten => ({
  buchungen: [], lstb: [], objekte: [], kinder: [], kapital: [], lohnfaelle: [], angaben: [], vorauszahlungen: [], ...x,
});
// Beispiel-Arbeitnehmer: 50.000 € Lohn, 8.000 € Lohnsteuer, übliche Sozialversicherung
const normalA = lstb('A', { 3: euro(50000), 4: euro(8000), '22a': euro(4650), '23a': euro(4650), 25: euro(3650), 26: euro(900), 27: euro(650) });

describe('Beispiel 1: ledig, nur Arbeitslohn (2026)', () => {
  const [r] = berechneSteuer(daten({ lstb: [normalA] }), allein, 2026);
  it('Stufen bis zum zvE', () => {
    expect(r.summeEinkuenfteCent).toBe(euro(48770)); // 50.000 − 1.230 Pauschbetrag
    // Vorsorge: Basis 9.300 − AG-Anteil 4.650 = 4.650; KV 3.650 − 4 % = 3.504 + PV 900 = 4.404 (über Höchstbetrag 1.900 → Basis-KV/PV voll); Pauschbetrag 36
    expect(r.stufen.find((s) => s.id === 'sonderausgaben')!.betragCent).toBe(-euro(4650 + 4404 + 36));
    expect(r.zveCent).toBe(euro(48770 - 9090));
  });
  it('Steuer nach § 32a 2026 und Erstattung', () => {
    // z = 2,1881 → (173,10 · 2,1881 + 2.397) · 2,1881 + 1.034,87 = 7.108,51 → 7.108
    expect(r.estCent).toBe(euro(7108));
    expect(r.soliCent).toBe(0);
    expect(r.kistCent).toBe(0);
    expect(r.ergebnis.estCent).toBe(euro(8000 - 7108));
    expect(r.ergebnis.gesamtCent).toBe(euro(892));
  });
  it('Sätze: Durchschnitt und Grenzsteuersatz', () => {
    expect(r.durchschnittssteuersatz).toBe(Math.round((7108 / 39680) * 10000));
    // Grenzsteuersatz Zone 3 bei 39.680: (2 · 173,10 · 2,1881 + 2.397) / 10⁴ ≈ 31,5 %
    expect(r.grenzsteuersatzEst).toBe(3155);
    expect(Math.abs(r.grenzsteuersatz - 3155)).toBeLessThan(60);
  });
});

describe('Beispiel 2: Paar mit Kind, Zusammenveranlagung (2026)', () => {
  const kind: Kind = { id: 'k1', name: 'Beispielkind', geburtsdatum: '2020-05-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } };
  const b = lstb('B', { 3: euro(20000), 4: euro(500) });
  const d = daten({
    lstb: [normalA, b],
    kinder: [kind],
    buchungen: [buchung({ einkunftsart: 'privat', person: 'gemeinsam', kategorie: 'kinderbetreuung', kindId: 'k1', betragCent: euro(3000) })],
  });
  const [r] = berechneSteuer(d, paar, 2026);
  it('Splitting, Kinderbetreuung 80 %, Kindergeld günstiger als Freibetrag', () => {
    expect(r.splitting).toBe(true);
    const sa = r.stufen.find((s) => s.id === 'sonderausgaben')!;
    expect(sa.zeilen.find((z) => z.text === 'Kinderbetreuung')!.betragCent).toBe(euro(2400));
    const zve = r.stufen.find((s) => s.id === 'zve')!;
    expect(zve.zeilen[0].text).toBe('Beispielkind: Freibeträge 9.756,00 €, Kindergeld 3.108,00 € → Kindergeld günstiger');
    expect(zve.zeilen[0].betragCent).toBe(0);
    expect(r.kinder).toHaveLength(1);
    expect(r.kinder[0]).toMatchObject({ kind: 'Beispielkind', freibetraegeCent: euro(9756), kindergeldCent: euro(3108), freibetragGuenstiger: false });
    expect(r.kinder[0].ersparnisCent).toBeLessThan(euro(3108));
    expect(r.kinder[0].ersparnisCent).toBeGreaterThan(0);
    expect(r.estCent).toBe(2 * grundtarifEuro(2026, Math.floor(r.zveCent / 100 / 2)) * 100);
  });
  it('Vergleich der Veranlagungsformen: Zusammen ist bei ungleichen Einkommen günstiger', () => {
    const v = vergleicheVeranlagung(d, paar, 2026)!;
    expect(v.vorteilZusammenCent).toBeGreaterThan(0);
  });
});

describe('Beispiel 3: Kapitalerträge', () => {
  const kap: Kapitalertrag = {
    id: 'kp', person: 'A', jahr: 2026, bank: 'Beispielbank', ertraegeCent: euro(3000), aktiengewinneCent: 0, aktienverlusteCent: 0, sonstigeVerlusteCent: 0,
    kapestCent: euro(500), soliCent: 2750, kistCent: 0, quellensteuerCent: 0, sparerGenutztCent: euro(1000),
  };
  it('Hohe Einkünfte: Abgeltungsteuer 25 % deckt sich mit dem Einbehalt', () => {
    const [r] = berechneSteuer(daten({ lstb: [normalA], kapital: [kap] }), allein, 2026);
    const [ohne] = berechneSteuer(daten({ lstb: [normalA] }), allein, 2026);
    expect(r.estCent - ohne.estCent).toBe(euro(500));
    expect(r.ergebnis.gesamtCent).toBe(ohne.ergebnis.gesamtCent);
  });
  it('Ohne weitere Einkünfte: Günstigerprüfung, Kapitalertragsteuer kommt zurück', () => {
    const [r] = berechneSteuer(daten({ kapital: [kap] }), allein, 2026);
    expect(r.estCent).toBe(0);
    expect(r.ergebnis.gesamtCent).toBe(euro(500) + 2750);
  });
});

describe('Bausteine', () => {
  it('zumutbare Belastung stufenweise (2 Kinder, GdE 51.835 €)', () => {
    // 15.340 · 2 % + 35.790 · 3 % + 705 · 4 % = 306,80 + 1.073,70 + 28,20
    expect(zumutbareBelastung(2026, euro(51835), true, 2)).toBe(140870);
    expect(zumutbareBelastung(2026, euro(10000), false, 0)).toBe(euro(500));
  });
  it('Behinderten- und Pflege-Pauschbeträge', () => {
    expect(behindertenPauschbetrag(2026, { gdb: 50, merkzeichenHBl: false })).toBe(euro(1140));
    expect(behindertenPauschbetrag(2026, { gdb: 55, merkzeichenHBl: false })).toBe(euro(1140));
    expect(behindertenPauschbetrag(2026, { gdb: 10, merkzeichenHBl: false })).toBe(0);
    expect(behindertenPauschbetrag(2026, { gdb: 0, merkzeichenHBl: true })).toBe(euro(7400));
    expect(pflegePauschbetrag(2026, 3)).toBe(euro(1100));
  });
  it('Fünftelregelung (§ 34)', () => {
    const t = (x: number) => grundtarifEuro(2026, x) * 100;
    const k = { jahr: 2026, splitting: false, pvCent: 0, fuenftelCent: euro(20000) };
    expect(einkommensteuerTarif(euro(50000), k)).toBe(t(30000) + 5 * (t(34000) - t(30000)));
    expect(einkommensteuerTarif(euro(50000), k)).toBeLessThan(t(50000));
  });
  it('Progressionsvorbehalt (§ 32b)', () => {
    const k = { jahr: 2026, splitting: false, pvCent: euro(10000), fuenftelCent: 0 };
    const satz = (grundtarifEuro(2026, 40000) * 100) / euro(40000);
    expect(einkommensteuerTarif(euro(30000), k)).toBe(Math.floor((euro(30000) * satz) / 100) * 100);
  });
  it('§ 35a auf die Arbeitskosten, höchstens die tarifliche Steuer', () => {
    const hw = buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'handwerker', betragCent: euro(5000), arbeitskostenCent: euro(2000) });
    const [r] = berechneSteuer(daten({ lstb: [normalA], buchungen: [hw] }), allein, 2026);
    expect(r.stufen.find((s) => s.id === 'ermaessigung')!.betragCent).toBe(-euro(400));
  });
  it('Behinderung über die Angaben', () => {
    const a: PersonAngaben = { ...LEERE_ANGABEN('A', 2026), gdb: 50 };
    const [r] = berechneSteuer(daten({ lstb: [normalA], angaben: [a] }), allein, 2026);
    expect(r.stufen.find((s) => s.id === 'agb')!.betragCent).toBe(-euro(1140));
  });
  it('Elterngeld: Progressionsvorbehalt erhöht die Steuer', () => {
    const [mit] = berechneSteuer(daten({ lstb: [normalA], lohnfaelle: [{ id: 'e', person: 'A', jahr: 2026, art: 'elterngeld', betragCent: euro(8000), beschreibung: '' }] }), allein, 2026);
    const [ohne] = berechneSteuer(daten({ lstb: [normalA] }), allein, 2026);
    expect(mit.estCent).toBeGreaterThan(ohne.estCent);
    expect(mit.zveCent).toBe(ohne.zveCent);
  });
  it('Soli bei hohem Einkommen (Milderungszone, Zusammenveranlagung doppelte Freigrenze)', () => {
    const reich = lstb('A', { 3: euro(200000), 4: euro(60000) });
    const [r] = berechneSteuer(daten({ lstb: [reich] }), allein, 2026);
    expect(r.soliCent).toBe(Math.min(Math.floor((r.estCent * 55) / 1000), Math.floor(((r.estCent - euro(20350)) * 119) / 1000)));
    const [z] = berechneSteuer(daten({ lstb: [reich] }), paar, 2026);
    expect(z.soliCent).toBeLessThan(r.soliCent);
  });
});

describe('Grenzsteuersatz mit Progressionsvorbehalt', () => {
  it('Satz inkl. Zuschlägen ist nie kleiner als der reine ESt-Satz und beide berücksichtigen den PV', () => {
    const ohne = berechneSteuer(daten({ lstb: [normalA] }), allein, 2026)[0];
    const mit = berechneSteuer(daten({ lstb: [normalA], lohnfaelle: [{ id: 'x', person: 'A', jahr: 2026, art: 'elterngeld', betragCent: euro(5000), beschreibung: '' }] }), allein, 2026)[0];
    expect(mit.grenzsteuersatz).toBeGreaterThanOrEqual(mit.grenzsteuersatzEst);
    // Von Hand: Y = 39.680 + 5.000; T(Y) = 8.729, T'(Y) = 33,28 %; Grenzsatz = T/Y · (1 − zvE/Y) + T'(Y) · zvE/Y ≈ 31,7 %
    expect(Math.abs(mit.grenzsteuersatzEst - 3174)).toBeLessThan(20);
    expect(mit.grenzsteuersatzEst).not.toBe(ohne.grenzsteuersatzEst);
  });
});

describe('Korrekturen nach Prüfung Runde 1', () => {
  const zeileIn = (r: ReturnType<typeof berechneSteuer>[number], stufe: string, text: RegExp) => r.stufen.find((s) => s.id === stufe)!.zeilen.find((z) => text.test(z.text))?.betragCent;
  const b = lstb('B', { 3: euro(20000), 4: euro(500) });

  it('Riester: nur A hat einen Vertrag → eine Grundzulage, Höchstbetrag einmal', () => {
    const d = daten({ lstb: [normalA, b], buchungen: [buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'riester', betragCent: euro(1925) })] });
    const [r] = berechneSteuer(d, paar, 2026);
    expect(zeileIn(r, 'sonderausgaben', /Riester/)).toBe(euro(2100));
    expect(zeileIn(r, 'festsetzung', /Altersvorsorgezulage/)).toBe(euro(175));
  });

  it('Riester: Kinderzulage nur einmal, auch bei Einzelveranlagung mit gemeinsamem Kind', () => {
    const kind: Kind = { id: 'k1', name: 'Beispielkind', geburtsdatum: '2020-05-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } };
    const d = daten({
      lstb: [normalA, b],
      kinder: [kind],
      buchungen: [
        buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'riester', betragCent: euro(1925) }),
        buchung({ einkunftsart: 'privat', person: 'B', kategorie: 'riester', betragCent: euro(1000) }),
      ],
    });
    const [ra, rb] = berechneSteuer(d, paar, 2026, 'einzel');
    const zulage = (r: typeof ra) => zeileIn(r, 'festsetzung', /Altersvorsorgezulage/) ?? 0;
    const sa = (r: typeof ra) => zeileIn(r, 'sonderausgaben', /Riester/) ?? 0;
    // A: 1.925 + 175 + 300 = 2.400 → Höchstbetrag 2.100; B: 1.000 + 175 = 1.175, ohne Kinderzulage
    expect(sa(ra)).toBe(euro(2100));
    expect(sa(rb)).toBe(euro(1175));
    expect(zulage(ra)).toBe(euro(475));
    expect(zulage(rb)).toBe(euro(175));
  });

  it('Arbeitslohn ohne Lohnsteuerabzug bekommt den Arbeitnehmer-Pauschbetrag', () => {
    const d = daten({ lohnfaelle: [{ id: 'x', person: 'A', jahr: 2026, art: 'ohne_lstb', betragCent: euro(30000), beschreibung: '' }] });
    const [r] = berechneSteuer(d, allein, 2026);
    expect(r.summeEinkuenfteCent).toBe(euro(28770));
  });

  it('Steuerfreie Zuschüsse 24a/24c mindern KV/PV (freiwillig Versicherte)', () => {
    const frei = lstb('A', { 3: euro(80000), 4: euro(18000), '22a': euro(7440), '23a': euro(7440), '24a': euro(4000), '24c': euro(800), 25: euro(8000), 26: euro(1600) });
    const [r] = berechneSteuer(daten({ lstb: [frei] }), allein, 2026);
    // KV (8.000 − 4.000) × 0,96 = 3.840 + PV (1.600 − 800) = 800 → 4.640
    expect(zeileIn(r, 'sonderausgaben', /Kranken-/)).toBe(euro(4640));
  });

  it('Kirchensteuer-Vorauszahlungen zählen als gezahlte Kirchensteuer', () => {
    const d = daten({ lstb: [normalA], vorauszahlungen: [{ jahr: 2026, person: 'A', estCent: 0, soliCent: 0, kistCent: euro(400) }] });
    const [r] = berechneSteuer(d, allein, 2026);
    expect(zeileIn(r, 'sonderausgaben', /^Kirchensteuer$/)).toBe(euro(400));
  });

  it('§ 35a bei Einzelveranlagung von Ehegatten: Höchstbetrag je Person halb', () => {
    const d = daten({ lstb: [normalA, b], buchungen: [buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'handwerker', betragCent: euro(10000), arbeitskostenCent: euro(10000) })] });
    const [ra] = berechneSteuer(d, paar, 2026, 'einzel');
    expect(zeileIn(ra, 'ermaessigung', /Handwerker/)).toBe(euro(600));
    const [rz] = berechneSteuer(d, paar, 2026, 'zusammen');
    expect(zeileIn(rz, 'ermaessigung', /Handwerker/)).toBe(euro(1200));
  });

  it('Kapital: bei niedrigem Einkommen Tarif günstiger, Quellensteuer höchstens bis zur Tarifsteuer auf die Kapitalerträge', () => {
    const kleinA = lstb('A', { 3: euro(14000), 4: 0 });
    const kap: Kapitalertrag = {
      id: 'k', person: 'A', jahr: 2026, bank: 'Beispielbank', ertraegeCent: euro(3000), aktiengewinneCent: 0, aktienverlusteCent: 0, sonstigeVerlusteCent: 0,
      kapestCent: euro(100), soliCent: 0, kistCent: 0, quellensteuerCent: euro(400), sparerGenutztCent: euro(1000),
    };
    const [r] = berechneSteuer(daten({ lstb: [kleinA], kapital: [kap] }), allein, 2026);
    // zvE ohne Kapital 14.000 − 1.230 − 36 = 12.734 €; Kapital 3.000 − 1.000 Sparer-PB = 2.000 €
    expect(r.zveCent).toBe(euro(12734));
    const tarif = r.stufen.find((s) => s.id === 'tarif')!;
    expect(tarif.erklaerung).toMatch(/Kapitalerträge sind hier günstiger/);
    expect(tarif.betragCent).toBe(tarifCent(2026, euro(14734), false));
    const aufKapital = tarifCent(2026, euro(14734), false) - tarifCent(2026, euro(12734), false);
    expect(aufKapital).toBeLessThan(euro(400));
    expect(zeileIn(r, 'ermaessigung', /Quellensteuer/)).toBe(aufKapital);
  });

  it('Riester: beide mit Vertrag, Kind nur von B → Kinderzulage bei B', () => {
    const kind: Kind = { id: 'k1', name: 'Beispielkind', geburtsdatum: '2015-05-01', zuordnung: 'B', kindergeldMonate: { 2026: 12 } };
    const hochB = lstb('B', { 3: euro(60000), 4: euro(10000) });
    const d = daten({
      lstb: [normalA, hochB],
      kinder: [kind],
      buchungen: [
        buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'riester', betragCent: euro(1925) }),
        buchung({ einkunftsart: 'privat', person: 'B', kategorie: 'riester', betragCent: euro(1625) }),
      ],
    });
    const [ra, rb] = berechneSteuer(d, paar, 2026, 'einzel');
    expect(zeileIn(ra, 'festsetzung', /Altersvorsorgezulage/)).toBe(euro(175));
    expect(zeileIn(rb, 'festsetzung', /Altersvorsorgezulage/)).toBe(euro(475));
    expect(zeileIn(rb, 'sonderausgaben', /Riester/)).toBe(euro(2100));
  });

  it('Kinderbetreuung: Einzelveranlagung von Ehegatten, gemeinsames Kind → halber Höchstbetrag', () => {
    const kind: Kind = { id: 'k1', name: 'Beispielkind', geburtsdatum: '2021-05-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } };
    const d = daten({ lstb: [normalA, b], kinder: [kind], buchungen: [buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'kinderbetreuung', kindId: 'k1', betragCent: euro(10000) })] });
    const hoechst = jahreswerte(2026).kinderbetreuung.wert.hoechstbetragCent;
    expect(zeileIn(berechneSteuer(d, paar, 2026, 'einzel')[0], 'sonderausgaben', /Kinderbetreuung/)).toBe(Math.floor(hoechst / 2));
    expect(zeileIn(berechneSteuer(d, paar, 2026, 'zusammen')[0], 'sonderausgaben', /Kinderbetreuung/)).toBe(Math.min(hoechst, euro(8000)));
  });

  it('§ 33a: Einkünfte der unterstützten Person zählen nur einmal, auch wenn beide sie eintragen', () => {
    const ang = (p: 'A' | 'B'): PersonAngaben => ({ ...LEERE_ANGABEN(p, 2026), unterhaltEmpfaengerEinkuenfteCent: euro(5000) });
    const d = daten({ lstb: [normalA, b], angaben: [ang('A'), ang('B')], buchungen: [buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'unterhalt_33a', betragCent: euro(20000) })] });
    const ua = berechnungswerte(2026).unterhalt33a.wert;
    expect(zeileIn(berechneSteuer(d, paar, 2026)[0], 'agb', /§ 33a/)).toBe(ua.hoechstCent - (euro(5000) - ua.anrechnungsfreiCent));
  });

  it('Kapital-KiSt nur auf das Konto der kirchensteuerpflichtigen Person', () => {
    const h: Haushalt = { ...paar, personen: [{ id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: true }, { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: false }] };
    const kap = (person: 'A' | 'B'): Kapitalertrag => ({
      id: person, person, jahr: 2026, bank: 'Beispielbank', ertraegeCent: euro(10000), aktiengewinneCent: 0, aktienverlusteCent: 0, sonstigeVerlusteCent: 0,
      kapestCent: 0, soliCent: 0, kistCent: 0, quellensteuerCent: 0, sparerGenutztCent: 0,
    });
    const hoch = lstb('A', { 3: euro(150000), 4: euro(40000) });
    const nurB = berechneSteuer(daten({ lstb: [hoch], kapital: [kap('B')] }), h, 2026)[0];
    const nurA = berechneSteuer(daten({ lstb: [hoch], kapital: [kap('A')] }), h, 2026)[0];
    const ohne = berechneSteuer(daten({ lstb: [hoch] }), h, 2026)[0];
    // B nicht kirchensteuerpflichtig: keine KiSt auf seine Kapitalerträge
    expect(nurB.kistCent).toBe(ohne.kistCent);
    // A: 10.000 − 2.000 Sparer-PB = 8.000 €; Abgeltung 8.000 · 25 % / (1 + 0,25 · 0,09) = 1.955,99 €; KiSt 9 % = 176,03 €
    expect(nurA.kistCent - ohne.kistCent).toBe(17603);
  });
});

describe('Altersvorsorgezulage ab 2027', () => {
  const w = berechnungswerte(2027).altersvorsorgeZulage2027.wert!;
  it('Grundzulage in zwei Stufen, höchstens 540 €', () => {
    expect(altersvorsorgezulage2027(euro(360), 0, w)).toBe(euro(180));
    expect(altersvorsorgezulage2027(euro(1000), 0, w)).toBe(euro(180 + 160));
    expect(altersvorsorgezulage2027(euro(1800), 0, w)).toBe(euro(540));
    expect(altersvorsorgezulage2027(euro(3000), 0, w)).toBe(euro(540));
  });
  it('Kinderzulage je Kind 100 % des Eigenbeitrags, höchstens 300 € je Kind', () => {
    expect(altersvorsorgezulage2027(euro(1800), 2, w)).toBe(euro(540 + 600));
    expect(altersvorsorgezulage2027(euro(200), 2, w)).toBe(euro(100 + 400)); // je Kind 100 % des Eigenbeitrags, höchstens 300 €
    expect(altersvorsorgezulage2027(euro(400), 3, w)).toBe(euro(180 + 10 + 900));
  });
  it('Sonderausgaben 2027: Beitrag bis 1.800 € zuzüglich Zulage', () => {
    const a27 = lstb('A', { 3: euro(80000), 4: euro(18000) }, 2027);
    const d = daten({ lstb: [a27], buchungen: [buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'altersvorsorgedepot', betragCent: euro(2000), datum: '2027-03-01', steuerjahr: 2027 })] });
    const [r] = berechneSteuer(d, allein, 2027);
    const sa = r.stufen.find((s) => s.id === 'sonderausgaben')!.zeilen.find((z) => /Riester/.test(z.text))?.betragCent;
    expect(sa).toBe(euro(1800 + 540));
  });
});

describe('Günstigerprüfung § 31 je Kind (R 31 Abs. 1 EStR)', () => {
  it('ältestes Kind zuerst: es gibt ein Einkommen, bei dem nur für das ältere Kind der Freibetrag günstiger ist', () => {
    const kind = (id: string, geb: string): Kind => ({ id, name: id, geburtsdatum: geb, zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } });
    let gefunden = false;
    for (let lohn = 60000; lohn <= 160000 && !gefunden; lohn += 250) {
      const d = daten({ lstb: [lstb('A', { 3: euro(lohn), 4: euro(lohn * 0.25) })], kinder: [kind('Jüngeres', '2018-01-01'), kind('Älteres', '2012-01-01')] });
      const [r] = berechneSteuer(d, paar, 2026);
      const z = r.stufen.find((s) => s.id === 'zve')!.zeilen;
      if (z[0].text.includes('Freibeträge günstiger') && z[1].text.includes('Kindergeld günstiger')) {
        gefunden = true;
        expect(z[0].text.startsWith('Älteres')).toBe(true);
        expect(r.stufen.find((s) => s.id === 'festsetzung')!.zeilen.find((x) => x.text === 'Hinzurechnung Kindergeld')!.betragCent).toBe(euro(3108));
        expect(z[0].betragCent).toBe(-euro(9756));
        expect(z[1].betragCent).toBe(0);
        expect(r.kinder.map((k) => [k.kind, k.freibetragGuenstiger])).toEqual([['Älteres', true], ['Jüngeres', false]]);
        expect(r.kinder[0].ersparnisCent).toBeGreaterThan(r.kinder[0].kindergeldCent);
        expect(r.kinder[1].ersparnisCent).toBeLessThanOrEqual(r.kinder[1].kindergeldCent);
      }
      // Reihenfolge immer: älteres Kind zuerst
      expect(z[0].text.startsWith('Älteres')).toBe(true);
    }
    expect(gefunden).toBe(true);
  });
});

describe('Hinweis Versorgungsbezüge', () => {
  it('Zeile 8 > 0: Hinweis, dass der Versorgungsfreibetrag fehlt', () => {
    const [r] = berechneSteuer(daten({ lstb: [lstb('A', { 3: euro(30000), 4: euro(3000), 8: euro(30000) })] }), allein, 2026);
    expect(r.hinweise.some((h) => h.includes('Versorgungsfreibetrag'))).toBe(true);
  });
});

describe('Auswertung Vorsorge-Höchstbeträge und Kinderbetreuung (Olis Wunsch 22.12.2026)', () => {
  it('Beispiel 1: Basis-KV/PV 4.404 € über dem Höchstbetrag 1.900 € → voll abziehbar, sonstige Vorsorge 796 € wirkt nicht', () => {
    const [r] = berechneSteuer(daten({ lstb: [normalA] }), allein, 2026);
    expect(r.vorsorge).toMatchObject({
      basisBeitraegeCent: euro(9300),
      agAnteilCent: euro(4650),
      basisAbzugCent: euro(4650),
      kvPvBasisCent: euro(4404),
      sonstigeCent: euro(650 + 146), // Zeile 27 + 4 % Krankengeld-Kürzung
      hoechstSonstigeCent: euro(1900),
      abzugCent: euro(4404),
      ohneWirkungCent: euro(796),
      restCent: 0,
      betreuung: [],
    });
  });
  it('Ohne Lohn (privat versichert): Höchstbetrag 2.800 €, 1.000 € PKV + 500 € Zusatz-KV voll, 1.300 € Platz', () => {
    const d = daten({
      buchungen: [
        buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'kv_pv_privat', betragCent: euro(1000) }),
        buchung({ einkunftsart: 'privat', person: 'A', kategorie: 'sonstige_vorsorge', betragCent: euro(500) }),
      ],
    });
    const [r] = berechneSteuer(d, allein, 2026);
    expect(r.vorsorge).toMatchObject({ kvPvBasisCent: euro(1000), sonstigeCent: euro(500), hoechstSonstigeCent: euro(2800), abzugCent: euro(1500), ohneWirkungCent: 0, restCent: euro(1300) });
  });
  it('Beispiel 2: Kinderbetreuung 3.000 € → 80 % = 2.400 € je Kind', () => {
    const kind: Kind = { id: 'k1', name: 'Beispielkind', geburtsdatum: '2020-05-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } };
    const b = lstb('B', { 3: euro(20000), 4: euro(500) });
    const [r] = berechneSteuer(daten({ lstb: [normalA, b], kinder: [kind], buchungen: [buchung({ einkunftsart: 'privat', person: 'gemeinsam', kategorie: 'kinderbetreuung', kindId: 'k1', betragCent: euro(3000) })] }), paar, 2026);
    expect(r.vorsorge.betreuung).toEqual([{ kindId: 'k1', kind: 'Beispielkind', kostenCent: euro(3000), abziehbarCent: euro(2400), hoechstCent: jahreswerte(2026).kinderbetreuung.wert.hoechstbetragCent, satzProzent: 8000, zuAlt: false }]);
  });
});
