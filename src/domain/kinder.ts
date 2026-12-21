/** Kinder: Vorschlag für die Monate mit Kindergeld aus dem Geburtsdatum (§ 32 Abs. 3 EStG). */

/**
 * Berücksichtigt wird ein Kind im Geburtsmonat und in jedem folgenden Monat, zu dessen Beginn es das
 * 18. Lebensjahr noch nicht vollendet hat (§ 32 Abs. 3 EStG; vollendet mit Ablauf des Tages vor dem
 * 18. Geburtstag, § 108 AO i. V. m. § 187 Abs. 2, § 188 Abs. 2 BGB). Über 18 nur in Ausbildung u. a.
 * (§ 32 Abs. 4) – das weiß die App nicht, daher 0.
 */
export function kindergeldMonateVorschlag(geburtsdatum: string, jahr: number): number {
  const gj = Number(geburtsdatum.slice(0, 4));
  const gm = Number(geburtsdatum.slice(5, 7));
  const gt = Number(geburtsdatum.slice(8, 10));
  if (gj > jahr) return 0;
  if (gj === jahr) return 13 - gm;
  const alter = jahr - gj;
  if (alter < 18) return 12;
  if (alter > 18) return 0;
  // Jahr des 18. Geburtstags: Monate bis einschließlich Geburtsmonat, außer bei Geburtstag am 1. (dann schon im Vormonat vollendet)
  return gt === 1 ? gm - 1 : gm;
}
