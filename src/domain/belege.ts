/**
 * Belege (SPEC 7): Aufbewahrungsfristen und Dateinamen für das Steuerberater-Paket.
 */
import { beschreibungMitBewirtung } from './bewirtung';
import { formatDeutschesDatum, heuteIso } from './datum';
import { formatEuro } from './geld';
import { kategorieAnzeige } from './kategorien';
import type { Buchung, Einkunftsart } from './typen';

export type BelegArt = 'bild' | 'pdf';

export interface BelegDatei {
  id: string;
  /** Dateiname im App-Speicher (Ordner „belege“), nie ein absoluter Pfad */
  name: string;
  art: BelegArt;
  reihenfolge: number;
}

export interface Beleg {
  id: string;
  aufgenommenAm: string;
  notiz: string;
  dateien: BelegDatei[];
  /** IDs der verknüpften Buchungen (auch solche im Papierkorb) */
  buchungIds: string[];
  geloeschtAm?: string;
  /** Frist aus endgültig gelöschten Einträgen (YYYY-MM-DD) */
  aufbewahrenBis?: string;
}

export const MODUL_NAME: Record<Einkunftsart, string> = {
  arbeitnehmer: 'Arbeitnehmer',
  vuv: 'Vermietung',
  par18: 'Paragraf18',
  privat: 'Privat',
};

export interface Aufbewahrung {
  /** true: gesetzliche Pflicht mit Enddatum */
  pflicht: boolean;
  /** Letzter Tag der Aufbewahrung (YYYY-MM-DD), nur bei Pflicht */
  bis?: string;
  text: string;
}

/**
 * Aufbewahrungsfrist für einen Beleg zu einer Buchung (ENTSCHEIDUNGEN.md, E-34):
 * - §18 (Gewinnermittlung): Buchungsbelege 8 Jahre (§ 147 Abs. 1 Nr. 4, Abs. 3 Satz 1 AO i. d. F. BEG IV),
 *   Beginn mit Schluss des Kalenderjahres, in dem der Beleg entstanden ist (§ 147 Abs. 4 AO).
 * - Arbeitnehmer, Vermietung, Privat: keine gesetzliche Pflicht, außer bei Überschusseinkünften
 *   über 500.000 € (§ 147a AO, 6 Jahre). Empfehlung: bis zur Bestandskraft des Bescheids.
 * TODO Oli prüfen
 */
export function aufbewahrung(b: Pick<Buchung, 'einkunftsart' | 'datum'>): Aufbewahrung {
  const jahr = Number(b.datum.slice(0, 4));
  if (b.einkunftsart === 'par18') {
    return {
      pflicht: true,
      bis: `${jahr + 8}-12-31`,
      text: `Aufbewahren bis 31.12.${jahr + 8} (Buchungsbeleg, 8 Jahre ab Ende ${jahr}, § 147 AO). Die Einnahmen-Überschuss-Rechnung selbst 10 Jahre. Die Frist endet nicht, solange für das Jahr die Festsetzungsfrist noch läuft (§ 147 Abs. 3 Satz 5 AO).`,
    };
  }
  return {
    pflicht: false,
    text:
      'Keine gesetzliche Aufbewahrungspflicht (außer bei Überschusseinkünften über 500.000 €, § 147a AO). Empfehlung: aufbewahren, bis der Steuerbescheid bestandskräftig ist; Kaufunterlagen bis zum Ende der Abschreibung.',
  };
}

/** Späteste Frist über alle verknüpften Buchungen; undefined, wenn keine Pflicht. */
export function aufbewahrungBis(buchungen: readonly Pick<Buchung, 'einkunftsart' | 'datum'>[]): string | undefined {
  let bis: string | undefined;
  for (const b of buchungen) {
    const a = aufbewahrung(b);
    if (a.bis && (!bis || a.bis > bis)) bis = a.bis;
  }
  return bis;
}

