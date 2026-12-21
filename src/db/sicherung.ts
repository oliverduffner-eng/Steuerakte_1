/**
 * Datensicherung und Wiederherstellung (SPEC 13, Phase 6).
 *
 * Eine Sicherung ist eine ZIP-Datei mit
 * - `steuerakte.json`: alle Tabellen der Datenbank, Schema-Version, Zeitpunkt,
 * - `belege/<name>`: die Belegdateien aus dem App-Speicher.
 *
 * Wiederherstellen ersetzt den gesamten Datenbank-Inhalt in einer Transaktion:
 * Scheitert ein Schritt, bleibt der alte Stand vollständig erhalten. Belegdateien
 * werden nur ergänzt, nie gelöscht oder überschrieben (CLAUDE.md: Belege nie automatisch löschen).
 * Sicherungen älterer App-Versionen lassen sich einspielen (Migrationen fügen nur Tabellen und
 * Spalten hinzu, neue Spalten haben Standardwerte); Sicherungen neuerer Versionen werden abgelehnt.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { exklusiv, lese } from './hilfen';
import { aktuelleVersion as schemaVersion } from './migrationen';
import type { Umgebung } from './repository';
import { SpeicherFehler, type Db, type Parameter } from './schnittstelle';

export const SICHERUNG_FORMAT = 1;
const JSON_NAME = 'steuerakte.json';
const BELEG_ORDNER = 'belege/';
/** Belegdateien heißen <uuid>.jpg oder <uuid>.pdf; alles andere wird abgelehnt (kein Pfad außerhalb des Ordners). */
const BELEG_NAME = /^[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|pdf)$/;

export type Zeile = Record<string, Parameter>;

export interface Sicherung {
  format: number;
  app: 'Steuerakte';
  /** Schema-Version der Datenbank (PRAGMA user_version) beim Sichern */
  schema: number;
  erstelltAm: string;
  /** Tabellen in Anlage-Reihenfolge */
  tabellen: { name: string; zeilen: Zeile[] }[];
}

export interface SicherungUebersicht {
  erstelltAm: string;
  schema: number;
  buchungen: number;
  belege: number;
  belegDateien: number;
  /** Belegdateien, die weder in der Sicherung noch auf dem Gerät liegen */
  fehlendeDateien: string[];
}

/** Alle eigenen Tabellen in der Reihenfolge, in der die Migrationen sie angelegt haben. */
export async function tabellenListe(db: Db): Promise<string[]> {
  const t = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid",
    [],
  );
  return t.map((x) => x.name);
}

async function spalten(db: Db, tabelle: string): Promise<Map<string, string>> {
  const s = await db.getAllAsync<{ name: string; type: string }>(`SELECT name, type FROM pragma_table_info(?)`, [tabelle]);
  return new Map(s.map((x) => [x.name, x.type.toUpperCase()]));
}

/** Passt der Wert zum Spaltentyp? INTEGER-Spalten (Cent, Hundertstel-Prozent, Jahre) nur ganze Zahlen, TEXT nur Text. */
function passtZuTyp(v: Parameter, typ: string): boolean {
  if (v === null) return true;
  if (typ.includes('INT')) return typeof v === 'number' && Number.isSafeInteger(v);
  if (typ.includes('TEXT')) return typeof v === 'string';
  return true;
}

const zitiert = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** Liest den gesamten Datenbank-Inhalt. */
export async function leseSicherung(db: Db, jetzt: string): Promise<Sicherung> {
  return lese(async () => {
    const tabellen: Sicherung['tabellen'] = [];
    for (const name of await tabellenListe(db)) {
      const zeilen = await db.getAllAsync<Zeile>(`SELECT * FROM ${zitiert(name)}`, []);
      tabellen.push({ name, zeilen });
    }
    return { format: SICHERUNG_FORMAT, app: 'Steuerakte', schema: await schemaVersion(db), erstelltAm: jetzt, tabellen };
  }, 'Die Daten für die Sicherung konnten nicht gelesen werden.');
}

