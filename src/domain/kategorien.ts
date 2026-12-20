/**
 * Kategorien je Einkunftsart (SPEC.md, Abschnitt 5).
 * Phase 1: Werbungskosten der Arbeitnehmer (SPEC 5.1).
 *
 * Die Texte „Was gehört dazu?“ und die Rechtsgrundlagen hat Claude nach
 * Gesetz und Verwaltungsanweisungen formuliert (siehe ENTSCHEIDUNGEN.md, E-05).
 * TODO Oli prüfen: alle Texte und Rechtsgrundlagen dieser Datei.
 */
import type { Einkunftsart, Typ } from './typen';

export interface Kategorie {
  id: string;
  anzeige: string;
  einkunftsart: Einkunftsart;
  typ: Typ;
  /**
   * "aufwand": erhöht die Summe der Werbungskosten.
   * "minderung": mindert sie (z. B. steuerfreie Erstattung durch den Arbeitgeber).
   */
  wirkung: 'aufwand' | 'minderung';
  /** Kann nicht von Hand angelegt werden (z. B. AfA kommt aus dem Anlagenverzeichnis). */
  nurAutomatisch?: boolean;
  /** Ein Satz „Was gehört dazu?“ mit Beispielen. */
  wasGehoertDazu: string;
  rechtsgrundlage: string;
}

type KategorieRoh = Omit<Kategorie, 'einkunftsart' | 'typ' | 'wirkung'> & Partial<Pick<Kategorie, 'wirkung'>>;

