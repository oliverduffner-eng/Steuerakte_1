/**
 * Leitfaden (SPEC 14). Nur Text: Oli kann hier ohne Programmierkenntnisse ändern.
 * `neu: true` markiert Texte, die gegenüber Version 1 neu oder geändert sind.
 * TODO Oli prüfen: alle Texte
 */

export type Abschnitt = 'arbeitnehmer' | 'vuv' | 'par18' | 'privat' | 'allgemein';

export interface Schnellcheck {
  abschnitt: Abschnitt;
  titel: string;
  ja: string[];
  nein: string[];
}

export interface Tipp {
  titel: string;
  punkte: { text: string; neu?: boolean }[];
  neu?: boolean;
  /** Knopf zu einer passenden Seite der App */
  seite?: { titel: string; ziel: '/bewirtung' };
}

const BEWIRTUNG_SEITE = { titel: 'Muster und Pflichtangaben ansehen', ziel: '/bewirtung' } as const;

export const SCHNELLCHECK: Schnellcheck[] = [
  { abschnitt: 'arbeitnehmer', titel: 'Arbeitnehmer', ja: ['Arbeitsweg', 'Homeoffice-Tage', 'Fachliteratur & Kurse', 'Bewerbungsfahrten'], nein: ['Alltagskleidung', 'Rein private Anschaffungen'] },
  { abschnitt: 'vuv', titel: 'Vermietung', ja: ['Darlehenszinsen', 'Reparaturen', 'Hausverwaltung', 'Grundsteuer'], nein: ['Tilgung', 'Private Renovierungswünsche'] },
  { abschnitt: 'par18', titel: '§ 18 EStG', ja: ['Arbeitsmittel', 'Software', 'Kundenfahrten', 'Werbung'], nein: ['Privatanteil gemischter Kosten', 'Lebenshaltung'] },
  { abschnitt: 'privat', titel: 'Private Abzüge', ja: ['Spenden', 'Handwerkerlohn', 'Kinderbetreuung', 'Krankheitskosten'], nein: ['Bar bezahlte Handwerker', 'Materialkosten bei § 35a'] },
];

export const ABSCHNITT_TITEL: Record<Abschnitt, string> = {
  arbeitnehmer: 'Arbeitnehmer',
  vuv: 'Vermietung & Verpachtung',
  par18: '§ 18 EStG – Selbständige Nebentätigkeit',
  privat: 'Private Abzüge',
  allgemein: 'Aufzeichnungspflichten allgemein',
};

