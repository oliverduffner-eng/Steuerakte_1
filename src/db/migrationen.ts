/**
 * Nummerierte Datenbank-Migrationen (CLAUDE.md: Datenbankänderungen nur über
 * nummerierte Migrationen, damit vorhandene Daten erhalten bleiben).
 *
 * Regeln:
 * - Eine einmal ausgelieferte Migration wird NIE mehr geändert. Änderungen
 *   kommen als neue Migration mit der nächsten Nummer ans Ende.
 * - Jede Migration läuft in einer Transaktion zusammen mit dem Hochzählen von
 *   PRAGMA user_version. Schlägt sie fehl, bleibt die Datenbank unverändert.
 */
import type { Db } from './schnittstelle';

export interface Migration {
  nummer: number;
  beschreibung: string;
  sql: string;
}

export const MIGRATIONEN: readonly Migration[] = [
  {
    nummer: 1,
    beschreibung: 'Haushalt, Personen, Buchungen, Einstellungen',
    sql: `
CREATE TABLE haushalt (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  veranlagung TEXT NOT NULL CHECK (veranlagung IN ('einzel', 'zusammen')),
  bundesland TEXT NOT NULL,
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE person (
  id TEXT PRIMARY KEY CHECK (id IN ('A', 'B')),
  name TEXT NOT NULL,
  geburtsjahr INTEGER,
  kirchensteuerpflichtig INTEGER NOT NULL CHECK (kirchensteuerpflichtig IN (0, 1)),
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE buchung (
  id TEXT PRIMARY KEY,
  einkunftsart TEXT NOT NULL CHECK (einkunftsart IN ('arbeitnehmer', 'vuv', 'par18', 'privat')),
  person TEXT NOT NULL CHECK (person IN ('A', 'B', 'gemeinsam')),
  objekt_id TEXT,
  typ TEXT NOT NULL CHECK (typ IN ('einnahme', 'ausgabe')),
  datum TEXT NOT NULL,
  steuerjahr INTEGER NOT NULL,
  kategorie TEXT NOT NULL,
  betrag_cent INTEGER NOT NULL CHECK (betrag_cent >= 0),
  anteil_prozent INTEGER NOT NULL DEFAULT 10000 CHECK (anteil_prozent BETWEEN 0 AND 10000),
  steuerfrei INTEGER NOT NULL DEFAULT 0 CHECK (steuerfrei IN (0, 1)),
  arbeitskosten_cent INTEGER CHECK (arbeitskosten_cent IS NULL OR arbeitskosten_cent >= 0),
  kind_id TEXT,
  wirtschaftsgut_id TEXT,
  serie_id TEXT,
  beschreibung TEXT NOT NULL DEFAULT '',
  beleg_verweis TEXT NOT NULL DEFAULT '',
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL,
  geloescht_am TEXT
);

CREATE INDEX buchung_jahr_art ON buchung (steuerjahr, einkunftsart, geloescht_am);
CREATE INDEX buchung_person ON buchung (person);

CREATE TABLE einstellung (
  schluessel TEXT PRIMARY KEY,
  wert TEXT NOT NULL
);
`,
  },
  {
    nummer: 2,
    beschreibung: 'Objekte mit Eigentum, Serien, Lohnsteuerbescheinigungen, Kleinunternehmer, Freibetrag-Zuordnung',
    sql: `
ALTER TABLE buchung ADD COLUMN zu_freibetrag TEXT
  CHECK (zu_freibetrag IS NULL OR zu_freibetrag IN ('uebungsleiter', 'ehrenamt'));

CREATE TABLE objekt (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  art TEXT NOT NULL CHECK (art IN ('wohnung', 'haus', 'sonstiges')),
  vermieteter_anteil_prozent INTEGER NOT NULL CHECK (vermieteter_anteil_prozent BETWEEN 1 AND 10000),
  kaufdatum TEXT,
  fertigstellungsjahr INTEGER,
  kaufpreis_cent INTEGER CHECK (kaufpreis_cent IS NULL OR kaufpreis_cent >= 0),
  anschaffungsnebenkosten_cent INTEGER CHECK (anschaffungsnebenkosten_cent IS NULL OR anschaffungsnebenkosten_cent >= 0),
  gebaeudeanteil_prozent INTEGER CHECK (gebaeudeanteil_prozent IS NULL OR gebaeudeanteil_prozent BETWEEN 1 AND 10000),
  gebaeudeanteil_quelle TEXT CHECK (gebaeudeanteil_quelle IS NULL OR gebaeudeanteil_quelle IN ('kaufvertrag', 'bmf_arbeitshilfe', 'gutachten')),
  notiz TEXT NOT NULL DEFAULT '',
  archiviert INTEGER NOT NULL DEFAULT 0 CHECK (archiviert IN (0, 1)),
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE objekt_eigentum (
  objekt_id TEXT NOT NULL REFERENCES objekt (id) ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES person (id),
  anteil_prozent INTEGER NOT NULL CHECK (anteil_prozent BETWEEN 1 AND 10000),
  PRIMARY KEY (objekt_id, person)
);

CREATE INDEX buchung_objekt ON buchung (objekt_id);

CREATE TABLE serie (
  id TEXT PRIMARY KEY,
  einkunftsart TEXT NOT NULL CHECK (einkunftsart IN ('arbeitnehmer', 'vuv', 'par18', 'privat')),
  person TEXT NOT NULL CHECK (person IN ('A', 'B', 'gemeinsam')),
  objekt_id TEXT REFERENCES objekt (id),
  typ TEXT NOT NULL CHECK (typ IN ('einnahme', 'ausgabe')),
  kategorie TEXT NOT NULL,
  betrag_cent INTEGER NOT NULL CHECK (betrag_cent > 0),
  anteil_prozent INTEGER NOT NULL CHECK (anteil_prozent BETWEEN 1 AND 10000),
  steuerfrei INTEGER NOT NULL DEFAULT 0 CHECK (steuerfrei IN (0, 1)),
  zu_freibetrag TEXT CHECK (zu_freibetrag IS NULL OR zu_freibetrag IN ('uebungsleiter', 'ehrenamt')),
  beschreibung TEXT NOT NULL DEFAULT '',
  beleg_verweis TEXT NOT NULL DEFAULT '',
  rhythmus TEXT NOT NULL CHECK (rhythmus IN ('monatlich', 'vierteljaehrlich', 'halbjaehrlich', 'jaehrlich')),
  tag_im_monat INTEGER NOT NULL CHECK (tag_im_monat BETWEEN 1 AND 31),
  beginn TEXT NOT NULL,
  ende TEXT,
  erzeugt_bis TEXT,
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE UNIQUE INDEX buchung_serie_datum ON buchung (serie_id, datum) WHERE serie_id IS NOT NULL;

CREATE TABLE lohnsteuerbescheinigung (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL REFERENCES person (id),
  jahr INTEGER NOT NULL,
  arbeitgeber TEXT NOT NULL,
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE lstb_zeile (
  lstb_id TEXT NOT NULL REFERENCES lohnsteuerbescheinigung (id) ON DELETE CASCADE,
  zeile TEXT NOT NULL,
  betrag_cent INTEGER NOT NULL CHECK (betrag_cent >= 0),
  PRIMARY KEY (lstb_id, zeile)
);

CREATE INDEX lstb_jahr_person ON lohnsteuerbescheinigung (jahr, person);

CREATE TABLE kleinunternehmer (
  person TEXT NOT NULL REFERENCES person (id),
  jahr INTEGER NOT NULL,
  aktiv INTEGER NOT NULL CHECK (aktiv IN (0, 1)),
  PRIMARY KEY (person, jahr)
);
`,
  },
  {
    nummer: 3,
    beschreibung: 'Belege mit Dateien und Verknüpfung zu Buchungen',
    sql: `
CREATE TABLE beleg (
  id TEXT PRIMARY KEY,
  aufgenommen_am TEXT NOT NULL,
  notiz TEXT NOT NULL DEFAULT '',
  geloescht_am TEXT,
  -- Aufbewahrungsfrist endgültig gelöschter Einträge (YYYY-MM-DD), damit die Warnung erhalten bleibt
  aufbewahren_bis TEXT,
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE beleg_datei (
  id TEXT PRIMARY KEY,
  beleg_id TEXT NOT NULL REFERENCES beleg (id) ON DELETE CASCADE,
  name TEXT NOT NULL UNIQUE,
  art TEXT NOT NULL CHECK (art IN ('bild', 'pdf')),
  reihenfolge INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE buchung_beleg (
  buchung_id TEXT NOT NULL REFERENCES buchung (id) ON DELETE CASCADE,
  beleg_id TEXT NOT NULL REFERENCES beleg (id) ON DELETE CASCADE,
  PRIMARY KEY (buchung_id, beleg_id)
);

CREATE INDEX buchung_beleg_beleg ON buchung_beleg (beleg_id);
CREATE INDEX beleg_datei_beleg ON beleg_datei (beleg_id);
`,
  },
  {
    nummer: 4,
    beschreibung: 'Vorauszahlungen, Wochenmuster, Abwesenheiten, Anlagenverzeichnis, Rechner-Einträge',
    sql: `
ALTER TABLE buchung ADD COLUMN rechner TEXT CHECK (rechner IS NULL OR rechner IN ('wochenmuster_fahrt', 'wochenmuster_homeoffice', 'afa_gebaeude', 'afa_anlage'));
ALTER TABLE buchung ADD COLUMN jaehrlich_ueblich INTEGER NOT NULL DEFAULT 0 CHECK (jaehrlich_ueblich IN (0, 1));

CREATE TABLE vorauszahlung (
  jahr INTEGER NOT NULL,
  quartal INTEGER NOT NULL CHECK (quartal BETWEEN 1 AND 4),
  person TEXT NOT NULL CHECK (person IN ('A', 'B', 'gemeinsam')),
  est_cent INTEGER NOT NULL DEFAULT 0 CHECK (est_cent >= 0),
  soli_cent INTEGER NOT NULL DEFAULT 0 CHECK (soli_cent >= 0),
  kist_cent INTEGER NOT NULL DEFAULT 0 CHECK (kist_cent >= 0),
  PRIMARY KEY (jahr, quartal, person)
);

CREATE TABLE wochenmuster (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  gueltig_ab TEXT NOT NULL,
  gueltig_bis TEXT,
  -- sieben Zeichen Mo–So: B = Büro, H = Homeoffice, F = frei
  tage TEXT NOT NULL CHECK (length(tage) = 7 AND tage NOT GLOB '*[^BHF]*'),
  entfernung_km INTEGER NOT NULL CHECK (entfernung_km >= 0),
  kein_anderer_arbeitsplatz INTEGER NOT NULL DEFAULT 0 CHECK (kein_anderer_arbeitsplatz IN (0, 1)),
  eigener_pkw INTEGER NOT NULL DEFAULT 1 CHECK (eigener_pkw IN (0, 1)),
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE abwesenheit (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  von TEXT NOT NULL,
  bis TEXT NOT NULL,
  art TEXT NOT NULL CHECK (art IN ('urlaub', 'krank', 'sonstiges')),
  CHECK (von <= bis)
);

CREATE TABLE tag_ausnahme (
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  datum TEXT NOT NULL,
  art TEXT NOT NULL CHECK (art IN ('B', 'H', 'F')),
  PRIMARY KEY (person, datum)
);

CREATE TABLE wirtschaftsgut (
  id TEXT PRIMARY KEY,
  einkunftsart TEXT NOT NULL CHECK (einkunftsart IN ('arbeitnehmer', 'par18')),
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  bezeichnung TEXT NOT NULL,
  art TEXT NOT NULL,
  anschaffungsdatum TEXT NOT NULL,
  kosten_cent INTEGER NOT NULL CHECK (kosten_cent > 0),
  anteil_prozent INTEGER NOT NULL CHECK (anteil_prozent BETWEEN 1 AND 10000),
  nutzungsdauer_jahre INTEGER NOT NULL CHECK (nutzungsdauer_jahre BETWEEN 1 AND 50),
  begruendung TEXT NOT NULL DEFAULT '',
  ausgeschieden_am TEXT,
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE INDEX buchung_rechner ON buchung (rechner, steuerjahr);
CREATE INDEX buchung_wirtschaftsgut ON buchung (wirtschaftsgut_id);
-- Je Rechner, Person, Objekt/Wirtschaftsgut und Jahr höchstens ein aktiver automatischer Eintrag
-- Schlüssel: Objekt (Gebäude-AfA), Wirtschaftsgut (AfA) bzw. Person (Wochenmuster)
CREATE UNIQUE INDEX buchung_rechner_eindeutig ON buchung (rechner, IFNULL(objekt_id, IFNULL(wirtschaftsgut_id, person)), steuerjahr)
  WHERE rechner IS NOT NULL AND geloescht_am IS NULL;
`,
  },
  {
    nummer: 5,
    beschreibung: 'Modul V: Kinder, Kapitalerträge, besondere Lohnfälle, persönliche Angaben; Serien mit Kind und Arbeitskosten',
    sql: `
CREATE TABLE kind (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  geburtsdatum TEXT NOT NULL,
  zuordnung TEXT NOT NULL CHECK (zuordnung IN ('A', 'B', 'gemeinsam')),
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE kind_jahr (
  kind_id TEXT NOT NULL REFERENCES kind (id) ON DELETE CASCADE,
  jahr INTEGER NOT NULL,
  monate INTEGER NOT NULL CHECK (monate BETWEEN 0 AND 12),
  PRIMARY KEY (kind_id, jahr)
);

CREATE TABLE kapitalertrag (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL CHECK (person IN ('A', 'B', 'gemeinsam')),
  jahr INTEGER NOT NULL,
  bank TEXT NOT NULL,
  ertraege_cent INTEGER NOT NULL DEFAULT 0,
  aktiengewinne_cent INTEGER NOT NULL DEFAULT 0 CHECK (aktiengewinne_cent >= 0),
  aktienverluste_cent INTEGER NOT NULL DEFAULT 0 CHECK (aktienverluste_cent >= 0),
  sonstige_verluste_cent INTEGER NOT NULL DEFAULT 0 CHECK (sonstige_verluste_cent >= 0),
  kapest_cent INTEGER NOT NULL DEFAULT 0 CHECK (kapest_cent >= 0),
  soli_cent INTEGER NOT NULL DEFAULT 0 CHECK (soli_cent >= 0),
  kist_cent INTEGER NOT NULL DEFAULT 0 CHECK (kist_cent >= 0),
  quellensteuer_cent INTEGER NOT NULL DEFAULT 0 CHECK (quellensteuer_cent >= 0),
  sparer_genutzt_cent INTEGER NOT NULL DEFAULT 0 CHECK (sparer_genutzt_cent >= 0),
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE lohnfall (
  id TEXT PRIMARY KEY,
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  jahr INTEGER NOT NULL,
  art TEXT NOT NULL CHECK (art IN ('abfindung', 'mehrjaehrig', 'ohne_lstb', 'steuerfrei_dba', 'elterngeld', 'krankengeld', 'alg1', 'kurzarbeitergeld', 'lohnersatz_sonstiges')),
  betrag_cent INTEGER NOT NULL CHECK (betrag_cent > 0),
  beschreibung TEXT NOT NULL DEFAULT '',
  erstellt_am TEXT NOT NULL,
  geaendert_am TEXT NOT NULL
);

CREATE TABLE person_angaben (
  person TEXT NOT NULL CHECK (person IN ('A', 'B')),
  jahr INTEGER NOT NULL,
  gdb INTEGER NOT NULL DEFAULT 0 CHECK (gdb BETWEEN 0 AND 100),
  merkzeichen_hbl INTEGER NOT NULL DEFAULT 0 CHECK (merkzeichen_hbl IN (0, 1)),
  merkzeichen_g INTEGER NOT NULL DEFAULT 0 CHECK (merkzeichen_g IN (0, 1)),
  merkzeichen_ag INTEGER NOT NULL DEFAULT 0 CHECK (merkzeichen_ag IN (0, 1)),
  pflegt_pflegegrad INTEGER NOT NULL DEFAULT 0 CHECK (pflegt_pflegegrad BETWEEN 0 AND 5),
  alleinerziehend_monate INTEGER NOT NULL DEFAULT 0 CHECK (alleinerziehend_monate BETWEEN 0 AND 12),
  krankengeld_anspruch INTEGER NOT NULL DEFAULT 1 CHECK (krankengeld_anspruch IN (0, 1)),
  unterhalt_empfaenger_einkuenfte_cent INTEGER NOT NULL DEFAULT 0 CHECK (unterhalt_empfaenger_einkuenfte_cent >= 0),
  weitere_einkuenfte_cent INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (person, jahr)
);

ALTER TABLE serie ADD COLUMN kind_id TEXT;
ALTER TABLE serie ADD COLUMN arbeitskosten_cent INTEGER CHECK (arbeitskosten_cent IS NULL OR arbeitskosten_cent >= 0);
CREATE INDEX kapitalertrag_jahr ON kapitalertrag (jahr);
CREATE INDEX lohnfall_jahr ON lohnfall (jahr);
`,
  },
  {
    nummer: 6,
    beschreibung: 'Objekte: Verkaufsdatum (Ende der AfA), frühere Eigentumsanteile je Zeitraum',
    sql: `
ALTER TABLE objekt ADD COLUMN verkauft_am TEXT;

CREATE TABLE objekt_eigentum_frueher (
  objekt_id TEXT NOT NULL REFERENCES objekt (id) ON DELETE CASCADE,
  bis_jahr INTEGER NOT NULL,
  person TEXT NOT NULL REFERENCES person (id),
  anteil_prozent INTEGER NOT NULL CHECK (anteil_prozent BETWEEN 1 AND 10000),
  PRIMARY KEY (objekt_id, bis_jahr, person)
);
`,
  },
  {
    nummer: 7,
    beschreibung: 'Bewirtungsbeleg: wer bewirtet wurde, Anlass, Teilnehmer',
    sql: `
ALTER TABLE buchung ADD COLUMN bewirtung_kreis TEXT CHECK (bewirtung_kreis IS NULL OR bewirtung_kreis IN ('geschaeftlich', 'kollegen'));
ALTER TABLE buchung ADD COLUMN bewirtung_anlass TEXT;
ALTER TABLE buchung ADD COLUMN bewirtung_teilnehmer TEXT;
`,
  },
];