/** Späteste Frist eines Belegs: aus den verknüpften Einträgen und aus gelöschten Einträgen. */
export function belegFristBis(beleg: Pick<Beleg, 'aufbewahrenBis'>, buchungen: readonly Pick<Buchung, 'einkunftsart' | 'datum'>[]): string | undefined {
  const aus = aufbewahrungBis(buchungen);
  const g = beleg.aufbewahrenBis;
  if (!aus) return g;
  if (!g) return aus;
  return aus > g ? aus : g;
}

/** Läuft die Frist am Stichtag noch? */
export function fristLaeuft(bis: string | undefined, heute: string): boolean {
  return bis !== undefined && heute <= bis;
}

function sauber(t: string): string {
  return t
    .normalize('NFC')
    .replace(/[^A-Za-z0-9ÄÖÜäöüß,.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
}

/** Betrag für Dateinamen: 1234,50 (ohne Tausenderpunkt). */
export function betragFuerDateiname(cent: number): string {
  const v = cent < 0 ? '-' : '';
  const a = Math.abs(cent);
  return `${v}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`;
}

/**
 * Dateiname nach SPEC 9.2: `<Datum>_<Modul>_<Kategorie>_<Betrag>.<endung>`, Ordner je Modul.
 * `vergeben` enthält bereits benutzte Pfade; bei Gleichheit wird _2, _3 … angehängt.
 */
export function paketPfad(
  b: Pick<Buchung, 'datum' | 'einkunftsart' | 'kategorie' | 'betragCent'>,
  endung: 'jpg' | 'pdf',
  vergeben: Set<string>,
): string {
  const ordner = MODUL_NAME[b.einkunftsart];
  const basis = `${b.datum}_${ordner}_${sauber(kategorieAnzeige(b.einkunftsart, b.kategorie))}_${betragFuerDateiname(b.betragCent)}`;
  let pfad = `${ordner}/${basis}.${endung}`;
  for (let i = 2; vergeben.has(pfad); i++) pfad = `${ordner}/${basis}_${i}.${endung}`;
  vergeben.add(pfad);
  return pfad;
}

/**
 * Suche in den Belegen (Oli 23.12.2026: Belege erfassen, ansehen, suchen). Jedes Wort der Suche
 * muss vorkommen, Groß- und Kleinschreibung egal. Durchsucht werden Notiz, Aufnahmedatum
 * (TT.MM.JJJJ) und die Texte der verknüpften Einträge (Beschreibung, Kategorie, Betrag).
 */
export function belegPasst(beleg: Pick<Beleg, 'notiz' | 'aufgenommenAm' | 'buchungIds'>, suche: string, eintragTexte: (buchungId: string) => readonly string[]): boolean {
  const woerter = suche.toLocaleLowerCase('de-DE').split(/\s+/).filter(Boolean);
  if (woerter.length === 0) return true;
  const jetzt = new Date(beleg.aufgenommenAm);
  const datum = Number.isNaN(jetzt.getTime()) ? '' : formatDeutschesDatum(heuteIso(jetzt));
  const heuhaufen = [beleg.notiz, datum, ...beleg.buchungIds.flatMap((id) => eintragTexte(id))].join(' \u0000 ').toLocaleLowerCase('de-DE');
  // „1234“ soll auch „1.234,56 €“ finden: Tausenderpunkte zusätzlich ohne Punkt durchsuchen
  const ohnePunkte = heuhaufen.replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');
  return woerter.every((w) => heuhaufen.includes(w) || ohnePunkte.includes(w));
}

/** Suchtexte eines Eintrags für {@link belegPasst}. */
export function eintragSuchtexte(b: Pick<Buchung, 'beschreibung' | 'bewirtung' | 'einkunftsart' | 'kategorie' | 'betragCent' | 'datum'>): string[] {
  return [beschreibungMitBewirtung(b), kategorieAnzeige(b.einkunftsart, b.kategorie), MODUL_NAME[b.einkunftsart], formatEuro(b.betragCent), formatDeutschesDatum(b.datum)];
}
