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
}

export const STANDARD_EINSTELLUNGEN: AppEinstellungen = {
  aktiveModule: ['arbeitnehmer', 'privat'],
  ersterStartErledigt: false,
  zuletztGewaehlteKategorie: {},
  zuletztGewaehlterAnteil: {},
  mitSteuerberater: false,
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
