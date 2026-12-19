/**
 * Vergleich der Werbungskosten mit dem Arbeitnehmer-Pauschbetrag (§ 9a EStG).
 * Der Pauschbetrag gilt je Arbeitnehmer, bei Ehegatten also für jeden einzeln.
 *
 * Die Begrenzung auf die Höhe der Einnahmen (§ 9a Satz 2 EStG) kommt mit der
 * Lohnsteuerbescheinigung in Phase 2 dazu; dafür gibt es den optionalen
 * Parameter `arbeitslohnCent`.
 */
import { jahreswerte, type WertStatus } from './jahreswerte';

export interface WerbungskostenVergleich {
  /** Summe der erfassten Werbungskosten, nach Minderungen, nicht unter 0. */
  werbungskostenCent: number;
  pauschbetragCent: number;
  pauschbetragStatus: WertStatus;
  /** Was steuerlich abgezogen wird: der höhere der beiden Werte. */
  abzugCent: number;
  /** true, wenn die erfassten Werbungskosten über dem Pauschbetrag liegen. */
  einzelnachweisLohnt: boolean;
  /** Betrag über dem Pauschbetrag (0, wenn darunter). */
  ueberPauschbetragCent: number;
  /** Betrag, der bis zum Pauschbetrag fehlt (0, wenn darüber). */
  bisPauschbetragCent: number;
}

export function werbungskostenVergleich(
  summeWirksamCent: number,
  jahr: number,
  arbeitslohnCent?: number,
): WerbungskostenVergleich {
  if (!Number.isSafeInteger(summeWirksamCent)) throw new Error('Ungültige Summe');
  const pb = jahreswerte(jahr).arbeitnehmerPauschbetragCent;
  // Steuerfreie Erstattungen können Werbungskosten nur bis 0 mindern (ENTSCHEIDUNGEN.md, E-06).
  const wk = Math.max(0, summeWirksamCent);
  let pauschbetrag = pb.wert;
  if (arbeitslohnCent !== undefined) {
    if (!Number.isSafeInteger(arbeitslohnCent) || arbeitslohnCent < 0) throw new Error('Ungültiger Arbeitslohn');
    // § 9a Satz 2 EStG: Pauschbetrag höchstens in Höhe der Einnahmen.
    pauschbetrag = Math.min(pauschbetrag, arbeitslohnCent);
  }
  return {
    werbungskostenCent: wk,
    pauschbetragCent: pauschbetrag,
    pauschbetragStatus: pb.status,
    abzugCent: Math.max(wk, pauschbetrag),
    einzelnachweisLohnt: wk > pauschbetrag,
    ueberPauschbetragCent: Math.max(0, wk - pauschbetrag),
    bisPauschbetragCent: Math.max(0, pauschbetrag - wk),
  };
}
