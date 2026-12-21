/**
 * Kategorien je Einkunftsart (SPEC.md, Abschnitt 5).
 * Phase 1: Werbungskosten der Arbeitnehmer (SPEC 5.1).
 * Phase 2: Vermietung (SPEC 5.2) und §18 EStG (SPEC 5.3).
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
   * "neutral": wird nur gesammelt und wirkt nicht sofort (z. B. Herstellungskosten,
   *   die über die AfA verteilt werden).
   * Bei Einnahmen gilt "aufwand" als normale Einnahme.
   */
  /** Nur §18: steuerfreie Einnahme nach § 3 Nr. 26 bzw. 26a EStG */
  freibetrag?: 'uebungsleiter' | 'ehrenamt';
  wirkung: 'aufwand' | 'minderung' | 'neutral';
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

type Roh2 = Omit<Kategorie, 'einkunftsart' | 'wirkung'> & Partial<Pick<Kategorie, 'wirkung'>>;
const mit = (einkunftsart: Einkunftsart, liste: Roh2[]): Kategorie[] =>
  liste.map((k) => ({ einkunftsart, wirkung: 'aufwand', ...k }));

/** Vermietung und Verpachtung (SPEC 5.2). TODO Oli prüfen: Texte. */
export const VUV_KATEGORIEN: readonly Kategorie[] = mit('vuv', [
  { id: 'miete', typ: 'einnahme', anzeige: 'Miete (kalt)', wasGehoertDazu: 'Die Kaltmiete, die im Jahr auf deinem Konto eingegangen ist, auch Nachzahlungen für frühere Monate.', rechtsgrundlage: '§ 21 Abs. 1 Satz 1 Nr. 1 EStG, § 11 Abs. 1 EStG' },
  { id: 'nk_vorauszahlung', typ: 'einnahme', anzeige: 'Nebenkostenvorauszahlung', wasGehoertDazu: 'Die vom Mieter gezahlten Vorauszahlungen auf die Nebenkosten. Sie sind Einnahmen; die bezahlten Nebenkosten sind Ausgaben.', rechtsgrundlage: '§ 21 Abs. 1 Satz 1 Nr. 1 EStG' },
  { id: 'nk_nachzahlung', typ: 'einnahme', anzeige: 'Nebenkostennachzahlung des Mieters', wasGehoertDazu: 'Was der Mieter nach der Nebenkostenabrechnung nachgezahlt hat. Zählt im Jahr des Zahlungseingangs.', rechtsgrundlage: '§ 21 Abs. 1 EStG, § 11 Abs. 1 EStG' },
  { id: 'sonstige_einnahme', typ: 'einnahme', anzeige: 'Sonstige Einnahme', wasGehoertDazu: 'Andere Einnahmen aus dem Objekt, z. B. Garage, Stellplatz, Entschädigung der Versicherung für Mietausfall.', rechtsgrundlage: '§ 21 Abs. 1 EStG' },
  { id: 'afa', typ: 'ausgabe', anzeige: 'AfA (Abschreibung)', nurAutomatisch: true, wasGehoertDazu: 'Wird automatisch aus den Kaufdaten des Objekts berechnet (Rechner AfA Gebäude).', rechtsgrundlage: '§ 7 Abs. 4 EStG' },
  { id: 'erhaltung', typ: 'ausgabe', anzeige: 'Erhaltungsaufwand', wasGehoertDazu: 'Reparaturen und Instandhaltung, z. B. neue Heizung als Ersatz, Malerarbeiten, Dachreparatur. In den ersten drei Jahren nach dem Kauf auf die 15-%-Grenze achten.', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG; R 21.1 EStR; § 6 Abs. 1 Nr. 1a EStG' },
  { id: 'herstellung', typ: 'ausgabe', anzeige: 'Herstellungsaufwand (anschaffungsnah)', wirkung: 'neutral', wasGehoertDazu: 'Aufwand, der das Gebäude erweitert oder wesentlich verbessert, oder anschaffungsnaher Aufwand über der 15-%-Grenze. Nicht sofort abziehbar, sondern nur über die AfA; wird hier gesammelt.', rechtsgrundlage: '§ 255 Abs. 2 HGB, § 6 Abs. 1 Nr. 1a EStG' },
  { id: 'schuldzinsen', typ: 'ausgabe', anzeige: 'Schuldzinsen', wasGehoertDazu: 'Zinsen für das Darlehen, mit dem das Objekt gekauft oder renoviert wurde. Tilgung zählt nicht.', rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 1 EStG' },
  { id: 'geldbeschaffung', typ: 'ausgabe', anzeige: 'Geldbeschaffungskosten / Disagio', wasGehoertDazu: 'Bearbeitungsgebühren, Schätzkosten, Notar und Grundbuch für die Grundschuld, Disagio. Ein Disagio ist nur sofort abziehbar, wenn es marktüblich ist (höchstens 5 % bei mindestens 5 Jahren Zinsbindung).', rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 1 EStG, § 11 Abs. 2 Satz 3 und 4 EStG' }, // TODO Oli prüfen: 5 % / 5 Jahre (BMF 20.10.2003) nicht aus SPEC 8.1
  { id: 'grundsteuer', typ: 'ausgabe', anzeige: 'Grundsteuer', wasGehoertDazu: 'Grundsteuer für das vermietete Objekt, auch wenn sie auf den Mieter umgelegt wird (die Umlage ist dann Einnahme).', rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 2 EStG' },
  { id: 'versicherung', typ: 'ausgabe', anzeige: 'Versicherung', wasGehoertDazu: 'Wohngebäude-, Haus- und Grundbesitzerhaftpflicht-, Mietausfall- und Glasversicherung für das Objekt.', rechtsgrundlage: '§ 9 Abs. 1 Satz 3 Nr. 2 EStG' },
  { id: 'verwaltung', typ: 'ausgabe', anzeige: 'Hausverwaltung', wasGehoertDazu: 'WEG-Verwalter, Mietverwaltung, Kontoführung für das Mietkonto, Porto und Telefon für die Vermietung.', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG' },
  { id: 'nk_ausgabe', typ: 'ausgabe', anzeige: 'Umlagefähige Nebenkosten', wasGehoertDazu: 'Bezahlte Nebenkosten wie Wasser, Müll, Hausstrom, Hausmeister, Heizkosten (Hausgeld ohne Rücklage).', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG' },
  { id: 'nk_erstattung', typ: 'ausgabe', anzeige: 'Erstattung Nebenkosten an Mieter', wasGehoertDazu: 'Guthaben aus der Nebenkostenabrechnung, das du dem Mieter zurückgezahlt hast.', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG, § 11 Abs. 2 EStG' },
  { id: 'fahrt', typ: 'ausgabe', anzeige: 'Fahrten zum Objekt', wasGehoertDazu: 'Fahrten zum Objekt, z. B. Besichtigung, Übergabe, Handwerker: 0,30 € je gefahrenem km mit dem Auto. Wer sehr oft fährt (Tätigkeitsstätte), setzt nur die Entfernungspauschale an.', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 und Abs. 3 EStG; BFH vom 1.12.2015, IX R 18/15' }, // TODO Oli prüfen: 0,30 €/km (BRKG) nicht aus SPEC 8.1
  { id: 'sonstige_ausgabe', typ: 'ausgabe', anzeige: 'Sonstige Ausgabe', wasGehoertDazu: 'Andere Kosten der Vermietung, z. B. Inserate, Rechtsberatung, Mietausfall-Prozess, Schornsteinfeger.', rechtsgrundlage: '§ 9 Abs. 1 Satz 1 EStG' },
]);

/** §18 EStG, selbständige Nebentätigkeit (SPEC 5.3). TODO Oli prüfen: Texte. */
export const PAR18_KATEGORIEN: readonly Kategorie[] = mit('par18', [
  { id: 'honorar', typ: 'einnahme', anzeige: 'Honorar / Rechnung', wasGehoertDazu: 'Bezahlte Rechnungen für deine selbständige Tätigkeit, im Jahr des Geldeingangs.', rechtsgrundlage: '§ 18 Abs. 1 EStG, § 4 Abs. 3 EStG, § 11 Abs. 1 EStG' },
  { id: 'uebungsleiter', typ: 'einnahme', anzeige: 'Übungsleitertätigkeit (§ 3 Nr. 26)', freibetrag: 'uebungsleiter', wasGehoertDazu: 'Nebenberuflich als Trainer, Ausbilder, Erzieher, Betreuer oder in der Pflege für einen gemeinnützigen Verein oder eine öffentliche Stelle. Steuerfrei bis zum Freibetrag.', rechtsgrundlage: '§ 3 Nr. 26 EStG' },
  { id: 'ehrenamt', typ: 'einnahme', anzeige: 'Ehrenamt (§ 3 Nr. 26a)', freibetrag: 'ehrenamt', wasGehoertDazu: 'Nebenberufliche Tätigkeit im gemeinnützigen Bereich, z. B. Vereinsvorstand, Kassenwart, Platzwart. Steuerfrei bis zur Ehrenamtspauschale.', rechtsgrundlage: '§ 3 Nr. 26a EStG' },
  { id: 'sonstige_einnahme', typ: 'einnahme', anzeige: 'Sonstige Einnahme', wasGehoertDazu: 'Andere betriebliche Einnahmen, z. B. Verkauf eines betrieblichen Geräts, private Nutzung betrieblicher Sachen.', rechtsgrundlage: '§ 4 Abs. 3 EStG' },
  { id: 'arbeitsmittel', typ: 'ausgabe', anzeige: 'Arbeitsmittel / Ausstattung', wasGehoertDazu: 'Geräte und Ausstattung für die Tätigkeit. Bis zur GWG-Grenze sofort absetzbar, darüber über die Nutzungsdauer.', rechtsgrundlage: '§ 4 Abs. 4 EStG, § 6 Abs. 2 EStG' },
  { id: 'afa', typ: 'ausgabe', anzeige: 'Abschreibung', nurAutomatisch: true, wasGehoertDazu: 'Wird automatisch aus dem Anlagenverzeichnis erzeugt.', rechtsgrundlage: '§ 7 Abs. 1 EStG' },
  { id: 'software', typ: 'ausgabe', anzeige: 'Software & Tools', wasGehoertDazu: 'Software, Abos, Cloud-Speicher, Webhosting für die Tätigkeit.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'telefon', typ: 'ausgabe', anzeige: 'Telefon und Internet (betrieblicher Anteil)', wasGehoertDazu: 'Betrieblicher Anteil an Handy-, Telefon- und Internetkosten, geschätzt oder per Aufzeichnung.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'fahrt', typ: 'ausgabe', anzeige: 'Fahrtkosten', wasGehoertDazu: 'Fahrten zu Kunden oder Auftraggebern. Mit dem privaten Auto 0,30 € je gefahrenem km.', rechtsgrundlage: '§ 4 Abs. 4 und Abs. 5 Satz 1 Nr. 6 EStG' }, // TODO Oli prüfen: 0,30 €/km nicht aus SPEC 8.1
  { id: 'reisekosten', typ: 'ausgabe', anzeige: 'Reisekosten / Verpflegung', wasGehoertDazu: 'Übernachtung, Verpflegungspauschalen und Nebenkosten bei betrieblichen Reisen.', rechtsgrundlage: '§ 4 Abs. 5 Satz 1 Nr. 5 EStG, § 9 Abs. 4a EStG' },
  { id: 'fortbildung', typ: 'ausgabe', anzeige: 'Fortbildung', wasGehoertDazu: 'Kurse, Seminare, Fachtagungen für die Tätigkeit.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'fachliteratur', typ: 'ausgabe', anzeige: 'Fachliteratur', wasGehoertDazu: 'Fachbücher, Fachzeitschriften, Datenbanken.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'werbung', typ: 'ausgabe', anzeige: 'Werbung & Marketing', wasGehoertDazu: 'Website, Visitenkarten, Anzeigen, Flyer.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'versicherung', typ: 'ausgabe', anzeige: 'Versicherung (betrieblich)', wasGehoertDazu: 'Berufs- oder Betriebshaftpflicht, Rechtsschutz für die Tätigkeit.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'beitraege', typ: 'ausgabe', anzeige: 'Kammer- und Verbandsbeiträge', wasGehoertDazu: 'Beiträge zu Kammern und Berufsverbänden der Tätigkeit.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
  { id: 'homeoffice_anteil', typ: 'ausgabe', anzeige: 'Arbeitszimmer / Homeoffice-Anteil', wasGehoertDazu: 'Tagespauschale für Tage, an denen du überwiegend zu Hause für diese Tätigkeit gearbeitet hast, oder ein Arbeitszimmer, wenn es der Mittelpunkt ist.', rechtsgrundlage: '§ 4 Abs. 5 Satz 1 Nr. 6b und 6c EStG' },
  { id: 'sonstige_ausgabe', typ: 'ausgabe', anzeige: 'Sonstige Betriebsausgabe', wasGehoertDazu: 'Andere betriebliche Kosten, z. B. Bürobedarf, Porto, Kontoführung des Geschäftskontos.', rechtsgrundlage: '§ 4 Abs. 4 EStG' },
]);

const ALLE: readonly Kategorie[] = [...ARBEITNEHMER_WERBUNGSKOSTEN, ...VUV_KATEGORIEN, ...PAR18_KATEGORIEN];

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
