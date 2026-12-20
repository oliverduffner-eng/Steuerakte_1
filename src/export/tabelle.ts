/**
 * Export-Zeilen (SPEC 9.1): reine Funktionen, aus denen Excel, PDF und Paket entstehen.
 * Beträge als Zahlen in Euro (für Excel), intern aus Cent berechnet.
 */
import { hatBeleg, sortiereBuchungen, wirksamerBetragCent } from '../domain/buchungen';
import { personName } from '../domain/haushalt';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Buchung, Einkunftsart, Haushalt, Objekt } from '../domain/typen';

export const SPALTEN = [
  'Datum',
  'Steuerjahr',
  'Person',
  'Typ',
  'Kategorie',
  'ELSTER',
  'Beschreibung',
  'Betrag',
  'Anteil %',
  'Angesetzt',
  'Beleg vorhanden',
  'Beleg-Verweis',
  'Objekt',
] as const;

export type Zelle = string | number | Date;

export const BLATT_NAME: Record<Einkunftsart, string> = {
  arbeitnehmer: 'Arbeitnehmer',
  vuv: 'Vermietung',
  par18: '§18',
  privat: 'Private Abzüge',
};

/** Cent → Euro als Zahl (genau auf 2 Nachkommastellen). */
export function euro(cent: number): number {
  return Math.round(cent) / 100;
}

/**
 * Datum YYYY-MM-DD → Date um Mitternacht Ortszeit. SheetJS rechnet in Ortszeit um,
 * so ergibt sich in jeder Zeitzone ein glatter Excel-Tageswert ohne Uhrzeit.
 */
export function alsDatum(iso: string): Date {
  const [j, m, t] = iso.split('-').map(Number);
  return new Date(j, m - 1, t);
}

export function zeilenFuer(
  buchungen: readonly Buchung[],
  einkunftsart: Einkunftsart,
  jahr: number,
  h: Haushalt,
  objekte: readonly Objekt[],
): Zelle[][] {
  return sortiereBuchungen(buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === einkunftsart && b.steuerjahr === jahr))
    .reverse()
    .map((b) => [
      alsDatum(b.datum),
      b.steuerjahr,
      personName(h, b.person),
      b.typ === 'einnahme' ? 'Einnahme' : 'Ausgabe',
      kategorieAnzeige(b.einkunftsart, b.kategorie),
      '', // ELSTER-Zuordnung folgt in Phase 4 (SPEC 9.3)
      b.beschreibung,
      euro(b.betragCent),
      b.anteilProzent / 100,
      euro(wirksamerBetragCent(b)),
      hatBeleg(b) ? 'ja' : 'nein',
      b.belegVerweis,
      b.objektId ? (objekte.find((o) => o.id === b.objektId)?.name ?? '') : '',
    ]);
}

/** Summe der Spalte „Angesetzt“ getrennt nach Einnahmen und Ausgaben (Cent). */
export function summen(buchungen: readonly Buchung[], einkunftsart: Einkunftsart, jahr: number) {
  const eigene = buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === einkunftsart && b.steuerjahr === jahr);
  const s = (typ: 'einnahme' | 'ausgabe') => eigene.filter((b) => b.typ === typ).reduce((x, b) => x + wirksamerBetragCent(b), 0);
  return { einnahmenCent: s('einnahme'), ausgabenCent: s('ausgabe'), anzahl: eigene.length };
}
