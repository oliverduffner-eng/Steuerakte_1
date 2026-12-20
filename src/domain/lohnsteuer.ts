/**
 * Lohnsteuerbescheinigung: Zeilen des amtlichen Ausdrucks (BMF-Muster).
 * Quelle: BMF-Schreiben zum Muster des Ausdrucks der elektronischen
 * Lohnsteuerbescheinigung 2025 (30.10.2024, geändert 20.02.2025) und 2026 (29.08.2025).
 * Für 2023/2024 sind die Zeilen 11–14 und 19 noch belegt, Zeile 28 bis 2025.
 * TODO Oli prüfen: Zeilentexte und Jahre (ENTSCHEIDUNGEN.md, E-20).
 */
import { MAX_BETRAG_CENT } from './geld';
import { istUnterstuetztesJahr } from './jahreswerte';
import type { Haushalt, Lohnsteuerbescheinigung, PersonId } from './typen';

export interface LstbZeile {
  nr: string;
  text: string;
  /** Erste und letzte Jahre, in denen die Zeile belegt ist (inklusive) */
  von: number;
  bis: number;
  /** Für die Eingabe oben angezeigt (häufige Zeilen) */
  wichtig?: boolean;
}

export const LSTB_ZEILEN: readonly LstbZeile[] = [
  { nr: '3', text: 'Bruttoarbeitslohn einschl. Sachbezüge', von: 2023, bis: 2027, wichtig: true },
  { nr: '4', text: 'Einbehaltene Lohnsteuer von 3.', von: 2023, bis: 2027, wichtig: true },
  { nr: '5', text: 'Einbehaltener Solidaritätszuschlag von 3.', von: 2023, bis: 2027, wichtig: true },
  { nr: '6', text: 'Einbehaltene Kirchensteuer des Arbeitnehmers von 3.', von: 2023, bis: 2027, wichtig: true },
  { nr: '7', text: 'Einbehaltene Kirchensteuer des Ehegatten von 3. (nur bei Konfessionsverschiedenheit)', von: 2023, bis: 2027 },
  { nr: '8', text: 'In 3. enthaltene Versorgungsbezüge', von: 2023, bis: 2027 },
  { nr: '9', text: 'Versorgungsbezüge für mehrere Kalenderjahre', von: 2023, bis: 2027 },
  { nr: '10', text: 'Arbeitslohn für mehrere Kalenderjahre, Entschädigungen (z. B. Abfindungen)', von: 2023, bis: 2027 },
  { nr: '11', text: 'Einbehaltene Lohnsteuer von 9. und 10.', von: 2023, bis: 2024 },
  { nr: '12', text: 'Einbehaltener Solidaritätszuschlag von 9. und 10.', von: 2023, bis: 2024 },
  { nr: '13', text: 'Einbehaltene Kirchensteuer des Arbeitnehmers von 9. und 10.', von: 2023, bis: 2024 },
  { nr: '14', text: 'Einbehaltene Kirchensteuer des Ehegatten von 9. und 10.', von: 2023, bis: 2024 },
  { nr: '15', text: 'Leistungen mit Progressionsvorbehalt (z. B. Kurzarbeitergeld, Zuschuss Mutterschaftsgeld)', von: 2023, bis: 2027 },
  { nr: '16a', text: 'Steuerfreier Arbeitslohn nach Doppelbesteuerungsabkommen', von: 2023, bis: 2027 },
  { nr: '16b', text: 'Steuerfreier Arbeitslohn nach Auslandstätigkeitserlass', von: 2023, bis: 2027 },
  { nr: '17', text: 'Steuerfreie Arbeitgeberleistungen, die auf die Entfernungspauschale anzurechnen sind', von: 2023, bis: 2027, wichtig: true },
  { nr: '18', text: 'Pauschal mit 15 % besteuerte Arbeitgeberleistungen für Fahrten Wohnung – erste Tätigkeitsstätte', von: 2023, bis: 2027, wichtig: true },
  { nr: '19', text: 'Steuerpflichtige Entschädigungen und Arbeitslohn für mehrere Jahre, nicht ermäßigt besteuert (in 3. enthalten)', von: 2023, bis: 2024 },
  { nr: '20', text: 'Steuerfreie Verpflegungszuschüsse bei Auswärtstätigkeit', von: 2023, bis: 2027 },
  { nr: '21', text: 'Steuerfreie Arbeitgeberleistungen bei doppelter Haushaltsführung', von: 2023, bis: 2027 },
  { nr: '22a', text: 'Arbeitgeberanteil zur gesetzlichen Rentenversicherung', von: 2023, bis: 2027, wichtig: true },
  { nr: '22b', text: 'Arbeitgeberanteil an berufsständische Versorgungseinrichtungen', von: 2023, bis: 2027 },
  { nr: '23a', text: 'Arbeitnehmeranteil zur gesetzlichen Rentenversicherung', von: 2023, bis: 2027, wichtig: true },
  { nr: '23b', text: 'Arbeitnehmeranteil an berufsständische Versorgungseinrichtungen', von: 2023, bis: 2027 },
  { nr: '24a', text: 'Steuerfreie Arbeitgeberzuschüsse zur gesetzlichen Krankenversicherung', von: 2023, bis: 2027 },
  { nr: '24b', text: 'Steuerfreie Arbeitgeberzuschüsse zur privaten Krankenversicherung', von: 2023, bis: 2027 },
  { nr: '24c', text: 'Steuerfreie Arbeitgeberzuschüsse zur gesetzlichen Pflegeversicherung', von: 2023, bis: 2027 },
  { nr: '25', text: 'Arbeitnehmerbeiträge zur gesetzlichen Krankenversicherung', von: 2023, bis: 2027, wichtig: true },
  { nr: '26', text: 'Arbeitnehmerbeiträge zur sozialen Pflegeversicherung', von: 2023, bis: 2027, wichtig: true },
  { nr: '27', text: 'Arbeitnehmerbeiträge zur Arbeitslosenversicherung', von: 2023, bis: 2027, wichtig: true },
  { nr: '28', text: 'Beiträge zur privaten Kranken- und Pflege-Pflichtversicherung oder Mindestvorsorgepauschale', von: 2023, bis: 2025 },
  { nr: '29', text: 'Bemessungsgrundlage für den Versorgungsfreibetrag zu 8.', von: 2023, bis: 2027 },
  { nr: '32', text: 'Sterbegeld, Kapitalauszahlungen/Abfindungen und Nachzahlungen von Versorgungsbezügen (in 3. und 8. enthalten)', von: 2023, bis: 2027 },
  { nr: '34', text: 'Freibetrag DBA Türkei', von: 2023, bis: 2027 },
];

