/**
 * Rechenhilfen für Entfernungspauschale und Homeoffice-Pauschale.
 * Werte aus jahreswerte.ts. Die ausführliche Version mit Wochenmuster und
 * Kalender kommt in Phase 4 (SPEC 8.3); diese Hilfe rechnet mit Gesamtzahlen.
 */
import { istGueltigesIsoDatum } from './datum';
import { formatEuro } from './geld';
import { feiertage, plusTage, wochentag } from './feiertage';
import { jahreswerte } from './jahreswerte';
import type { Bundesland } from './typen';

export const MAX_TAGE = 366;
export const MAX_KM = 1000; // Plausibilitätsgrenze gegen Tippfehler, keine gesetzliche Grenze

export interface EntfernungsErgebnis {
  betragCent: number;
  /** Betrag vor dem Höchstbetrag */
  ungekapptCent: number;
  gekappt: boolean;
  beschreibung: string;
  rechenweg: string;
}

/**
 * Entfernungspauschale = Arbeitstage × volle Entfernungskilometer × Satz.
 * Satz nach Jahr (bis 2025: 0,30 € für km 1–20, 0,38 € ab km 21; ab 2026: 0,38 € ab km 1).
 * Höchstens 4.500 € im Jahr, außer bei Nutzung eines eigenen oder überlassenen Pkw.
 * § 9 Abs. 1 Satz 3 Nr. 4 EStG: nur volle Kilometer der kürzesten Straßenverbindung.
 */
export function entfernungspauschale(
  jahr: number,
  kmEinfach: number,
  arbeitstage: number,
  mitPkw: boolean,
): EntfernungsErgebnis {
  if (!Number.isInteger(kmEinfach) || kmEinfach < 1 || kmEinfach > MAX_KM) {
    throw new Error('Entfernung: bitte volle Kilometer zwischen 1 und 1000.');
  }
  if (!Number.isInteger(arbeitstage) || arbeitstage < 1 || arbeitstage > MAX_TAGE) {
    throw new Error('Arbeitstage: bitte eine Zahl zwischen 1 und 366.');
  }
  const ep = jahreswerte(jahr).entfernungspauschale.wert;
  const km20 = Math.min(kmEinfach, 20);
  const kmRest = Math.max(0, kmEinfach - 20);
  const jeTag = km20 * ep.bis20KmCent + kmRest * ep.ab21KmCent;
  const ungekappt = jeTag * arbeitstage;
  const gekappt = !mitPkw && ungekappt > ep.hoechstbetragOhnePkwCent;
  const betrag = gekappt ? ep.hoechstbetragOhnePkwCent : ungekappt;

  const satz = formatEuro;
  const teile =
    kmRest > 0 && ep.bis20KmCent !== ep.ab21KmCent
      ? `${arbeitstage} Tage × (20 km × ${satz(ep.bis20KmCent)} + ${kmRest} km × ${satz(ep.ab21KmCent)})`
      : `${arbeitstage} Tage × ${kmEinfach} km × ${satz(ep.bis20KmCent)}`;
  return {
    betragCent: betrag,
    ungekapptCent: ungekappt,
    gekappt,
    beschreibung: `Pendlerpauschale ${kmEinfach} km × ${arbeitstage} Tage${mitPkw ? '' : ' (ohne Pkw)'}`,
    rechenweg: `${teile} = ${formatEuro(ungekappt)}${gekappt ? `, begrenzt auf ${formatEuro(betrag)} (ohne eigenen Pkw)` : ''}`,
  };
}

export interface HomeofficeErgebnis {
  betragCent: number;
  gekappt: boolean;
  beschreibung: string;
  rechenweg: string;
}

/** Homeoffice-Pauschale = Tage × 6 €, höchstens 1.260 € im Jahr (§ 4 Abs. 5 Satz 1 Nr. 6c EStG). */
export function homeofficePauschale(jahr: number, tage: number): HomeofficeErgebnis {
  if (!Number.isInteger(tage) || tage < 1 || tage > MAX_TAGE) {
    throw new Error('Homeoffice-Tage: bitte eine Zahl zwischen 1 und 366.');
  }
  const ho = jahreswerte(jahr).homeofficePauschale.wert;
  const ungekappt = tage * ho.jeTagCent;
  const gekappt = ungekappt > ho.hoechstbetragCent;
  const betrag = gekappt ? ho.hoechstbetragCent : ungekappt;
  return {
    betragCent: betrag,
    gekappt,
    beschreibung: `Homeoffice-Pauschale ${tage} Tage`,
    rechenweg: `${tage} Tage × ${formatEuro(ho.jeTagCent)} = ${formatEuro(ungekappt)}${
      gekappt ? `, begrenzt auf ${formatEuro(betrag)}` : ''
    }`,
  };
}

