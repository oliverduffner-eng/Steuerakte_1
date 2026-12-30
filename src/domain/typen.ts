/**
 * Grundtypen der Steuerakte (SPEC.md, Abschnitt 4).
 * Phase 1 nutzt Haushalt, Person und Buchung. Weitere Typen kommen mit den
 * jeweiligen Phasen dazu.
 */

export type Einkunftsart = 'arbeitnehmer' | 'vuv' | 'par18' | 'privat';
export type Typ = 'einnahme' | 'ausgabe';
export type PersonId = 'A' | 'B';
/** "gemeinsam" nur bei Zusammenveranlagung (SPEC §4). */
export type Zuordnung = PersonId | 'gemeinsam';
export type Veranlagung = 'einzel' | 'zusammen';

export const BUNDESLAENDER = [
  { id: 'BW', name: 'Baden-Württemberg' },
  { id: 'BY', name: 'Bayern' },
  { id: 'BE', name: 'Berlin' },
  { id: 'BB', name: 'Brandenburg' },
  { id: 'HB', name: 'Bremen' },
  { id: 'HH', name: 'Hamburg' },
  { id: 'HE', name: 'Hessen' },
  { id: 'MV', name: 'Mecklenburg-Vorpommern' },
  { id: 'NI', name: 'Niedersachsen' },
  { id: 'NW', name: 'Nordrhein-Westfalen' },
  { id: 'RP', name: 'Rheinland-Pfalz' },
  { id: 'SL', name: 'Saarland' },
  { id: 'SN', name: 'Sachsen' },
  { id: 'ST', name: 'Sachsen-Anhalt' },
  { id: 'SH', name: 'Schleswig-Holstein' },
  { id: 'TH', name: 'Thüringen' },
] as const;

export type Bundesland = (typeof BUNDESLAENDER)[number]['id'];

export interface Person {
  id: PersonId;
  name: string;
  geburtsjahr?: number;
  kirchensteuerpflichtig: boolean;
}

export interface Haushalt {
  veranlagung: Veranlagung;
  bundesland: Bundesland;
  personen: Person[];
}

export type Rechner = 'wochenmuster_fahrt' | 'wochenmuster_homeoffice' | 'afa_gebaeude' | 'afa_anlage';

/** Wer wurde bewirtet? Nur Kollegen/eigene Mitarbeiter = kein „geschäftlicher Anlass“, voller Abzug (E-82). */
export type BewirtungKreis = 'geschaeftlich' | 'kollegen';

/** Eigene Angaben zum Bewirtungsbeleg (§ 4 Abs. 5 Satz 1 Nr. 2 EStG) */
export interface Bewirtung {
  kreis: BewirtungKreis;
  anlass: string;
  teilnehmer: string;
}

export interface Buchung {
  id: string;
  einkunftsart: Einkunftsart;
  person: Zuordnung;
  objektId?: string;
  typ: Typ;
  datum: string;
  steuerjahr: number;
  kategorie: string;
  betragCent: number;
  anteilProzent: number;
  steuerfrei: boolean;
  arbeitskostenCent?: number;
  kindId?: string;
  wirtschaftsgutId?: string;
  serieId?: string;
  /** Nur §18-Ausgaben: gehört zu steuerfreien Einnahmen nach § 3 Nr. 26 / 26a */
  zuFreibetrag?: 'uebungsleiter' | 'ehrenamt';
  /** Nur VuV-Erhaltungsaufwand: jährlich übliche Arbeiten, zählen nicht zur 15-%-Grenze (§ 6 Abs. 1 Nr. 1a Satz 2 EStG) */
  jaehrlichUeblich?: boolean;
  /** Nur Kategorie „Bewirtung“ */
  bewirtung?: Bewirtung;
  /** Gesetzt, wenn ein Rechner den Eintrag erzeugt hat (Wochenmuster, AfA) */
  rechner?: Rechner;
  beschreibung: string;
  belegVerweis: string;
  erstelltAm: string;
  geaendertAm: string;
  geloeschtAm?: string;
  /** Anzahl verknüpfter Belege (wird beim Laden berechnet, nicht gespeichert) */
  belegAnzahl?: number;
}

