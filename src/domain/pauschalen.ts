/**
 * Rechenhilfen für Entfernungspauschale und Homeoffice-Pauschale.
 * Werte aus jahreswerte.ts. Die ausführliche Version mit Wochenmuster und
 * Kalender kommt in Phase 4 (SPEC 8.3); diese Hilfe rechnet mit Gesamtzahlen.
 */
import { formatEuro } from './geld';
import { jahreswerte } from './jahreswerte';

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