/** Namen aller Belegdateien, auf die die Sicherung verweist. */
export function belegDateinamen(s: Sicherung): string[] {
  const t = s.tabellen.find((x) => x.name === 'beleg_datei');
  return (t?.zeilen ?? []).map((z) => String(z.name));
}

/**
 * Baut die ZIP-Datei. `lies` liefert den Inhalt einer Belegdatei oder null, wenn sie fehlt;
 * fehlende Dateien werden gemeldet, nicht verschwiegen.
 */
export function sicherungZip(s: Sicherung, lies: (name: string) => Uint8Array | null): { zip: Uint8Array; fehlend: string[] } {
  const dateien: Zippable = { [JSON_NAME]: strToU8(JSON.stringify(s)) };
  const fehlend: string[] = [];
  for (const name of belegDateinamen(s)) {
    const inhalt = BELEG_NAME.test(name) ? lies(name) : null;
    if (inhalt) dateien[BELEG_ORDNER + name] = [inhalt, { level: 0 }];
    else fehlend.push(name);
  }
  return { zip: zipSync(dateien, { level: 6 }), fehlend };
}

function istWert(v: unknown): v is Parameter {
  return v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));
}

/**
 * Entpackt und prüft eine Sicherung gegen die aktuelle Datenbank.
 * Wirft eine klare Meldung, wenn die Datei keine (passende) Sicherung ist.
 */
export async function entpackeSicherung(db: Db, zip: Uint8Array): Promise<{ sicherung: Sicherung; dateien: Map<string, Uint8Array> }> {
  let inhalt: Record<string, Uint8Array>;
  try {
    inhalt = unzipSync(zip);
  } catch (e) {
    throw new SpeicherFehler('Die Datei ist keine Steuerakte-Sicherung (kein lesbares ZIP).', e);
  }
  const json = inhalt[JSON_NAME];
  if (!json) throw new SpeicherFehler('Die Datei ist keine Steuerakte-Sicherung (steuerakte.json fehlt).');
  let roh: unknown;
  try {
    roh = JSON.parse(strFromU8(json));
  } catch (e) {
    throw new SpeicherFehler('Die Sicherung ist beschädigt (steuerakte.json nicht lesbar).', e);
  }
  const s = roh as Partial<Sicherung>;
  if (!s || s.app !== 'Steuerakte' || s.format !== SICHERUNG_FORMAT || !Array.isArray(s.tabellen) || typeof s.erstelltAm !== 'string') {
    throw new SpeicherFehler('Die Datei ist keine Steuerakte-Sicherung oder hat ein unbekanntes Format.');
  }
  if (typeof s.schema !== 'number' || !Number.isInteger(s.schema) || s.schema < 1) {
    throw new SpeicherFehler('Die Sicherung ist beschädigt (Schema-Version fehlt).');
  }
  const aktuell = await schemaVersion(db);
  if (s.schema > aktuell) {
    throw new SpeicherFehler('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.');
  }
  const vorhanden = new Set(await tabellenListe(db));
  const gesehen = new Set<string>();
  for (const t of s.tabellen) {
    if (!t || typeof t.name !== 'string' || !Array.isArray(t.zeilen)) throw new SpeicherFehler('Die Sicherung ist beschädigt (Tabelle ohne Namen).');
    if (!vorhanden.has(t.name)) throw new SpeicherFehler(`Die Sicherung enthält die unbekannte Tabelle „${t.name}“.`);
    if (gesehen.has(t.name)) throw new SpeicherFehler(`Die Sicherung enthält die Tabelle „${t.name}“ doppelt.`);
    gesehen.add(t.name);
    const erlaubt = await spalten(db, t.name);
    for (const z of t.zeilen) {
      if (!z || typeof z !== 'object' || Array.isArray(z)) throw new SpeicherFehler(`Die Sicherung ist beschädigt (Tabelle „${t.name}“).`);
      for (const [k, v] of Object.entries(z)) {
        if (!erlaubt.has(k)) throw new SpeicherFehler(`Die Sicherung enthält die unbekannte Spalte „${t.name}.${k}“.`);
        if (!istWert(v) || !passtZuTyp(v, erlaubt.get(k) ?? '')) throw new SpeicherFehler(`Die Sicherung enthält einen ungültigen Wert in „${t.name}.${k}“.`);
      }
    }
  }
  if (!gesehen.has('haushalt')) throw new SpeicherFehler('Die Sicherung enthält keinen Haushalt und kann nicht eingespielt werden.');
  const dateien = new Map<string, Uint8Array>();
  for (const [pfad, daten] of Object.entries(inhalt)) {
    if (!pfad.startsWith(BELEG_ORDNER) || pfad === BELEG_ORDNER) continue;
    const name = pfad.slice(BELEG_ORDNER.length);
    if (!BELEG_NAME.test(name)) throw new SpeicherFehler(`Die Sicherung enthält eine unzulässige Datei „${pfad}“.`);
    dateien.set(name, daten);
  }
  const sicherung = s as Sicherung;
  for (const name of belegDateinamen(sicherung)) {
    if (!BELEG_NAME.test(name)) throw new SpeicherFehler(`Die Sicherung enthält einen unzulässigen Belegnamen „${name}“.`);
  }
  return { sicherung, dateien };
}