export function zeilenFuerJahr(jahr: number): LstbZeile[] {
  return LSTB_ZEILEN.filter((z) => jahr >= z.von && jahr <= z.bis);
}

export const MAX_ARBEITGEBER = 80;

export interface LstbFehler {
  person?: string;
  jahr?: string;
  arbeitgeber?: string;
  zeilen?: Record<string, string>;
  allgemein?: string;
}

export function pruefeLstb(l: Omit<Lohnsteuerbescheinigung, 'id'>, h: Haushalt): LstbFehler {
  const f: LstbFehler = {};
  if (!h.personen.some((p) => p.id === l.person)) f.person = 'Bitte eine Person wählen.';
  if (!istUnterstuetztesJahr(l.jahr)) f.jahr = 'Für dieses Jahr gibt es keine Werte.';
  const ag = l.arbeitgeber.trim();
  if (!ag) f.arbeitgeber = 'Bitte den Arbeitgeber eintragen.';
  else if (ag.length > MAX_ARBEITGEBER) f.arbeitgeber = `Höchstens ${MAX_ARBEITGEBER} Zeichen.`;
  const erlaubt = new Set(zeilenFuerJahr(l.jahr).map((z) => z.nr));
  for (const [nr, cent] of Object.entries(l.zeilen)) {
    if (!erlaubt.has(nr)) (f.zeilen ??= {})[nr] = `Zeile ${nr} gibt es ${l.jahr} nicht.`;
    else if (!Number.isSafeInteger(cent) || cent < 0 || cent > MAX_BETRAG_CENT) (f.zeilen ??= {})[nr] = 'Ungültiger Betrag.';
  }
  if (!f.zeilen && (l.zeilen['3'] ?? 0) === 0 && Object.values(l.zeilen).every((c) => c === 0)) {
    f.allgemein = 'Bitte mindestens den Bruttoarbeitslohn (Zeile 3) eintragen.';
  }
  // Plausibilität: Steuerabzüge können nicht größer sein als der Lohn.
  const brutto = l.zeilen['3'] ?? 0;
  if (!f.zeilen && (l.zeilen['4'] ?? 0) > brutto) (f.zeilen ??= {})['4'] = 'Lohnsteuer ist größer als der Bruttolohn – bitte prüfen.';
  return f;
}

export function lstbHatFehler(f: LstbFehler): boolean {
  return Boolean(f.person || f.jahr || f.arbeitgeber || f.allgemein || (f.zeilen && Object.keys(f.zeilen).length));
}

/** Summe einer Zeile über alle Bescheinigungen einer Person und eines Jahres. */
export function summeZeile(liste: readonly Lohnsteuerbescheinigung[], person: PersonId, jahr: number, nr: string): number {
  return liste.filter((l) => l.person === person && l.jahr === jahr).reduce((s, l) => s + (l.zeilen[nr] ?? 0), 0);
}
