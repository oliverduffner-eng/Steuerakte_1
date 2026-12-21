import * as XLSX from 'xlsx';
import { strFromU8, unzipSync } from 'fflate';
import type { Beleg } from '../../domain/belege';
import type { Lohnsteuerbescheinigung } from '../../domain/typen';
import { buchung, objekt, paar } from '../../domain/__tests__/hilfen';
import { erstelleBericht, html } from '../bericht';
import { erstelleExcel, excelBytes } from '../excel';
import { paketInhalt, paketZip } from '../paket';
import { anlagenZeilen, excelTag, summen, zeilenFuer } from '../tabelle';
import type { Wirtschaftsgut } from '../../domain/rechner';

const lstb: Lohnsteuerbescheinigung = { id: 'l1', person: 'A', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { '3': 4500000, '4': 600000 } };
const b1 = buchung({ id: 'x1', kategorie: 'arbeitsmittel', betragCent: 123450, anteilProzent: 5000, datum: '2026-04-15', beschreibung: 'Beispiel Laptop' });
const b2 = buchung({ id: 'x2', einkunftsart: 'vuv', objektId: 'o1', typ: 'einnahme', kategorie: 'miete', betragCent: 75000, datum: '2026-01-03' });
const b3 = buchung({ id: 'x3', kategorie: 'fortbildung', betragCent: 9999, datum: '2025-12-01', steuerjahr: 2025 });
const geloescht = buchung({ id: 'x4', betragCent: 50000, geloeschtAm: '2026-05-01T00:00:00.000Z' });
const d = { buchungen: [b1, b2, b3, geloescht], lstb: [lstb], objekte: [objekt()] };

describe('Excel (Abnahme: Beträge sind Zahlen)', () => {
  const wb = XLSX.read(excelBytes(erstelleExcel(d, paar, 2026, ['arbeitnehmer'])), { type: 'array', cellNF: true });

  it('hat Blätter je Einkunftsart, Lohnsteuer und Objekte', () => {
    expect(wb.SheetNames).toEqual(['Übersicht 2026', 'Arbeitnehmer', 'Vermietung', 'Lohnsteuer', 'Objekte']);
  });
  it('Beträge sind Zahlenzellen mit Euro-Format, Datum ist ein Datum', () => {
    const ws = wb.Sheets.Arbeitnehmer;
    expect(ws.A2).toMatchObject({ t: 'n', v: 46127, z: 'dd.mm.yyyy' });
    expect(ws.H2).toMatchObject({ t: 'n', v: 1234.5 });
    expect(ws.I2).toMatchObject({ t: 'n', v: 50 });
    expect(ws.J2).toMatchObject({ t: 'n', v: 617.25 });
    expect(ws.H2.z).toContain('€');
  });
  it('Datum als glatter Excel-Tageswert ohne Uhrzeit', () => {
    const roh = XLSX.read(excelBytes(erstelleExcel(d, paar, 2026, [])), { type: 'array' });
    expect(roh.Sheets.Arbeitnehmer.A2).toMatchObject({ t: 'n', v: 46127 });
  });
  it('gelöschte Einträge und andere Jahre fehlen', () => {
    const zeilen = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Arbeitnehmer, { header: 1 });
    expect(zeilen).toHaveLength(2);
  });
  it('Übersicht: Einkünfte Arbeitnehmer 45.000 − 1.230 = 43.770 €', () => {
    const ws = wb.Sheets['Übersicht 2026'];
    expect(ws.B2.v).toBe('Arbeitnehmer (Einkünfte)');
    expect(ws.C2).toMatchObject({ t: 'n', v: 43770 });
  });
  it('Lohnsteuer: eine Zeile je belegter Zeile', () => {
    const z = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Lohnsteuer, { header: 1 });
    expect(z.slice(1).map((r) => [r[2], r[4]])).toEqual([['3', 45000], ['4', 6000]]);
  });
});