/** Felder, die der Nutzer im Formular bestimmt. */
export type BuchungEingabe = Pick<
  Buchung,
  | 'einkunftsart'
  | 'person'
  | 'typ'
  | 'datum'
  | 'steuerjahr'
  | 'kategorie'
  | 'objektId'
  | 'zuFreibetrag'
  | 'jaehrlichUeblich'
  | 'arbeitskostenCent'
  | 'kindId'
  | 'bewirtung'
  | 'betragCent'
  | 'anteilProzent'
  | 'steuerfrei'
  | 'beschreibung'
  | 'belegVerweis'
>;

export interface AppEinstellungen {
  aktiveModule: Einkunftsart[];
  ersterStartErledigt: boolean;
  zuletztGewaehlteKategorie: Partial<Record<Einkunftsart, string>>;
  zuletztGewaehlterAnteil: Record<string, number>;
  /** Erklärung mit Steuerberater: längere Abgabefrist (§ 149 Abs. 3 AO) */
  mitSteuerberater: boolean;
  /** Tag der letzten gespeicherten Datensicherung (YYYY-MM-DD), null = noch nie */
  letzteSicherung: string | null;
  /** App-Sperre mit Face ID, Touch ID oder Gerätecode */
  appSperre: boolean;
  erinnerungFristen: boolean;
  erinnerungVorauszahlungen: boolean;
  erinnerungBelege: 'aus' | 'woechentlich' | 'monatlich';
  erinnerungSicherung: boolean;
  /** „belege“: schlanke Ansicht (Erfassen, Liste, Export); „voll“: mit Steuerberechnung, Rechnern usw. (Oli 23.12.2026) */
  ansicht: 'belege' | 'voll';
}

export const STANDARD_EINSTELLUNGEN: AppEinstellungen = {
  aktiveModule: ['arbeitnehmer', 'privat'],
  ersterStartErledigt: false,
  zuletztGewaehlteKategorie: {},
  zuletztGewaehlterAnteil: {},
  mitSteuerberater: false,
  letzteSicherung: null,
  appSperre: false,
  erinnerungFristen: false,
  erinnerungVorauszahlungen: false,
  erinnerungBelege: 'aus',
  erinnerungSicherung: false,
  ansicht: 'voll',
};

export interface Eigentumsanteil {
  person: PersonId;
  /** Hundertstel-Prozent, Summe aller Anteile = 10000 */
  anteilProzent: number;
}

export interface Objekt {
  id: string;
  name: string;
  art: 'wohnung' | 'haus' | 'sonstiges';
  eigentum: Eigentumsanteil[];
  /** Hundertstel-Prozent; < 10000 bei teilweiser Eigennutzung */
  vermieteterAnteilProzent: number;
  kaufdatum?: string;
  fertigstellungsjahr?: number;
  kaufpreisCent?: number;
  anschaffungsnebenkostenCent?: number;
  gebaeudeanteilProzent?: number;
  gebaeudeanteilQuelle?: 'kaufvertrag' | 'bmf_arbeitshilfe' | 'gutachten';
  /**
   * Frühere Eigentumsanteile (Olis Entscheidung 21.12.2026, E-32): jeder Zeitraum gilt bis einschließlich `bisJahr`,
   * aufsteigend sortiert; `eigentum` gilt für alle Jahre danach.
   */
  eigentumFrueher?: { bisJahr: number; eigentum: Eigentumsanteil[] }[];
  /** Verkauf (Übergang Nutzen und Lasten): AfA endet monatsgenau, danach keine AfA mehr */
  verkauftAm?: string;
  notiz: string;
  archiviert: boolean;
}

export type Rhythmus = 'monatlich' | 'vierteljaehrlich' | 'halbjaehrlich' | 'jaehrlich';

export interface Serie {
  id: string;
  vorlage: Omit<BuchungEingabe, 'datum' | 'steuerjahr'>;
  rhythmus: Rhythmus;
  /** 1–31; in kürzeren Monaten der letzte Tag */
  tagImMonat: number;
  beginn: string;
  ende?: string;
}

export interface Lohnsteuerbescheinigung {
  id: string;
  person: PersonId;
  jahr: number;
  arbeitgeber: string;
  /** Cent-Werte je Zeile, z. B. { "3": 4500000, "4": 650000 } */
  zeilen: Record<string, number>;
}