const ARBEITNEHMER_ROH: KategorieRoh[] = [
  {
    id: 'fahrt',
    anzeige: 'Fahrtkosten / Pendlerpauschale',
    wasGehoertDazu:
      'Wege zwischen Wohnung und erster Tätigkeitsstätte: Arbeitstage × einfache Entfernung × Kilometersatz, egal mit welchem Verkehrsmittel. Später rechnet das Wochenmuster das für dich aus.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 4 EStG',
  },
  {
    id: 'homeoffice',
    anzeige: 'Home-Office-Pauschale',
    wasGehoertDazu:
      'Tage, an denen du überwiegend zu Hause gearbeitet hast: 6 € je Tag, höchstens 1.260 € im Jahr. An einem Tag entweder Pendler- oder Homeoffice-Pauschale. Ausnahme: Hast du dauerhaft keinen anderen Arbeitsplatz, gilt die Pauschale auch an Tagen mit Fahrt zur Arbeit.',
    rechtsgrundlage: '§ 4 Abs. 5 Satz 1 Nr. 6c i. V. m. § 9 Abs. 5 EStG', // TODO Oli prüfen: 6 €/1.260 € in Phase 4 aus jahreswerte.ts
  },
  {
    id: 'arbeitsmittel',
    anzeige: 'Arbeitsmittel',
    wasGehoertDazu:
      'Gegenstände, die du fast nur beruflich nutzt, z. B. Laptop, Schreibtisch, Bürostuhl, Werkzeug, Aktentasche. Bei privater Mitnutzung nur den beruflichen Anteil.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 6 und 7 EStG',
  },
  {
    id: 'afa',
    anzeige: 'Abschreibung Arbeitsmittel',
    nurAutomatisch: true,
    wasGehoertDazu:
      'Wird automatisch aus dem Anlagenverzeichnis erzeugt, wenn ein Arbeitsmittel über die Nutzungsdauer verteilt wird.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 7 i. V. m. § 7 Abs. 1 EStG',
  },
  {
    id: 'telefon',
    anzeige: 'Telefon und Internet',
    wasGehoertDazu:
      'Beruflicher Anteil an Handy-, Festnetz- und Internetkosten. Ohne Einzelnachweis 20 % der Rechnung, höchstens 20 € im Monat.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; R 9.1 Abs. 5 LStR', // TODO Oli prüfen: 20 %/20 € in Phase 4 aus jahreswerte.ts
  },
  {
    id: 'fortbildung',
    anzeige: 'Fortbildung',
    wasGehoertDazu:
      'Kurse, Seminare, Lehrgänge, Zweitstudium oder Meisterkurs mit Gebühren, Lernmaterial, Fahrt- und Übernachtungskosten. Die erste Ausbildung bzw. das Erststudium zählt nur im Rahmen eines Ausbildungsdienstverhältnisses (z. B. duales Studium).',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 und Abs. 6 EStG',
  },
  {
    id: 'reisekosten',
    anzeige: 'Dienstreisen / Auswärtstätigkeit',
    wasGehoertDazu:
      'Beruflich veranlasste Reisen außerhalb der ersten Tätigkeitsstätte: Fahrtkosten, Übernachtung, Verpflegungspauschalen und Reisenebenkosten wie Parken oder Gepäck.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 4a und 5a, Abs. 4a EStG',
  },
  {
    id: 'berufsverband',
    anzeige: 'Gewerkschaft und Berufsverbände',
    wasGehoertDazu:
      'Mitgliedsbeiträge an Gewerkschaften und Berufsverbände, z. B. Beamtenbund, Kammerbeiträge oder Fachverbände deines Berufs.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 3 EStG',
  },
  {
    id: 'bewerbung',
    anzeige: 'Bewerbungskosten',
    wasGehoertDazu:
      'Kosten für Bewerbungen, auch bei Absage: Fotos, Mappen, Porto, Fahrten zum Vorstellungsgespräch.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG',
  },
  {
    id: 'umzug',
    anzeige: 'Beruflicher Umzug',
    wasGehoertDazu:
      'Umzug aus beruflichem Anlass, z. B. neue Stelle oder deutlich kürzerer Arbeitsweg: Spedition, Transport, Fahrten, doppelte Miete, Pauschale für sonstige Umzugsauslagen.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; R 9.9 LStR',
  },
  {
    id: 'dhh',
    anzeige: 'Doppelte Haushaltsführung',
    wasGehoertDazu:
      'Zweitwohnung am Arbeitsort neben dem eigenen Hausstand: Miete (höchstens 1.000 € im Monat), eine Familienheimfahrt je Woche, Verpflegung in den ersten drei Monaten.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 5 und Abs. 4a Satz 12 EStG', // TODO Oli prüfen: 1.000 € in Phase 4 aus jahreswerte.ts
  },
  {
    id: 'konto',
    anzeige: 'Kontoführungsgebühren',
    wasGehoertDazu:
      'Pauschal 16 € im Jahr für das Gehaltskonto, ohne Nachweis (Verwaltungspraxis). Höhere Kosten nur mit Nachweis des beruflichen Anteils.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; Verwaltungspraxis (z. B. OFD-Verfügungen)', // TODO Oli prüfen: 16 € in Phase 4 aus jahreswerte.ts
  },
  {
    id: 'arbeitgeber_erstattung',
    anzeige: 'Steuerfreie Erstattung durch Arbeitgeber',
    wirkung: 'minderung' as const,
    wasGehoertDazu:
      'Was dein Arbeitgeber dir für Werbungskosten steuerfrei erstattet hat, z. B. Reisekosten, Umzugskosten oder Kosten der doppelten Haushaltsführung. Mindert die Werbungskosten, deshalb nur eintragen, wenn du die erstatteten Kosten auch hier erfasst hast. Fahrtkostenzuschüsse und Jobtickets stehen meist schon auf der Lohnsteuerbescheinigung (Zeilen 17 und 18) und gehören nicht hierher.',
    rechtsgrundlage: '§ 3 Nr. 13 und 16, § 3c Abs. 1 EStG',
  },
  {
    id: 'arbeitskleidung',
    anzeige: 'Typische Berufskleidung und Reinigung',
    wasGehoertDazu:
      'Kleidung, die man privat praktisch nicht trägt, z. B. Arbeitsschutzkleidung, Uniform, Robe, Kittel, und ihre Reinigung. Normale Bürokleidung zählt nicht, auch wenn sie nur im Büro getragen wird.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 6 EStG',
  },
  {
    id: 'fachliteratur',
    anzeige: 'Fachliteratur',
    wasGehoertDazu:
      'Fachbücher, Fachzeitschriften und Online-Datenbanken für deinen Beruf. Allgemeine Zeitungen und Magazine zählen nicht.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 6 EStG',
  },
  {
    id: 'arbeitszimmer',
    anzeige: 'Häusliches Arbeitszimmer (Mittelpunkt)',
    wasGehoertDazu:
      'Nur wenn das abgeschlossene Arbeitszimmer der Mittelpunkt deiner gesamten beruflichen Tätigkeit ist: tatsächliche Raumkosten oder Jahrespauschale 1.260 €. Sonst gilt die Home-Office-Pauschale.',
    rechtsgrundlage: '§ 4 Abs. 5 Satz 1 Nr. 6b i. V. m. § 9 Abs. 5 EStG', // TODO Oli prüfen: 1.260 € in Phase 4 aus jahreswerte.ts
  },
  {
    id: 'versicherung',
    anzeige: 'Berufliche Versicherungen',
    wasGehoertDazu:
      'Berufshaftpflicht, Berufsrechtsschutz, berufliche Unfallversicherung. Bei Versicherungen, die auch privat schützen, nur der berufliche Anteil.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG',
  },
  {
    id: 'steuerberatung',
    anzeige: 'Steuerberatung (beruflicher Anteil)',
    wasGehoertDazu:
      'Der Teil der Steuerberatungskosten, Steuerbücher oder Steuersoftware, der auf Anlage N entfällt. Der private Teil ist nicht abziehbar.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; BMF-Schreiben vom 21.12.2007',
  },
  {
    id: 'unfall',
    anzeige: 'Unfallkosten auf Arbeitsweg oder Dienstreise',
    wasGehoertDazu:
      'Reparatur, Abschleppen, Gutachter nach einem Unfall auf dem Arbeitsweg oder einer Dienstreise, soweit keine Versicherung zahlt. Zusätzlich zur Pendlerpauschale.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; BMF-Schreiben vom 18.11.2021 zur Entfernungspauschale',
  },
  {
    id: 'uebernachtung_lkw',
    anzeige: 'Übernachtungspauschale Berufskraftfahrer',
    wasGehoertDazu:
      'Für Berufskraftfahrer, die im Fahrzeug übernachten: Pauschale je Kalendertag statt Einzelnachweis der Nebenkosten (Duschen, Toiletten, Parken).',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 5b EStG',
  },
  {
    id: 'sonstiges',
    anzeige: 'Sonstiges',
    wasGehoertDazu:
      'Andere beruflich veranlasste Kosten, die in keine Kategorie passen. Beschreibung bitte genau ausfüllen.',
    rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG',
  },
];

export const ARBEITNEHMER_WERBUNGSKOSTEN: readonly Kategorie[] = ARBEITNEHMER_ROH.map((k) => ({
  einkunftsart: 'arbeitnehmer',
  typ: 'ausgabe',
  wirkung: 'aufwand',
  ...k,
}));

const ALLE: readonly Kategorie[] = [...ARBEITNEHMER_WERBUNGSKOSTEN];

export function kategorieFinden(einkunftsart: Einkunftsart, id: string): Kategorie | undefined {
  return ALLE.find((k) => k.einkunftsart === einkunftsart && k.id === id);
}

/** Kategorien, die der Nutzer im Formular auswählen darf. */
export function waehlbareKategorien(einkunftsart: Einkunftsart, typ: Typ): Kategorie[] {
  return ALLE.filter((k) => k.einkunftsart === einkunftsart && k.typ === typ && !k.nurAutomatisch);
}

export function kategorieAnzeige(einkunftsart: Einkunftsart, id: string): string {
  return kategorieFinden(einkunftsart, id)?.anzeige ?? id;
}
