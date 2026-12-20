/**
 * Steuerliche Jahreswerte (SPEC.md, Abschnitt 8).
 *
 * Jeder Wert hat einen Status:
 * - "geprueft": von Oli bestätigt (SPEC 8.1, bestätigt am 19.12.2026)
 * - "entwurf": aus einem Gesetzentwurf, noch nicht verkündet
 * - "ungeprueft": noch nicht von Oli bestätigt
 *
 * Phase 1 braucht Arbeitnehmer-Pauschbetrag, Entfernungs- und Homeoffice-Pauschale
 * (Rechenhilfe im Formular). Die übrigen Werte aus SPEC 8.1 kommen in Phase 4.
 */

export type WertStatus = 'ungeprueft' | 'entwurf' | 'geprueft';

export interface Jahreswert<T> {
  wert: T;
  status: WertStatus;
  quelle: string;
}

/** Steuerjahre, für die die App Werte kennt. Neue Jahre kommen per App-Update. */
export const UNTERSTUETZTE_JAHRE = [2023, 2024, 2025, 2026, 2027] as const;
export type Steuerjahr = (typeof UNTERSTUETZTE_JAHRE)[number];

export function istUnterstuetztesJahr(jahr: number): jahr is Steuerjahr {
  return (UNTERSTUETZTE_JAHRE as readonly number[]).includes(jahr);
}

/** Nächstliegendes unterstütztes Jahr (für die Vorauswahl in der Kopfzeile). */
export function naechstesUnterstuetztesJahr(jahr: number): Steuerjahr {
  const erstes = UNTERSTUETZTE_JAHRE[0];
  const letztes = UNTERSTUETZTE_JAHRE[UNTERSTUETZTE_JAHRE.length - 1];
  if (jahr <= erstes) return erstes;
  if (jahr >= letztes) return letztes;
  return jahr as Steuerjahr;
}

export interface Entfernungspauschale {
  /** Satz je vollem Entfernungskilometer und Arbeitstag für die ersten 20 km, in Cent */
  bis20KmCent: number;
  /** Satz ab dem 21. Kilometer, in Cent */
  ab21KmCent: number;
  /** Höchstbetrag im Jahr, wenn kein eigener oder überlassener Pkw genutzt wird, in Cent */
  hoechstbetragOhnePkwCent: number;
}

export interface HomeofficePauschale {
  jeTagCent: number;
  hoechstbetragCent: number;
}

export interface Kleinunternehmergrenzen {
  /** Gesamtumsatz im Vorjahr höchstens */
  vorjahrCent: number;
  /** Gesamtumsatz im laufenden Jahr höchstens (bis 2024: voraussichtlich; ab 2025: tatsächlich) */
  laufendCent: number;
}

interface WerteJeJahr {
  arbeitnehmerPauschbetragCent: Jahreswert<number>;
  uebungsleiterFreibetragCent: Jahreswert<number>;
  ehrenamtspauschaleCent: Jahreswert<number>;
  kleinunternehmer: Jahreswert<Kleinunternehmergrenzen>;
  entfernungspauschale: Jahreswert<Entfernungspauschale>;
  homeofficePauschale: Jahreswert<HomeofficePauschale>;
}

const ANPB_QUELLE = '§ 9a Satz 1 Nr. 1 Buchst. a EStG';
const EP_QUELLE = '§ 9 Abs. 1 Satz 3 Nr. 4 EStG; SPEC 8.1 (von Oli bestätigt)';
const HO_QUELLE = '§ 4 Abs. 5 Satz 1 Nr. 6c EStG; SPEC 8.1 (von Oli bestätigt)';

const EP_STAFFEL: Jahreswert<Entfernungspauschale> = {
  wert: { bis20KmCent: 30, ab21KmCent: 38, hoechstbetragOhnePkwCent: 450000 },
  status: 'geprueft',
  quelle: EP_QUELLE,
};
const EP_EINHEITLICH: Jahreswert<Entfernungspauschale> = {
  wert: { bis20KmCent: 38, ab21KmCent: 38, hoechstbetragOhnePkwCent: 450000 },
  status: 'geprueft',
  quelle: EP_QUELLE,
};
const HO: Jahreswert<HomeofficePauschale> = {
  wert: { jeTagCent: 600, hoechstbetragCent: 126000 },
  status: 'geprueft',
  quelle: HO_QUELLE,
};

const UL_QUELLE = '§ 3 Nr. 26 EStG; SPEC 8.1 (von Oli bestätigt)';
const EA_QUELLE = '§ 3 Nr. 26a EStG; SPEC 8.1 (von Oli bestätigt)';
const KU_QUELLE = '§ 19 Abs. 1 UStG; SPEC 8.1 (von Oli bestätigt)';
const g = <T>(wert: T, quelle: string): Jahreswert<T> => ({ wert, status: 'geprueft', quelle });
const KU_ALT = g({ vorjahrCent: 2200000, laufendCent: 5000000 }, KU_QUELLE);
const KU_NEU = g({ vorjahrCent: 2500000, laufendCent: 10000000 }, KU_QUELLE);

const WERTE: Record<Steuerjahr, WerteJeJahr> = {
  2023: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: `${ANPB_QUELLE} i. d. F. JStG 2022` },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_ALT,
  },
  2024: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_ALT,
  },
  2025: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
  2026: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_EINHEITLICH,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(330000, UL_QUELLE),
    ehrenamtspauschaleCent: g(96000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
  2027: {
    arbeitnehmerPauschbetragCent: {
      wert: 143000,
      status: 'entwurf',
      quelle: 'Einkommensteuerreformgesetz 2027, Regierungsentwurf (1. Lesung 08.10.2026), noch nicht verkündet',
    },
    entfernungspauschale: EP_EINHEITLICH,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(330000, UL_QUELLE),
    ehrenamtspauschaleCent: g(96000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
};

export function jahreswerte(jahr: number): WerteJeJahr {
  if (!istUnterstuetztesJahr(jahr)) {
    throw new Error(`Für ${jahr} liegen keine Jahreswerte vor.`);
  }
  return WERTE[jahr];
}

export function statusText(status: WertStatus): string | null {
  switch (status) {
    case 'geprueft':
      return null;
    case 'entwurf':
      return 'Gesetzentwurf, noch nicht beschlossen';
    case 'ungeprueft':
      return 'Wert noch nicht geprüft';
  }
}