describe('Tabelle', () => {
  it('Excel-Tageswerte (zeitzonenunabhängig)', () => {
    expect(excelTag('1900-03-01')).toBe(61);
    expect(excelTag('2026-04-15')).toBe(46127);
    expect(excelTag('2024-02-29')).toBe(45351);
  });
  it('summen nach Einnahmen und Ausgaben, angesetzter Betrag', () => {
    expect(summen(d.buchungen, 'arbeitnehmer', 2026)).toEqual({ einnahmenCent: 0, ausgabenCent: 61725, anzahl: 1 });
  });
  it('Beleg vorhanden: nein ohne Foto und Verweis, ja mit Verweis', () => {
    expect(zeilenFuer([b1], 'arbeitnehmer', 2026, paar, [])[0][10]).toBe('nein');
    expect(zeilenFuer([{ ...b1, belegVerweis: 'Ordner 2' }], 'arbeitnehmer', 2026, paar, [])[0][10]).toBe('ja');
    expect(zeilenFuer([{ ...b1, belegAnzahl: 1 }], 'arbeitnehmer', 2026, paar, [])[0][10]).toBe('ja');
  });
});

describe('Blatt „Anlagen“ (SPEC 9.1)', () => {
  // Beispiel: erfundenes Smartphone
  const handy: Wirtschaftsgut = {
    id: 'w1', einkunftsart: 'arbeitnehmer', person: 'A', bezeichnung: 'Beispiel-Smartphone', art: 'smartphone', anschaffungsdatum: '2025-04-10',
    kostenCent: 120000, anteilProzent: 5000, nutzungsdauerJahre: 5, begruendung: '',
  };
  it('AfA des Jahres, beruflicher Anteil und Restwert', () => {
    const z = anlagenZeilen([handy], 2026, paar)[0];
    expect(z[0]).toBe('Beispiel-Smartphone');
    expect(z[4]).toBe(1200);
    expect(z[8]).toBe(240); // 1.200 € / 5 Jahre
    expect(z[9]).toBe(120); // 50 %
    expect(z[10]).toBe(1200 - 180 - 240); // 2025: 9/60 = 180 €
    expect(String(z[7])).toMatch(/AfA-Tabelle/);
  });
  it('nicht vor Anschaffung und nicht nach Abgang', () => {
    expect(anlagenZeilen([handy], 2024, paar)).toHaveLength(0);
    expect(anlagenZeilen([{ ...handy, ausgeschiedenAm: '2026-06-30' }], 2027, paar)).toHaveLength(0);
    expect(anlagenZeilen([{ ...handy, ausgeschiedenAm: '2026-06-30' }], 2026, paar)[0][10]).toBe(0);
  });
  it('erscheint als eigenes Blatt in der Excel-Datei', () => {
    const wb = XLSX.read(excelBytes(erstelleExcel(d, paar, 2026, ['arbeitnehmer'], [handy])), { type: 'array' });
    expect(wb.SheetNames).toContain('Anlagen');
    expect(wb.Sheets.Anlagen.E2.v).toBe(1200);
  });
});

describe('PDF-Bericht', () => {
  const t = erstelleBericht(d, paar, 2026, ['arbeitnehmer'], '2026-12-20');
  it('enthält Hinweis, Summen und Einträge', () => {
    expect(t).toContain('keine Steuerberatung');
    expect(t).toContain('43.770,00 €');
    expect(t).toContain('617,25 €');
    expect(t).toContain('(50 %)');
    expect(t).toContain('Erstellt am 20.12.2026');
    expect(t).not.toContain('500,00 €'); // gelöschter Eintrag
  });
  it('maskiert Eingaben', () => {
    expect(html('<b>"A&B"</b>')).toBe('&lt;b&gt;&quot;A&amp;B&quot;&lt;/b&gt;');
    const r = erstelleBericht({ ...d, buchungen: [{ ...b1, beschreibung: '<script>x</script>' }] }, paar, 2026, [], '2026-12-20');
    expect(r).not.toContain('<script>');
  });
});

