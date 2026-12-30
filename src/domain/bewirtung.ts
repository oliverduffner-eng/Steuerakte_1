/**
 * Bewirtungsbeleg (Oli 30.12.2026: „wie so ein Beleg auszusehen hat, was genau draufstehen muss“).
 * Abzugssatz und Betragsgrenze stehen in jahreswerte.ts. Entscheidungen: ENTSCHEIDUNGEN.md, E-82.
 *
 * Grundlage: § 4 Abs. 5 Satz 1 Nr. 2 EStG (für Werbungskosten über § 9 Abs. 5 EStG), getrennte
 * Aufzeichnung nach § 4 Abs. 7 EStG (nur Betriebsausgaben),
 * BMF-Schreiben vom 19.11.2025 (Bewirtungen ab 2025). TODO Oli prüfen: alle Texte.
 */
import { formatEuro, formatProzent, VOLLER_ANTEIL } from './geld';
import { istUnterstuetztesJahr, jahreswerte, naechstesUnterstuetztesJahr } from './jahreswerte';
import type { Bewirtung, BewirtungKreis, Buchung } from './typen';

export const KREIS_OPTIONEN: { wert: BewirtungKreis; titel: string }[] = [
  { wert: 'geschaeftlich', titel: 'Kunden, Geschäftspartner' },
  { wert: 'kollegen', titel: 'Nur Kollegen, Mitarbeiter' },
];

const werte = (jahr: number) => jahreswerte(istUnterstuetztesJahr(jahr) ? jahr : naechstesUnterstuetztesJahr(jahr)).bewirtung.wert;

/**
 * Abziehbarer Anteil: bei geschäftlichem Anlass 70 %, bei reiner Bewirtung von Kollegen oder
 * eigenen Mitarbeitern voll (kein „geschäftlicher Anlass“, BFH vom 19.06.2008, VI R 33/07).
 */
export function bewirtungAnteil(kreis: BewirtungKreis, jahr: number): number {
  return kreis === 'kollegen' ? VOLLER_ANTEIL : werte(jahr).abzugProzent;
}

/** Welche eigenen Angaben fehlen noch? Leer = vollständig. */
export function fehlendeBewirtungsangaben(b: Pick<Bewirtung, 'anlass' | 'teilnehmer'> | undefined): string[] {
  const l: string[] = [];
  if (!b?.anlass.trim()) l.push('Anlass');
  if (!b?.teilnehmer.trim()) l.push('Teilnehmer');
  return l;
}

/** Kopie eines Eintrags: Anlass, Teilnehmer und Fundort des Belegs gehören zum einzelnen Essen und bleiben leer. */
export function bewirtungFuerKopie<X extends { bewirtung?: Bewirtung; belegVerweis: string }>(v: X): X {
  return v.bewirtung ? { ...v, belegVerweis: '', bewirtung: { kreis: v.bewirtung.kreis, anlass: '', teilnehmer: '' } } : v;
}

/** Beschreibung mit Anlass und Teilnehmern (Export, Bericht, Suche). */
export function beschreibungMitBewirtung(b: Pick<Buchung, 'beschreibung' | 'bewirtung'>): string {
  const w = b.bewirtung;
  return [b.beschreibung, w?.anlass ? `Anlass: ${w.anlass}` : '', w?.teilnehmer ? `Teilnehmer: ${w.teilnehmer}` : ''].filter(Boolean).join(' · ');
}

export interface Pruefpunkt {
  titel: string;
  text: string;
}

export interface Pruefliste {
  /** Muss das Restaurant auf die Rechnung drucken */
  rechnung: Pruefpunkt[];
  /** Zusätzlich über der Kleinbetragsgrenze */
  ueberGrenze: Pruefpunkt[];
  /** Ergänzt der Gastgeber selbst */
  eigene: Pruefpunkt[];
  grenzeText: string;
  abzugText: string;
}

/** Pflichtangaben für das Steuerjahr. */
export function bewirtungPruefliste(jahr: number): Pruefliste {
  const w = werte(jahr);
  return {
    grenzeText: formatEuro(w.kleinbetragCent).replace(',00', ''),
    abzugText: formatProzent(w.abzugProzent),
    rechnung: [
      { titel: 'Name und Anschrift des Restaurants', text: 'Vollständig, meist oben auf dem Bon.' },
      { titel: 'Datum', text: 'Ausstellungsdatum und Tag der Bewirtung.' },
      { titel: 'Speisen und Getränke einzeln', text: 'Zum Beispiel „Menü 1“ oder „Tagesgericht 2“. Nur „Speisen und Getränke“ reicht nicht.' },
      { titel: 'Rechnungsbetrag und Steuersatz', text: 'Gesamtbetrag inklusive Umsatzsteuer und der Steuersatz.' },
      {
        titel: 'Gedruckter Kassenbon mit TSE-Angaben',
        text: 'Mit Transaktionsnummer und Seriennummern oder QR-Code. Ein handgeschriebener Bewirtungsbeleg des Restaurants reicht nicht. Steht „TSE ausgefallen“ auf dem Bon, ist das unschädlich.',
      },
    ],
    ueberGrenze: [
      { titel: 'Dein Name und deine Anschrift', text: 'Vom Restaurant auf die Rechnung geschrieben, am besten gedruckt. Gleich beim Bezahlen darum bitten. Selbst ergänzen reicht nicht.' },
      { titel: 'Steuernummer oder USt-IdNr. des Restaurants', text: 'Eine von beiden genügt.' },
      { titel: 'Rechnungsnummer', text: 'Fortlaufend, vom Restaurant vergeben.' },
      { titel: 'Nettobetrag und Umsatzsteuer', text: 'Getrennt nach Steuersätzen.' },
    ],
    eigene: [
      { titel: 'Anlass, konkret', text: 'Zum Beispiel „Besprechung Angebot Website mit Muster GmbH“. „Geschäftsessen“ oder „Arbeitsgespräch“ reicht nicht.' },
      { titel: 'Alle Teilnehmer mit Namen', text: 'Auch du selbst.' },
      { titel: 'Trinkgeld', text: 'Wenn es nicht auf dem Bon steht: Betrag notieren und vom Restaurant quittieren lassen.' },
      { titel: 'Datum und deine Unterschrift', text: 'Möglichst noch am selben Tag. Die Eingabe in der App ersetzt die Unterschrift nicht.' },
    ],
  };
}