export async function aktuelleVersion(db: Db): Promise<number> {
  const zeile = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return zeile?.user_version ?? 0;
}

/**
 * Bringt die Datenbank auf den neuesten Stand. Gibt die erreichte Version zurück.
 * Ist die Datenbank neuer als die App (z. B. nach Rückkehr zu einer älteren
 * App-Version), wird abgebrochen, statt Daten zu verändern.
 */
export async function migriere(db: Db, migrationen: readonly Migration[] = MIGRATIONEN): Promise<number> {
  pruefeReihenfolge(migrationen);
  await db.execAsync('PRAGMA foreign_keys = ON;');
  let version = await aktuelleVersion(db);
  const neueste = migrationen.length ? migrationen[migrationen.length - 1].nummer : 0;
  if (version > neueste) {
    throw new Error(
      `Die gespeicherten Daten stammen aus einer neueren App-Version (Datenstand ${version}, App kennt ${neueste}). Bitte die App aktualisieren.`,
    );
  }
  for (const m of migrationen) {
    if (m.nummer <= version) continue;
    await db.withTransactionAsync(async () => {
      await db.execAsync(m.sql);
      await db.execAsync(`PRAGMA user_version = ${m.nummer}`);
    });
    version = await aktuelleVersion(db);
    if (version !== m.nummer) {
      throw new Error(`Migration ${m.nummer} wurde nicht vollständig übernommen.`);
    }
  }
  return version;
}

function pruefeReihenfolge(migrationen: readonly Migration[]): void {
  migrationen.forEach((m, i) => {
    if (m.nummer !== i + 1) throw new Error(`Migrationen müssen lückenlos ab 1 nummeriert sein (Fehler bei ${m.nummer}).`);
  });
}