/** Liest km und Tage aus einer von der Rechenhilfe erzeugten Beschreibung („Pendlerpauschale 25 km × 230 Tage“). */
export function rechenhilfeStart(beschreibung: string): { km: string; tage: string; mitPkw: boolean } {
  const p = /^Pendlerpauschale (\d{1,4}) km × (\d{1,3}) Tage( \(ohne Pkw\))?$/.exec(beschreibung.trim());
  if (p) return { km: p[1], tage: p[2], mitPkw: !p[3] };
  const h = /^Homeoffice-Pauschale (\d{1,3}) Tage$/.exec(beschreibung.trim());
  return { km: '', tage: h ? h[1] : '', mitPkw: true };
}

export interface BuerotageErgebnis {
  tage: number;
  /** Arbeitstage Mo–Fr ohne Feiertage des Landes */
  werktage: number;
  rechenweg: string;
}

/**
 * Bürotage vereinfacht schätzen (Olis Wunsch 22./23.12.2026: nur Anzahl Urlaubs- und Krankheitstage, kein Datum;
 * Zeitraum von–bis, z. B. bei Jobwechsel). Arbeitstage Mo–Fr im Zeitraum ohne gesetzliche Feiertage des Landes
 * × Bürotage je Woche ÷ 5 (kaufmännisch gerundet), danach abzüglich Urlaub und Krankheit in eigenen
 * Bürotagen (E-70). TODO Oli prüfen.
 */
export function buerotageSchaetzen(
  jahr: number,
  land: Bundesland,
  e: { tageProWoche: number; urlaub: number; krankheit: number; von?: string; bis?: string },
): BuerotageErgebnis {
  if (!Number.isInteger(e.tageProWoche) || e.tageProWoche < 1 || e.tageProWoche > 5) throw new Error('Bürotage je Woche: bitte 1 bis 5.');
  if (!Number.isInteger(e.urlaub) || e.urlaub < 0 || !Number.isInteger(e.krankheit) || e.krankheit < 0) throw new Error('Urlaub und Krankheit: bitte ganze Tage.');
  const von = e.von ?? `${jahr}-01-01`;
  const bis = e.bis ?? `${jahr}-12-31`;
  if (!istGueltigesIsoDatum(von) || !istGueltigesIsoDatum(bis)) throw new Error('Zeitraum: bitte gültige Daten eingeben.');
  if (!von.startsWith(String(jahr)) || !bis.startsWith(String(jahr))) throw new Error(`Der Zeitraum muss im Jahr ${jahr} liegen.`);
  if (von > bis) throw new Error('Der Zeitraum endet vor seinem Beginn.');
  const n = (z: number, eins: string, mehr: string) => `${z} ${z === 1 ? eins : mehr}`;
  const feier = new Set(feiertage(jahr, land).map((f) => f.datum));
  let werktage = 0;
  for (let d = von; d <= bis; d = plusTage(d, 1)) {
    const w = wochentag(d);
    if (w >= 1 && w <= 5 && !feier.has(d)) werktage++;
  }
  // Urlaub und Krankheit in eigenen Bürotagen (bei Teilzeit nicht hochgerechnet), daher erst nach der Wochen-Quote abziehen
  const buero = Math.round((werktage * e.tageProWoche) / 5);
  const tage = buero - e.urlaub - e.krankheit;
  if (tage < 0) throw new Error('Urlaub und Krankheit sind zusammen mehr als die Bürotage im Zeitraum.');
  const ganzesJahr = von === `${jahr}-01-01` && bis === `${jahr}-12-31`;
  const dt = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  const zeitraum = ganzesJahr ? `${jahr}` : `${dt(von)}–${dt(bis)}${jahr}`;
  const anteil = e.tageProWoche === 5 ? '' : ` × ${e.tageProWoche}/5 = ${n(buero, 'Bürotag', 'Bürotage')}`;
  return {
    tage,
    werktage,
    rechenweg: `${n(werktage, 'Arbeitstag', 'Arbeitstage')} ${zeitraum}${anteil} − ${e.urlaub} Urlaub − ${e.krankheit} Krankheit = ${n(tage, 'Tag', 'Tage')}`,
  };
}
