/**
 * Hinweis zur 10-Tage-Regel (§ 11 Abs. 1 Satz 2 und Abs. 2 Satz 2 EStG, SPEC 5.6):
 * Regelmäßig wiederkehrende Zahlungen, die kurz vor oder nach dem Jahreswechsel
 * (bis 10 Tage) fällig und gezahlt sind, gehören zum Jahr, zu dem sie wirtschaftlich gehören.
 */
import { istGueltigesIsoDatum } from './datum';

/** Kategorien, bei denen der Hinweis erscheint (wiederkehrende Zahlungen). */
export const ZEHN_TAGE_KATEGORIEN = new Set(['miete', 'nk_vorauszahlung', 'schuldzinsen', 'versicherung', 'verwaltung', 'nk_ausgabe', 'software', 'telefon', 'berufsverband', 'beitraege']);

export interface ZehnTageHinweis {
  text: string;
  /** Jahr, auf das der Nutzer mit einem Tipp umstellen kann */
  vorschlagJahr: number;
  knopf: string;
}

export function zehnTageHinweis(datum: string, kategorie: string, steuerjahr: number | null): ZehnTageHinweis | null {
  if (!istGueltigesIsoDatum(datum) || !ZEHN_TAGE_KATEGORIEN.has(kategorie)) return null;
  const jahr = Number(datum.slice(0, 4));
  const mmdd = datum.slice(5);
  if (mmdd <= '01-10') {
    if (steuerjahr === jahr - 1) return null;
    return {
      text: `Bezahlt am ${Number(datum.slice(8))}. Januar, aber für Dezember? Dann zählt es noch zum Jahr ${jahr - 1} (10-Tage-Regel).`,
      vorschlagJahr: jahr - 1,
      knopf: `Zählt für ${jahr - 1}`,
    };
  }
  if (mmdd >= '12-22') {
    if (steuerjahr === jahr + 1) return null;
    return {
      text: `Im Dezember schon für Januar bezahlt? Dann zählt es erst zum Jahr ${jahr + 1} (10-Tage-Regel).`,
      vorschlagJahr: jahr + 1,
      knopf: `Zählt für ${jahr + 1}`,
    };
  }
  return null;
}