/** Kurze Übersicht für die Rückfrage vor dem Einspielen. */
export function uebersicht(s: Sicherung, dateien: ReadonlyMap<string, unknown>, aufGeraet: (name: string) => boolean): SicherungUebersicht {
  const anzahl = (name: string, nurAktiv = false) =>
    (s.tabellen.find((t) => t.name === name)?.zeilen ?? []).filter((z) => !nurAktiv || z.geloescht_am == null).length;
  const namen = belegDateinamen(s);
  return {
    erstelltAm: s.erstelltAm,
    schema: s.schema,
    buchungen: anzahl('buchung', true),
    belege: anzahl('beleg', true),
    belegDateien: namen.length,
    fehlendeDateien: namen.filter((n) => !dateien.has(n) && !aufGeraet(n)),
  };
}

/**
 * Ersetzt den gesamten Datenbank-Inhalt durch die Sicherung (eine Transaktion).
 * Fremdschlüssel werden erst beim Abschluss geprüft (defer_foreign_keys), damit die
 * Reihenfolge der Tabellen keine Rolle spielt. Jede Zeile wird geprüft eingefügt.
 */
export async function spieleSicherungEin(u: Umgebung, s: Sicherung): Promise<void> {
  const db = u.db;
  await exklusiv(db, async () => {
    const tabellen = await tabellenListe(db);
    try {
      await db.withTransactionAsync(async () => {
        await db.execAsync('PRAGMA defer_foreign_keys = ON');
        for (const name of [...tabellen].reverse()) await db.runAsync(`DELETE FROM ${zitiert(name)}`, []);
        for (const name of tabellen) {
          const t = s.tabellen.find((x) => x.name === name);
          for (const z of t?.zeilen ?? []) {
            const k = Object.keys(z);
            if (k.length === 0) continue;
            const r = await db.runAsync(
              `INSERT INTO ${zitiert(name)} (${k.map(zitiert).join(', ')}) VALUES (${k.map(() => '?').join(', ')})`,
              k.map((x) => z[x]),
            );
            if (r.changes !== 1) throw new SpeicherFehler(`Eine Zeile der Tabelle „${name}“ wurde nicht übernommen.`);
          }
        }
        // Gegenprobe: jede Tabelle hat genau so viele Zeilen wie die Sicherung
        for (const name of tabellen) {
          const soll = s.tabellen.find((x) => x.name === name)?.zeilen.length ?? 0;
          const ist = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${zitiert(name)}`, []);
          if ((ist?.n ?? -1) !== soll) throw new SpeicherFehler(`Tabelle „${name}“: ${ist?.n ?? '?'} statt ${soll} Zeilen.`);
        }
      });
    } catch (e) {
      const grund = e instanceof Error ? e.message : String(e);
      throw new SpeicherFehler(`Die Sicherung konnte nicht eingespielt werden. Deine bisherigen Daten sind unverändert. (${grund})`, e);
    }
  });
}