describe('Steuerberater-Paket (Abnahme: ZIP enthält alle Belege)', () => {
  const beleg = (id: string, ids: string[], seiten: number, art: 'bild' | 'pdf' = 'bild'): Beleg => ({
    id, aufgenommenAm: '2026-04-15T10:00:00.000Z', notiz: '', buchungIds: ids,
    dateien: Array.from({ length: seiten }, (_, i) => ({ id: `${id}d${i}`, name: `${id}-${i}.${art === 'pdf' ? 'pdf' : 'jpg'}`, art, reihenfolge: i })),
  });
  const lies = (n: string) => new TextEncoder().encode(`Inhalt ${n}`);
  const belege = [beleg('f1', ['x1', 'x2'], 1), beleg('f2', ['x1'], 2), beleg('f3', ['x2'], 1, 'pdf'), beleg('f4', ['x3'], 1)];
  const inhalt = paketInhalt(2026, new Uint8Array([1, 2]), new Uint8Array([3]), belege, d.buchungen, lies);
  const zip = unzipSync(paketZip(inhalt));

  it('enthält Excel, PDF und jede Belegseite mit sprechendem Namen', () => {
    expect(Object.keys(zip).sort()).toEqual([
      'Arbeitnehmer/2026-04-15_Arbeitnehmer_Arbeitsmittel_1234,50.jpg',
      'Arbeitnehmer/2026-04-15_Arbeitnehmer_Arbeitsmittel_1234,50_2_S1.jpg',
      'Arbeitnehmer/2026-04-15_Arbeitnehmer_Arbeitsmittel_1234,50_2_S2.jpg',
      'Steuerakte_2026.pdf',
      'Steuerakte_2026.xlsx',
      'Vermietung/2026-01-03_Vermietung_Miete-kalt_750,00.jpg',
      'Vermietung/2026-01-03_Vermietung_Miete-kalt_750,00.pdf',
    ].sort());
  });
  it('ein Foto zu zwei Buchungen liegt in beiden Ordnern', () => {
    expect(inhalt.belegPfade.filter((p) => p.datei === 'f1-0.jpg')).toHaveLength(2);
    expect(strFromU8(zip['Vermietung/2026-01-03_Vermietung_Miete-kalt_750,00.jpg'])).toBe('Inhalt f1-0.jpg');
  });
  it('gemischte Seiten mehrerer Belege an derselben Buchung überschreiben sich nicht', () => {
    const gemischt: Beleg = { ...beleg('g1', ['x1'], 2), dateien: [
      { id: 'a', name: 'g1-0.pdf', art: 'pdf', reihenfolge: 0 },
      { id: 'b', name: 'g1-1.jpg', art: 'bild', reihenfolge: 1 },
    ] };
    const r = paketInhalt(2026, new Uint8Array(), null, [gemischt, beleg('g2', ['x1'], 2)], d.buchungen, lies);
    expect(r.belegPfade).toHaveLength(4);
    expect(Object.keys(r.dateien)).toHaveLength(5);
    expect(new Set(r.belegPfade.map((p) => p.pfad)).size).toBe(4);
  });
  it('fehlende Dateien werden gemeldet', () => {
    const r = paketInhalt(2026, new Uint8Array(), null, belege, d.buchungen, (n) => (n === 'f3-0.pdf' ? null : lies(n)));
    expect(r.fehlend).toEqual(['f3-0.pdf']);
    expect(Object.keys(r.dateien)).not.toContain('Steuerakte_2026.pdf');
    expect(r.belegPfade).toHaveLength(4);
  });
  it('Belege anderer Jahre fehlen', () => {
    expect(inhalt.belegPfade.some((p) => p.datei.startsWith('f4'))).toBe(false);
    expect(inhalt.fehlend).toEqual([]);
  });
});
