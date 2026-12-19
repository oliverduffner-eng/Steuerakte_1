/**
 * Steuerliche Jahreswerte (SPEC.md, Abschnitt 8).
 *
 * Jeder Wert hat einen Status:
 * - "geprueft": von Oli bestätigt (SPEC 8.1, bestätigt am 19.12.2026)
 * - "entwurf": aus einem Gesetzentwurf, noch nicht verkündet
 * - "ungeprueft": noch nicht von Oli bestätigt
 *
 * Phase 1 braucht nur den Arbeitnehmer-Pauschbetrag. Die übrigen Werte aus
 * SPEC 8.1 kommen in Phase 4 dazu (SPEC Abschnitt 13: nicht vorgreifen).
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

interface WerteJeJahr {
  arbeitnehmerPauschbetragCent: Jahreswert<number>;
}

const ANPB_QUELLE = '§ 9a Satz 1 Nr. 1 Buchst. a EStG';

const WERTE: Record<Steuerjahr, WerteJeJahr> = {
  2023: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: `${ANPB_QUELLE} i. d. F. JStG 2022` },
  },
  2024: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
  },
  2025: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
  },
  2026: {
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
  },
  2027: {
    arbeitnehmerPauschbetragCent: {
      wert: 143000,
      status: 'entwurf',
      quelle: 'Einkommensteuerreformgesetz 2027, Regierungsentwurf (1. Lesung 08.10.2026), noch nicht verkündet',
    },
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
