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
  beschreibung: string;
  belegVerweis: string;
  erstelltAm: string;
  geaendertAm: string;
  geloeschtAm?: string;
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
}

export const STANDARD_EINSTELLUNGEN: AppEinstellungen = {
  aktiveModule: ['arbeitnehmer', 'privat'],
  ersterStartErledigt: false,
  zuletztGewaehlteKategorie: {},
  zuletztGewaehlterAnteil: {},
};

/** Personenauswahl in der Kopfzeile. */
export type PersonenFilter = PersonId | 'beide';