export const TIPPS: Record<Abschnitt, Tipp[]> = {
  arbeitnehmer: [
    {
      titel: 'Fahrtkosten / Pendlerpauschale',
      punkte: [
        { text: 'Die einfache Entfernung Wohnung → erste Tätigkeitsstätte zählt, egal mit welchem Verkehrsmittel.' },
        { text: 'Pro Arbeitstag gilt grundsätzlich entweder die Pendlerpauschale oder die Homeoffice-Pauschale. Wer z. B. drei Tage ins Büro fährt und zwei Tage zu Hause arbeitet, setzt drei Tage Pendlerpauschale und zwei Tage Homeoffice-Pauschale an.', neu: true },
        { text: 'Ausnahme: Steht für die Tätigkeit dauerhaft kein anderer Arbeitsplatz zur Verfügung, ist die Homeoffice-Pauschale auch an Tagen möglich, an denen man zusätzlich zur Arbeitsstätte fährt.', neu: true },
        { text: 'Keine Belege nötig, nur Tage bzw. Kilometer angeben. Das Wochenmuster in der App zählt die Tage für dich.' },
        { text: 'Ab 2026 gilt 0,38 € ab dem ersten Kilometer.' },
      ],
    },
    {
      titel: 'Homeoffice-Pauschale vs. Arbeitszimmer',
      punkte: [
        { text: 'Tagespauschale: keine Anforderungen an den Raum.' },
        { text: 'Eigenes Arbeitszimmer (fast nur beruflich genutzt, abgetrennt) lohnt sich nur, wenn es Mittelpunkt der gesamten Tätigkeit ist – betrifft die wenigsten.' },
      ],
    },
    {
      titel: 'Arbeitsmittel & Fortbildung',
      punkte: [
        { text: 'Ja: Fachliteratur, Berufskleidung, Laptop/Zubehör (anteilig bei Mischnutzung), Fortbildung inkl. Fahrt & Übernachtung.' },
        { text: 'Nein: rein private Anschaffungen ohne Berufsbezug.' },
        { text: 'Bis 800 € netto (952 € brutto) sofort absetzbar. Teurere Geräte werden über die Nutzungsdauer verteilt (Anlagenverzeichnis).', neu: true },
        { text: 'Computer, Notebook, Tablet und Software dürfen mit einer Nutzungsdauer von einem Jahr angesetzt werden. Smartphones gehören nicht dazu: Für sie gilt die AfA-Tabelle mit 5 Jahren.', neu: true },
        { text: 'Bei privater Mitnutzung nur der berufliche Anteil. Für Telefon und Internet gibt es ohne Einzelnachweis eine Vereinfachung (20 %, höchstens 20 € im Monat).', neu: true },
      ],
    },
    {
      titel: 'Bewerbung & doppelte Haushaltsführung',
      punkte: [
        { text: 'Bewerbungskosten zählen auch bei Absage – Fotos, Fahrten, Mappen.' },
        { text: 'Zweiter Haushalt aus beruflichem Anlass: Miete, Fahrten, in den ersten drei Monaten auch Verpflegungsmehraufwand.' },
      ],
    },
    {
      titel: 'Bewirtung',
      neu: true,
      seite: BEWIRTUNG_SEITE,
      punkte: [
        { text: 'Essen mit Kunden oder Geschäftspartnern des Arbeitgebers, selbst bezahlt: begrenzt abziehbar, nur mit vollständigem Bewirtungsbeleg.' },
        { text: 'Aus beruflichem Anlass nur mit Kollegen: voll abziehbar. Private Feiern zählen in der Regel nicht.' },
      ],
    },
    {
      titel: 'Pauschbetrag im Blick behalten',
      punkte: [
        { text: 'Der Arbeitnehmer-Pauschbetrag wird automatisch angesetzt – Einzelnachweis lohnt sich erst darüber. Bei Ehepaaren gilt er für jeden Arbeitnehmer einzeln.' },
        { text: 'Der Reiter Einkünfte in dieser Akte zeigt dir das direkt an.' },
      ],
    },
  ],
  vuv: [
    {
      titel: 'Erhaltungs- vs. Herstellungsaufwand',
      punkte: [
        { text: 'Erhaltungsaufwand (laufende Reparaturen) ist sofort in voller Höhe absetzbar.' },
        { text: 'Renovierung in den ersten 3 Jahren nach dem Kauf über 15 % der Gebäude-Anschaffungskosten (ohne Umsatzsteuer) gilt als Herstellungskosten und wirkt nur über die AfA. Jährlich übliche Erhaltungsarbeiten zählen nicht mit.' },
        { text: 'Die Akte rechnet mit, sobald Kaufdatum und Kaufpreisaufteilung beim Objekt hinterlegt sind, und warnt bei 80 % der Grenze.', neu: true },
      ],
    },
    {
      titel: 'AfA und Kaufpreisaufteilung',
      punkte: [
        { text: 'Das Gebäude wird linear abgeschrieben, Grund und Boden nicht.' },
        { text: 'Steht im Kaufvertrag eine plausible Aufteilung, gilt sie. Sonst hilft die Arbeitshilfe des BMF zur Kaufpreisaufteilung.', neu: true },
        { text: 'Satz je nach Fertigstellung: vor 1925 2,5 %, bis 2022 2 %, ab 2023 3 %. Im Kaufjahr monatsgenau.', neu: true },
      ],
    },
    {
      titel: 'Schuldzinsen & Finanzierung',
      punkte: [
        { text: 'Zinsen für die Finanzierung des Objekts sind Werbungskosten, die Tilgung nicht.' },
        { text: 'Disagio/Damnum: im Jahr der Zahlung absetzbar, wenn es marktüblich ist; sonst über die Zinsbindung verteilt (§ 11 Abs. 2 Satz 3 und 4 EStG).', neu: true },
      ],
    },
    {
      titel: 'Umlagefähige Nebenkosten',
      punkte: [{ text: 'Vorauszahlung = Einnahme, tatsächliche Kosten = Ausgabe – beide Seiten sauber erfassen, damit sie sich am Jahresende gegenüberstehen.' }],
    },
    {
      titel: 'Zahlungen um den Jahreswechsel',
      neu: true,
      punkte: [
        { text: 'Regelmäßig wiederkehrende Zahlungen (z. B. Miete, Zinsen), die bis zu 10 Tage vor oder nach dem Jahreswechsel fällig sind und gezahlt werden, gehören in das Jahr, zu dem sie wirtschaftlich gehören (§ 11 EStG).' },
        { text: 'Beispiel: Die Dezembermiete geht am 5. Januar ein → Einnahme im alten Jahr.' },
      ],
    },
  ],
  par18: [
    {
      titel: 'Einnahmen-Überschuss-Rechnung',
      punkte: [
        { text: 'Gewinn = Betriebseinnahmen − Betriebsausgaben, im Zeitpunkt des Zu- bzw. Abflusses (Anlage EÜR zur Anlage S).' },
        { text: 'Keine Bilanzierung nötig in diesem Umfang.' },
      ],
    },
    {
      titel: 'Freiberuflich oder gewerblich?',
      punkte: [
        { text: '§ 18 gilt für Katalogberufe (beratend, schriftstellerisch, unterrichtend u. ä.).' },
        { text: 'Ohne diesen Bezug eher Gewerbebetrieb (§ 15) mit Gewerbesteuerpflicht – im Zweifel kurz prüfen.' },
      ],
    },
    {
      titel: 'Übungsleiter und Ehrenamt',
      neu: true,
      punkte: [
        { text: 'Nebenberufliche Tätigkeit als Übungsleiter, Ausbilder, Betreuer: steuerfrei bis 3.300 € im Jahr (ab 2026).' },
        { text: 'Sonstiges Ehrenamt für gemeinnützige Einrichtungen: steuerfrei bis 960 € im Jahr (ab 2026).' },
        { text: 'Ausgaben dazu wirken nur, soweit sie den Freibetrag übersteigen.' },
      ],
    },
    {
      titel: 'Kleinunternehmerregelung (§ 19 UStG)',
      punkte: [
        { text: 'Bei geringem Umsatz keine Umsatzsteuer auf Rechnungen, aber auch kein Vorsteuerabzug.' },
        { text: 'Seit 2025: Vorjahresumsatz höchstens 25.000 €, laufendes Jahr höchstens 100.000 €. Die Akte warnt rechtzeitig.' },
      ],
    },
    {
      titel: 'Bewirtung (Geschäftsessen)',
      neu: true,
      seite: BEWIRTUNG_SEITE,
      punkte: [
        { text: 'Begrenzt abziehbar, wenn die Kosten angemessen und nachgewiesen sind.' },
        { text: 'Nötig sind die gedruckte Rechnung des Restaurants und deine eigenen Angaben: konkreter Anlass, alle Teilnehmer, Unterschrift.' },
        { text: 'Bei höheren Beträgen müssen auch dein Name und deine Anschrift auf der Rechnung stehen, vom Restaurant geschrieben.' },
      ],
    },
    {
      titel: 'Typische Betriebsausgaben',
      punkte: [
        { text: 'Arbeitsmittel, Software-Abos, Fachliteratur, Kundenfahrten, Fortbildung, Werbung.' },
        { text: 'Gemischt genutzte Dinge (z. B. Laptop) nur anteilig ansetzen.' },
      ],
    },
  ],
  privat: [
    {
      titel: 'Handwerker und haushaltsnahe Dienstleistungen (§ 35a)',
      neu: true,
      punkte: [
        { text: 'Begünstigt sind nur Arbeits-, Fahrt- und Maschinenkosten, nicht das Material. Die Rechnung muss den Anteil ausweisen.' },
        { text: 'Nur unbar bezahlt (Überweisung). Bar bezahlt zählt nicht.' },
        { text: 'Die Steuer sinkt direkt um 20 % der Kosten (Handwerker höchstens 1.200 €). Ab 2027 sind 15 % und höchstens 900 € geplant.' },
      ],
    },
    { titel: 'Krankheitskosten', neu: true, punkte: [{ text: 'Zählen erst oberhalb der zumutbaren Belastung, die vom Einkommen und der Familie abhängt. Die Akte rechnet sie ab Phase 5 aus.' }] },
    { titel: 'Spenden', neu: true, punkte: [{ text: 'Bis 300 € reicht der Kontoauszug, darüber braucht es eine Zuwendungsbestätigung.' }] },
  ],
  allgemein: [
    {
      titel: 'Belege & Aufbewahrung',
      punkte: [
        { text: 'Für Arbeitnehmer und private Vermieter gibt es keine gesetzliche Aufbewahrungspflicht – aber Belege griffbereit halten bis zur Bestandskraft des Bescheids, bei Anschaffungen bis zum Ende der Abschreibung.' },
        { text: 'Wer Überschusseinkünfte (z. B. Lohn, Vermietung, Kapital) von mehr als 500.000 € im Jahr hat, muss Aufzeichnungen und Unterlagen 6 Jahre aufbewahren (§ 147a AO).', neu: true },
        { text: 'Bei selbständiger Tätigkeit (§ 18): Aufzeichnungen 10 Jahre, Buchungsbelege seit 2025 8 Jahre.', neu: true },
        { text: 'Am einfachsten: zeitnah digitalisieren und direkt hier in der Akte ablegen, statt im Frühjahr zu suchen.' },
      ],
    },
  ],
};
