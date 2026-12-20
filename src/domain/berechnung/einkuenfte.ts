/**
 * Einkünfte je Person (SPEC 6.2). Reine Funktionen, alle Beträge in Cent.
 * Bei Zusammenveranlagung werden die Einkünfte erst je Ehegatte ermittelt
 * und dann zusammengerechnet (§ 26b EStG).
 */
import { wirksamerBetragCent } from '../buchungen';
import { summeZeile } from '../lohnsteuer';
import { par18Ergebnis, type Par18Ergebnis } from '../par18';
import type { Buchung, Haushalt, Lohnsteuerbescheinigung, Objekt, PersonId } from '../typen';
import { einkuenfteVuv } from '../vuv';
import { werbungskostenVergleich, type WerbungskostenVergleich } from '../werbungskosten';

export interface ArbeitnehmerEinkuenfte {
  /** Summe Zeile 3 aller Lohnsteuerbescheinigungen */
  arbeitslohnCent: number;
  /** Erfasste Werbungskosten vor Anrechnung der Arbeitgeberleistungen */
  werbungskostenErfasstCent: number;
  /** Anrechnung steuerfreier/pauschal versteuerter Arbeitgeberleistungen (E-25) */
  anrechnung: { fahrtCent: number; reisekostenCent: number; dhhCent: number; summeCent: number };
  vergleich: WerbungskostenVergleich;
  einkuenfteCent: number;
}

/**
 * Arbeitgeberleistungen laut Lohnsteuerbescheinigung mindern die zugehörigen Werbungskosten,
 * höchstens bis 0 je Bereich (ENTSCHEIDUNGEN.md, E-25):
 * - Zeilen 17 + 18 → Entfernungspauschale (§ 9 Abs. 1 Satz 3 Nr. 4 Satz 5 EStG, § 40 Abs. 2 Satz 3 EStG)
 * - Zeile 20 → Reisekosten/Verpflegung (§ 3c Abs. 1, § 3 Nr. 13/16 EStG)
 * - Zeile 21 → doppelte Haushaltsführung (§ 3c Abs. 1, § 3 Nr. 13/16 EStG)
 */
export function einkuenfteArbeitnehmer(
  buchungen: readonly Buchung[],
  lstb: readonly Lohnsteuerbescheinigung[],
  jahr: number,
  person: PersonId,
): ArbeitnehmerEinkuenfte {
  const eigene = buchungen.filter(
    (b) => !b.geloeschtAm && b.einkunftsart === 'arbeitnehmer' && b.steuerjahr === jahr && b.person === person,
  );
  const summeKat = (k: string) => eigene.filter((b) => b.kategorie === k).reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const erfasst = eigene.reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const z = (nr: string) => summeZeile(lstb, person, jahr, nr);
  const fahrt = Math.min(z('17') + z('18'), Math.max(0, summeKat('fahrt')));
  const reise = Math.min(z('20'), Math.max(0, summeKat('reisekosten')));
  const dhh = Math.min(z('21'), Math.max(0, summeKat('dhh')));
  const anrechnung = fahrt + reise + dhh;
  const arbeitslohn = z('3');
  const vergleich = werbungskostenVergleich(erfasst - anrechnung, jahr, arbeitslohn);
  return {
    arbeitslohnCent: arbeitslohn,
    werbungskostenErfasstCent: erfasst,
    anrechnung: { fahrtCent: fahrt, reisekostenCent: reise, dhhCent: dhh, summeCent: anrechnung },
    vergleich,
    einkuenfteCent: arbeitslohn - vergleich.abzugCent,
  };
}

export interface EinkuenftePerson {
  person: PersonId;
  arbeitnehmer: ArbeitnehmerEinkuenfte;
  /** true, wenn es Lohn oder Werbungskosten gibt (sonst kein Pauschbetrag anzeigen) */
  hatArbeitnehmer: boolean;
  vuvCent: number;
  par18: Par18Ergebnis;
  summeCent: number;
}

export interface Datenbestand {
  buchungen: readonly Buchung[];
  lstb: readonly Lohnsteuerbescheinigung[];
  objekte: readonly Objekt[];
}

export function einkuenftePerson(d: Datenbestand, jahr: number, person: PersonId): EinkuenftePerson {
  const an = einkuenfteArbeitnehmer(d.buchungen, d.lstb, jahr, person);
  const hatAn = an.arbeitslohnCent !== 0 || an.werbungskostenErfasstCent !== 0 ||
    d.lstb.some((l) => l.person === person && l.jahr === jahr);
  const anCent = hatAn ? an.einkuenfteCent : 0;
  const vuv = einkuenfteVuv(d.objekte, d.buchungen, jahr, person);
  const p18 = par18Ergebnis(d.buchungen, jahr, person);
  return {
    person,
    arbeitnehmer: an,
    hatArbeitnehmer: hatAn,
    vuvCent: vuv,
    par18: p18,
    // Verluste werden mit positiven Einkünften verrechnet (horizontaler Verlustausgleich, § 2 Abs. 3 EStG).
    summeCent: anCent + vuv + p18.gewinnCent,
  };
}

export interface EinkuenfteHaushalt {
  jePerson: EinkuenftePerson[];
  /** Summe aller Personen; bei Einzelveranlagung nur zur Information */
  summeCent: number;
}

export function einkuenfteHaushalt(d: Datenbestand, h: Haushalt, jahr: number): EinkuenfteHaushalt {
  const jePerson = h.personen.map((p) => einkuenftePerson(d, jahr, p.id));
  return { jePerson, summeCent: jePerson.reduce((s, e) => s + e.summeCent, 0) };
}
