/** Excel-Datei (SPEC 9.1) mit SheetJS: ein Blatt je Einkunftsart, Lohnsteuer und Übersicht. */
import { eigentumImJahr } from '../domain/buchungen';
import * as XLSX from 'xlsx';
import { einkuenfteHaushalt, type Datenbestand } from '../domain/berechnung/einkuenfte';
import { formatProzent } from '../domain/geld';
import type { Einkunftsart, Haushalt } from '../domain/typen';
import { zeilenFuerJahr } from '../domain/lohnsteuer';
import type { Wirtschaftsgut } from '../domain/rechner';
import { ANLAGEN_SPALTEN, anlagenZeilen, BLATT_NAME, euro, SPALTEN, zeilenFuer, type Zelle } from './tabelle';

const EURO_FORMAT = '#,##0.00 "€"';
const DATUM_FORMAT = 'dd.mm.yyyy';

function blatt(kopf: readonly string[], zeilen: Zelle[][], euroSpalten: number[], datumSpalten: number[] = [], breiten?: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([[...kopf], ...zeilen]);
  for (let r = 1; r <= zeilen.length; r++) {
    for (const c of euroSpalten) {
      const z = ws[XLSX.utils.encode_cell({ r, c })];
      if (z && z.t === 'n') z.z = EURO_FORMAT;
    }
    for (const c of datumSpalten) {
      const z = ws[XLSX.utils.encode_cell({ r, c })];
      if (z && z.t === 'n') z.z = DATUM_FORMAT;
    }
  }
  if (breiten) ws['!cols'] = breiten.map((wch) => ({ wch }));
  return ws;
}

export function erstelleExcel(
  d: Datenbestand,
  h: Haushalt,
  jahr: number,
  module: readonly Einkunftsart[],
  anlagen: readonly Wirtschaftsgut[] = [],
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const e = einkuenfteHaushalt(d, h, jahr);
  const name = (id: string) => h.personen.find((p) => p.id === id)?.name ?? id;

  // Übersicht
  const ueb: Zelle[][] = [];
  for (const p of e.jePerson) {
    ueb.push([name(p.person), 'Arbeitnehmer (Einkünfte)', euro(p.hatArbeitnehmer ? p.arbeitnehmer.einkuenfteCent : 0)]);
    ueb.push([name(p.person), 'Vermietung (Einkünfte)', euro(p.vuvCent)]);
    ueb.push([name(p.person), '§18 (Gewinn)', euro(p.par18.gewinnCent)]);
    ueb.push([name(p.person), 'Summe der Einkünfte', euro(p.summeCent)]);
  }
  if (h.personen.length > 1) ueb.push(['Beide', 'Summe der Einkünfte', euro(e.summeCent)]);
  ueb.push([]);
  ueb.push(['Hinweis', 'Organisationshilfe, keine Steuerberatung und keine amtliche Berechnung.', '']);
  XLSX.utils.book_append_sheet(wb, blatt(['Person', 'Position', 'Betrag'], ueb, [2], [], [18, 40, 16]), `Übersicht ${jahr}`);

  for (const m of (['arbeitnehmer', 'vuv', 'par18'] as const).filter((x) => module.includes(x) || d.buchungen.some((b) => b.einkunftsart === x && b.steuerjahr === jahr))) {
    XLSX.utils.book_append_sheet(
      wb,
      blatt(SPALTEN, zeilenFuer(d.buchungen, m, jahr, h, d.objekte), [7, 9], [0], [12, 10, 14, 10, 28, 10, 32, 12, 9, 12, 8, 24, 20]),
      BLATT_NAME[m],
    );
  }

  // Lohnsteuerbescheinigungen: eine Zeile je Bescheinigung und belegter Zeile
  const lstb: Zelle[][] = [];
  const texte = new Map(zeilenFuerJahr(jahr).map((z) => [z.nr, z.text]));
  for (const l of d.lstb.filter((x) => x.jahr === jahr)) {
    for (const [nr, cent] of Object.entries(l.zeilen)) lstb.push([name(l.person), l.arbeitgeber, nr, texte.get(nr) ?? '', euro(cent)]);
  }
  if (lstb.length) XLSX.utils.book_append_sheet(wb, blatt(['Person', 'Arbeitgeber', 'Zeile', 'Bezeichnung', 'Betrag'], lstb, [4], [], [14, 24, 6, 60, 14]), 'Lohnsteuer');

  // Objekte
  const obj: Zelle[][] = d.objekte.map((o) => [
    o.name,
    eigentumImJahr(o, jahr).map((x) => `${name(x.person)} ${formatProzent(x.anteilProzent)}`).join(', '),
    o.vermieteterAnteilProzent / 100,
  ]);
  if (obj.length) XLSX.utils.book_append_sheet(wb, blatt(['Objekt', 'Eigentum', 'Vermietet %'], obj, [], [], [28, 36, 12]), 'Objekte');

  // Anlagenverzeichnis (SPEC 9.1)
  const anl = anlagenZeilen(anlagen, jahr, h);
  if (anl.length) {
    XLSX.utils.book_append_sheet(wb, blatt(ANLAGEN_SPALTEN, anl, [4, 8, 9, 10], [3, 11], [28, 12, 14, 12, 12, 10, 10, 40, 12, 12, 12, 12]), 'Anlagen');
  }
  return wb;
}

/** Excel-Datei als Bytes. */
export function excelBytes(wb: XLSX.WorkBook): Uint8Array {
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
}