/** Personenauswahl in der Kopfzeile. */
export type PersonenFilter = PersonId | 'beide';

/* ---------- Phase 5: Modul V und Steuerberechnung ---------- */

export interface Kind {
  id: string;
  name: string;
  geburtsdatum: string;
  /** "gemeinsam": Kind beider Personen; "A"/"B": Kind nur dieser Person (anderer Elternteil außerhalb) */
  zuordnung: Zuordnung;
  /** Je Jahr Anzahl der Monate mit Anspruch auf Kindergeld bzw. Kinderfreibetrag (0–12) */
  kindergeldMonate: Record<number, number>;
}

/** Jahressteuerbescheinigung der Bank (SPEC 5.5), Beträge in Cent */
export interface Kapitalertrag {
  id: string;
  person: Zuordnung;
  jahr: number;
  bank: string;
  /** Kapitalerträge (inkl. Gewinne aus Aktienveräußerungen) vor Sparer-Pauschbetrag */
  ertraegeCent: number;
  /** davon Gewinne aus Aktienveräußerungen */
  aktiengewinneCent: number;
  /** nicht verrechnete Verluste aus Aktien laut Verlustbescheinigung */
  aktienverlusteCent: number;
  /** nicht verrechnete sonstige Verluste laut Verlustbescheinigung */
  sonstigeVerlusteCent: number;
  kapestCent: number;
  soliCent: number;
  kistCent: number;
  /** anrechenbare, noch nicht angerechnete ausländische Quellensteuer */
  quellensteuerCent: number;
  /** in Anspruch genommener Sparer-Pauschbetrag */
  sparerGenutztCent: number;
}

/** Kapitalerträge ohne Steuerabzug werden als eigener Eintrag mit bank = "ohne Steuerabzug" und kapestCent 0 erfasst. */

export type LohnfallArt = 'abfindung' | 'mehrjaehrig' | 'ohne_lstb' | 'steuerfrei_dba' | 'elterngeld' | 'krankengeld' | 'alg1' | 'kurzarbeitergeld' | 'lohnersatz_sonstiges';

export interface BesondererLohnfall {
  id: string;
  person: PersonId;
  jahr: number;
  art: LohnfallArt;
  betragCent: number;
  beschreibung: string;
}

/** Persönliche Angaben je Jahr für die Berechnung (Behinderung, Pflege, Alleinerziehende …) */
export interface PersonAngaben {
  person: PersonId;
  jahr: number;
  /** Grad der Behinderung 0 oder 20–100 (Zehnerschritte) */
  gdb: number;
  /** Merkzeichen H, Bl oder TBl (hilflos, blind, taubblind) */
  merkzeichenHBl: boolean;
  /** Merkzeichen G (für die Fahrtkostenpauschale ab GdB 70) */
  merkzeichenG: boolean;
  /** Merkzeichen aG */
  merkzeichenAG: boolean;
  /** Pflegt eine Person unentgeltlich in häuslicher Umgebung: deren Pflegegrad (0 = nein) */
  pflegtPflegegrad: number;
  /** Monate als Alleinerziehende(r) mit Kind im Haushalt (§ 24b), 0–12 */
  alleinerziehendMonate: number;
  /** Anspruch auf Krankengeld (Kürzung der KV-Beiträge um 4 %) */
  krankengeldAnspruch: boolean;
  /** § 33a: eigene Einkünfte und Bezüge der unterstützten Person im Jahr */
  unterhaltEmpfaengerEinkuenfteCent: number;
  /** Weitere Einkünfte (z. B. Renten) grob geschätzt, SPEC 4 JahresEinstellungen */
  weitereEinkuenfteCent: number;
}

export const LEERE_ANGABEN = (person: PersonId, jahr: number): PersonAngaben => ({
  person,
  jahr,
  gdb: 0,
  merkzeichenHBl: false,
  merkzeichenG: false,
  merkzeichenAG: false,
  pflegtPflegegrad: 0,
  alleinerziehendMonate: 0,
  krankengeldAnspruch: true,
  unterhaltEmpfaengerEinkuenfteCent: 0,
  weitereEinkuenfteCent: 0,
});
