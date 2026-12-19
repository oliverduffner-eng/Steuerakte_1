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
