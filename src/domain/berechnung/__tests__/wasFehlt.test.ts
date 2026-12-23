/** „Was fehlt noch?“ mit erfundenen Beispieldaten. */
import { buchung, objekt } from '../../__tests__/hilfen';
import type { Haushalt, Lohnsteuerbescheinigung } from '../../typen';
import type { Steuerdaten } from '../steuer';
import { wasFehltNoch } from '../wasFehlt';

const allein: Haushalt = { veranlagung: 'einzel', bundesland: 'NI', personen: [{ id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false }] };
const daten = (x: Partial<Steuerdaten> = {}): Steuerdaten => ({
  buchungen: [], lstb: [], objekte: [], kinder: [], kapital: [], lohnfaelle: [], angaben: [], vorauszahlungen: [], ...x,
});
const lstb: Lohnsteuerbescheinigung = { id: 'l1', person: 'A', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { 3: 4000000, 4: 500000 } };
const ids = (l: { id: string }[]) => l.map((x) => x.id);

describe('wasFehltNoch', () => {
  it('ohne Lohnsteuerbescheinigung: nur optionaler Tipp (Olis Entscheidung 22.12.2026)', () => {
    const l = wasFehltNoch(daten(), allein, 2026, ['arbeitnehmer', 'privat']);
    expect(l.find((x) => x.id === 'lstb-A')).toMatchObject({ art: 'tipp', fundstelle: '§ 41b EStG' });
  });
  it('kein Hinweis auf die Bescheinigung, wenn das Modul aus ist', () => {
    expect(ids(wasFehltNoch(daten(), allein, 2026, ['privat']))).not.toContain('lstb-A');
  });
  it('Werbungskosten unter Pauschbetrag: Restbetrag genannt', () => {
    const d = daten({ lstb: [lstb], buchungen: [buchung({ kategorie: 'fahrt', betragCent: 100000 })] });
    const h = wasFehltNoch(d, allein, 2026, ['arbeitnehmer']).find((x) => x.id === 'pb-A');
    expect(h?.text).toContain('230,00 €');
    expect(ids(wasFehltNoch(d, allein, 2026, ['arbeitnehmer']))).not.toContain('wege-A');
  });
  it('Arbeitszimmer und Homeoffice-Pauschale zugleich: wichtiger Hinweis (§ 4 Abs. 5 Satz 1 Nr. 6c Satz 3 EStG)', () => {
    const beide = daten({ buchungen: [buchung({ kategorie: 'arbeitszimmer', betragCent: 126000 }), buchung({ kategorie: 'homeoffice', betragCent: 60000 })] });
    expect(wasFehltNoch(beide, allein, 2026, ['arbeitnehmer']).find((x) => x.id === 'az-ho-A')).toMatchObject({ art: 'wichtig', ziel: '/arbeitszimmer' });
    const nurAz = daten({ buchungen: [buchung({ kategorie: 'arbeitszimmer', betragCent: 126000 })] });
    expect(ids(wasFehltNoch(nurAz, allein, 2026, ['arbeitnehmer']))).not.toContain('az-ho-A');
  });
  it('ohne Fahrten und Homeoffice: Hinweis auf Wochenmuster', () => {
    const l = wasFehltNoch(daten({ lstb: [lstb] }), allein, 2026, ['arbeitnehmer']);
    expect(l.find((x) => x.id === 'wege-A')?.ziel).toBe('/wochenmuster');
  });
  it('Pflichtveranlagung bei Lohnersatzleistungen über 410 €, nicht bei genau 410 €', () => {
    const lf = (betragCent: number) => ({ id: 'x', person: 'A' as const, jahr: 2026, art: 'elterngeld' as const, betragCent, beschreibung: '' });
    expect(ids(wasFehltNoch(daten({ lstb: [lstb], lohnfaelle: [lf(41001)] }), allein, 2026, []))).toContain('pflicht-A');
    expect(ids(wasFehltNoch(daten({ lstb: [lstb], lohnfaelle: [lf(41000)] }), allein, 2026, []))).not.toContain('pflicht-A');
  });
  it('Vermietung: fehlende AfA-Daten bzw. fehlender AfA-Eintrag', () => {
    const ohneDaten = wasFehltNoch(daten({ objekte: [objekt()] }), allein, 2026, ['vuv']);
    expect(ohneDaten.find((x) => x.id === 'afa-daten-o1')?.text).toContain('Kaufdatum');
    const voll = objekt({ kaufdatum: '2020-01-01', fertigstellungsjahr: 1990, kaufpreisCent: 30000000, gebaeudeanteilProzent: 8000 });
    expect(ids(wasFehltNoch(daten({ objekte: [voll] }), allein, 2026, ['vuv']))).toContain('afa-o1');
    const mitAfa = daten({ objekte: [voll], buchungen: [buchung({ einkunftsart: 'vuv', objektId: 'o1', kategorie: 'afa', rechner: 'afa_gebaeude' })] });
    expect(ids(wasFehltNoch(mitAfa, allein, 2026, ['vuv']))).not.toContain('afa-o1');
    // Kauf erst nach dem Jahr: kein Hinweis
    expect(ids(wasFehltNoch(daten({ objekte: [{ ...voll, kaufdatum: '2027-02-01' }] }), allein, 2026, ['vuv']))).not.toContain('afa-o1');
  });
  it('Kinderbetreuung nur bei Kind unter 14 mit Kindergeld im Jahr', () => {
    const kind = (geb: string) => ({ id: 'k', name: 'Beispielkind', geburtsdatum: geb, zuordnung: 'A' as const, kindergeldMonate: { 2026: 12 } });
    expect(wasFehltNoch(daten({ kinder: [kind('2020-01-01')] }), allein, 2026, []).find((x) => x.id === 'betreuung')?.text).toContain('80 %');
    expect(ids(wasFehltNoch(daten({ kinder: [kind('2010-01-01')] }), allein, 2026, []))).not.toContain('betreuung');
  });
  it('Einträge ohne Beleg zählen, Rechner-Einträge nicht', () => {
    const d = daten({ buchungen: [buchung({}), buchung({ belegVerweis: 'Ordner 1' }), buchung({ rechner: 'wochenmuster_fahrt' })] });
    expect(wasFehltNoch(d, allein, 2026, []).find((x) => x.id === 'belege')?.text).toContain('1 Eintrag hat');
  });
});

describe('wasFehltNoch: Kinder ohne Monatsangabe', () => {
  it('Kind ohne Angabe für das Jahr: wichtig; mit Angabe 0: kein Hinweis', () => {
    const k = (m: Record<number, number>) => ({ id: 'k', name: 'Beispielkind', geburtsdatum: '2020-01-01', zuordnung: 'A' as const, kindergeldMonate: m });
    expect(wasFehltNoch(daten({ kinder: [k({ 2025: 12 })] }), allein, 2026, []).find((x) => x.id === 'kind-k')?.art).toBe('wichtig');
    expect(ids(wasFehltNoch(daten({ kinder: [k({ 2026: 0 })] }), allein, 2026, []))).not.toContain('kind-k');
  });
});
