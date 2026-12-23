import { ladeObjekte } from '../objekte';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aktuelleVersion, migriere, MIGRATIONEN, type Migration } from '../migrationen';
import {
  aendereBuchung,
  ausPapierkorbHolen,
  duplikatVorlage,
  endgueltigLoeschen,
  inPapierkorb,
  ladeBuchung,
  ladeBuchungen,
  ladeEinstellungen,
  ladeHaushalt,
  ladePapierkorb,
  legeBuchungAn,
  speichereEinstellung,
  speichereHaushalt,
} from '../repository';
import { SpeicherFehler, type Db } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';
import type { BuchungEingabe, Haushalt } from '../../domain/typen';
import { summeWirksam } from '../../domain/buchungen';

const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'HE',
  personen: [
    { id: 'A', name: 'Beispiel Anna', kirchensteuerpflichtig: true, geburtsjahr: 1985 },
    { id: 'B', name: 'Beispiel Ben', kirchensteuerpflichtig: false },
  ],
};
const eingabe = (x: Partial<BuchungEingabe> = {}): BuchungEingabe => ({
  einkunftsart: 'arbeitnehmer',
  person: 'A',
  typ: 'ausgabe',
  datum: '2026-04-10',
  steuerjahr: 2026,
  kategorie: 'fachliteratur',
  betragCent: 4990,
  anteilProzent: 10000,
  steuerfrei: false,
  beschreibung: 'Beispiel: Fachbuch',
  belegVerweis: 'Ordner 2026',
  ...x,
});

async function bereit(db: Db = neueTestDb()) {
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  return u;
}

describe('Migrationen', () => {
  it('neue Datenbank → neueste Version mit allen Tabellen', async () => {
    const db = neueTestDb();
    expect(await aktuelleVersion(db)).toBe(0);
    expect(await migriere(db)).toBe(MIGRATIONEN.length);
    const tabellen = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      [],
    );
    expect(tabellen.map((t) => t.name)).toEqual([
      'abwesenheit', 'beleg', 'beleg_datei', 'buchung', 'buchung_beleg', 'einstellung', 'haushalt', 'kapitalertrag', 'kind', 'kind_jahr', 'kleinunternehmer', 'lohnfall', 'lohnsteuerbescheinigung', 'lstb_zeile', 'objekt', 'objekt_eigentum', 'objekt_eigentum_frueher', 'person', 'person_angaben', 'serie', 'tag_ausnahme', 'vorauszahlung', 'wirtschaftsgut', 'wochenmuster',
    ]);
  });

  it('zweimal migrieren ändert nichts und behält Daten', async () => {
    const u = await bereit();
    await legeBuchungAn(u, eingabe(), paar);
    await migriere(u.db);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(1);
  });

  it('Migration 3 → 4 mit vorhandenen Daten: neue Spalten mit Standardwerten', async () => {
    const db = neueTestDb();
    await migriere(db, MIGRATIONEN.slice(0, 3));
    const u = testUmgebung(db);
    await speichereHaushalt(u, paar, 2026);
    // Eintrag im Schema von Version 3 (ohne die neuen Spalten)
    await db.runAsync(
      `INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, anteil_prozent, steuerfrei, beschreibung, beleg_verweis, erstellt_am, geaendert_am)
       VALUES ('alt', 'arbeitnehmer', 'A', 'ausgabe', '2026-03-01', 2026, 'arbeitsmittel', 4990, 10000, 0, 'Beispiel', '', '2026-03-01T10:00:00.000Z', '2026-03-01T10:00:00.000Z')`,
      [],
    );
    expect(await migriere(db)).toBe(MIGRATIONEN.length);
    const z = await db.getAllAsync<{ rechner: string | null; jaehrlich_ueblich: number }>('SELECT rechner, jaehrlich_ueblich FROM buchung', []);
    expect(z).toEqual([{ rechner: null, jaehrlich_ueblich: 0 }]);
    const l = await ladeBuchungen(db, 2026, 'arbeitnehmer');
    expect(l).toHaveLength(1);
    expect(l[0].rechner).toBeUndefined();
  });

  it('Migration 5 → 6 mit vorhandenem Objekt: Verkaufsdatum leer, keine früheren Anteile', async () => {
    const db = neueTestDb();
    await migriere(db, MIGRATIONEN.slice(0, 5));
    const u = testUmgebung(db);
    await speichereHaushalt(u, paar, 2026);
    await db.runAsync(
      `INSERT INTO objekt (id, name, art, vermieteter_anteil_prozent, notiz, archiviert, erstellt_am, geaendert_am)
       VALUES ('o', 'Beispielwohnung', 'wohnung', 10000, '', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
      [],
    );
    await db.runAsync("INSERT INTO objekt_eigentum (objekt_id, person, anteil_prozent) VALUES ('o', 'A', 10000)", []);
    expect(await migriere(db)).toBe(MIGRATIONEN.length);
    const [o] = await ladeObjekte(db, true);
    expect(o.verkauftAm).toBeUndefined();
    expect(o.eigentumFrueher).toEqual([]);
    expect(o.eigentum).toEqual([{ person: 'A', anteilProzent: 10000 }]);
  });

  it('fehlerhafte Migration wird komplett zurückgerollt', async () => {
    const db = neueTestDb();
    await migriere(db);
    const kaputt: Migration[] = [
      ...MIGRATIONEN,
      { nummer: MIGRATIONEN.length + 1, beschreibung: 'kaputt', sql: 'CREATE TABLE neu (a); SELECT * FROM gibtsnicht;' },
    ];
    await expect(migriere(db, kaputt)).rejects.toThrow();
    expect(await aktuelleVersion(db)).toBe(MIGRATIONEN.length);
    const neu = await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'neu'", []);
    expect(neu).toBeNull();
  });

  it('Datenbank aus neuerer App-Version wird nicht angefasst', async () => {
    const db = neueTestDb();
    await db.execAsync('PRAGMA user_version = 99');
    await expect(migriere(db)).rejects.toThrow(/neueren App-Version/);
  });

  it('Nummerierung muss lückenlos sein', async () => {
    await expect(migriere(neueTestDb(), [{ nummer: 2, beschreibung: '', sql: '' }])).rejects.toThrow(/lückenlos/);
  });

  it('Datenbank lehnt ungültige Werte selbst ab (CHECK)', async () => {
    const u = await bereit();
    await expect(
      u.db.runAsync(
        "INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, erstellt_am, geaendert_am) VALUES ('x','arbeitnehmer','C','ausgabe','2026-01-01',2026,'konto',100,'t','t')",
        [],
      ),
    ).rejects.toThrow();
  });
});

describe('Haushalt', () => {
  it('anlegen und laden', async () => {
    const u = await bereit();
    expect(await ladeHaushalt(u.db)).toEqual(paar);
  });

  it('noch kein Haushalt → null', async () => {
    const db = neueTestDb();
    await migriere(db);
    expect(await ladeHaushalt(db)).toBeNull();
  });

  it('ändern', async () => {
    const u = await bereit();
    const neu: Haushalt = { ...paar, veranlagung: 'einzel', bundesland: 'BY' };
    await speichereHaushalt(u, neu, 2026);
    expect(await ladeHaushalt(u.db)).toEqual(neu);
  });

  it('Person B lässt sich entfernen, solange sie keine Einträge hat', async () => {
    const u = await bereit();
    const allein: Haushalt = { veranlagung: 'einzel', bundesland: 'HE', personen: [paar.personen[0]] };
    await speichereHaushalt(u, allein, 2026);
    expect((await ladeHaushalt(u.db))?.personen).toHaveLength(1);
  });

  it('Person B mit Einträgen (auch im Papierkorb) wird nicht entfernt', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, eingabe({ person: 'B' }), paar);
    await inPapierkorb(u, id);
    const allein: Haushalt = { veranlagung: 'einzel', bundesland: 'HE', personen: [paar.personen[0]] };
    await expect(speichereHaushalt(u, allein, 2026)).rejects.toThrow(SpeicherFehler);
    expect((await ladeHaushalt(u.db))?.personen).toHaveLength(2);
  });

  it('Wechsel auf Einzelveranlagung geht nicht, solange Einträge „gemeinsam“ zugeordnet sind', async () => {
    const u = await bereit();
    // „gemeinsam“ ist für Werbungskosten nicht erlaubt; spätere Module (z. B. Privat) nutzen es.
    await u.db.runAsync(
      "INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, erstellt_am, geaendert_am) VALUES ('g1','privat','gemeinsam','ausgabe','2026-01-01',2026,'x',100,'t','t')",
      [],
    );
    await expect(speichereHaushalt(u, { ...paar, veranlagung: 'einzel' }, 2026)).rejects.toThrow(/gemeinsam/);
    expect((await ladeHaushalt(u.db))?.veranlagung).toBe('zusammen');
  });

  it('Fehler mitten im Speichern: Haushalt bleibt komplett unverändert (Rollback)', async () => {
    const u = await bereit();
    await u.db.execAsync(
      "CREATE TRIGGER kaputt BEFORE UPDATE ON person WHEN NEW.id = 'B' BEGIN SELECT RAISE(ABORT, 'Testfehler'); END;",
    );
    const neu: Haushalt = {
      veranlagung: 'einzel',
      bundesland: 'BY',
      personen: [
        { ...paar.personen[0], name: 'Geändert A' },
        { ...paar.personen[1], name: 'Geändert B' },
      ],
    };
    await expect(speichereHaushalt(u, neu, 2026)).rejects.toThrow(SpeicherFehler);
    expect(await ladeHaushalt(u.db)).toEqual(paar);
  });

  it('ungültiger Haushalt wird nicht gespeichert', async () => {
    const db = neueTestDb();
    await migriere(db);
    const u = testUmgebung(db);
    await expect(speichereHaushalt(u, { ...paar, personen: [paar.personen[0]] }, 2026)).rejects.toThrow(
      /zwei Personen/,
    );
    expect(await ladeHaushalt(db)).toBeNull();
  });
});

describe('Einstellungen', () => {
  it('Standardwerte und Speichern', async () => {
    const u = await bereit();
    const e = await ladeEinstellungen(u.db);
    expect(e.ersterStartErledigt).toBe(false);
    expect(e.aktiveModule).toEqual(['arbeitnehmer', 'privat']);
    await speichereEinstellung(u.db, 'ersterStartErledigt', true);
    await speichereEinstellung(u.db, 'aktiveModule', ['arbeitnehmer', 'vuv']);
    await speichereEinstellung(u.db, 'aktiveModule', ['arbeitnehmer']);
    const neu = await ladeEinstellungen(u.db);
    expect(neu.ersterStartErledigt).toBe(true);
    expect(neu.aktiveModule).toEqual(['arbeitnehmer']);
  });
  it('Ansicht: Standard „voll“, „belege“ wird gespeichert, unbekannter Wert fällt auf „voll“ zurück', async () => {
    const u = await bereit();
    expect((await ladeEinstellungen(u.db)).ansicht).toBe('voll');
    await speichereEinstellung(u.db, 'ansicht', 'belege');
    expect((await ladeEinstellungen(u.db)).ansicht).toBe('belege');
    await u.db.runAsync("UPDATE einstellung SET wert = '\"irgendwas\"' WHERE schluessel = 'ansicht'", []);
    expect((await ladeEinstellungen(u.db)).ansicht).toBe('voll');
  });
  it('beschädigter Wert führt zu klarer Meldung statt stiller Standardwerte', async () => {
    const u = await bereit();
    await u.db.runAsync("INSERT INTO einstellung VALUES ('aktiveModule', '{kaputt')", []);
    await expect(ladeEinstellungen(u.db)).rejects.toThrow(/beschädigt/);
  });
});

describe('Buchungen', () => {
  it('anlegen, laden, ändern', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, eingabe({ beschreibung: '  Beispiel mit Leerzeichen  ' }), paar);
    const b = await ladeBuchung(u.db, id);
    expect(b).toMatchObject({ ...eingabe(), beschreibung: 'Beispiel mit Leerzeichen', id });
    expect(b?.geloeschtAm).toBeUndefined();

    await aendereBuchung(u, id, eingabe({ betragCent: 12345, anteilProzent: 6667, person: 'B' }), paar);
    const g = await ladeBuchung(u.db, id);
    expect(g).toMatchObject({ betragCent: 12345, anteilProzent: 6667, person: 'B' });
    expect(g!.geaendertAm > g!.erstelltAm).toBe(true);
  });

  it('ungültige Eingabe wird nicht gespeichert', async () => {
    const u = await bereit();
    await expect(legeBuchungAn(u, eingabe({ betragCent: 0 }), paar)).rejects.toThrow(/Betrag/);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(0);
  });

  it('Ändern einer gelöschten oder unbekannten Buchung meldet einen Fehler', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, eingabe(), paar);
    await inPapierkorb(u, id);
    await expect(aendereBuchung(u, id, eingabe(), paar)).rejects.toThrow(SpeicherFehler);
    await expect(aendereBuchung(u, 'gibtsnicht', eingabe(), paar)).rejects.toThrow(SpeicherFehler);
  });

  it('Papierkorb: löschen, zurückholen, endgültig löschen', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, eingabe(), paar);
    await inPapierkorb(u, id);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(0);
    expect((await ladePapierkorb(u.db)).map((b) => b.id)).toEqual([id]);

    // doppelt löschen ist ein Fehler, keine stille Wiederholung
    await expect(inPapierkorb(u, id)).rejects.toThrow(SpeicherFehler);

    await ausPapierkorbHolen(u, id);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(1);
    expect(await ladePapierkorb(u.db)).toHaveLength(0);

    // endgültig löschen geht nur aus dem Papierkorb
    await expect(endgueltigLoeschen(u.db, id)).rejects.toThrow(SpeicherFehler);
    expect(await ladeBuchung(u.db, id)).not.toBeNull();
    await inPapierkorb(u, id);
    await endgueltigLoeschen(u.db, id);
    expect(await ladeBuchung(u.db, id)).toBeNull();
  });

  it('Duplizieren übernimmt alle Eingabefelder, aber nicht ID und Zeitstempel', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, eingabe({ anteilProzent: 5000 }), paar);
    const original = (await ladeBuchung(u.db, id))!;
    const vorlage = duplikatVorlage(original);
    expect(vorlage).toEqual(eingabe({ anteilProzent: 5000 }));
    const kopie = await legeBuchungAn(u, vorlage, paar);
    expect(kopie).not.toBe(id);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(2);
  });

  it('Buchung mit abweichendem Steuerjahr erscheint im gewählten Steuerjahr', async () => {
    const u = await bereit();
    await legeBuchungAn(u, eingabe({ datum: '2027-01-08', steuerjahr: 2026 }), paar);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(1);
    expect(await ladeBuchungen(u.db, 2027, 'arbeitnehmer')).toHaveLength(0);
  });
});

describe('Abnahme Phase 1 (SPEC 13): 2 Personen × 5 Einträge, App schließen, wieder öffnen', () => {
  let ordner: string;
  beforeAll(() => {
    ordner = mkdtempSync(join(tmpdir(), 'steuerakte-'));
  });
  afterAll(() => rmSync(ordner, { recursive: true, force: true }));

  it('alles ist nach dem Neustart da, ein gelöschter Eintrag lässt sich zurückholen', async () => {
    const pfad = join(ordner, 'steuerakte.db');
    const db1 = neueTestDb(pfad);
    const u1 = await bereit(db1);
    const kategorien = ['fahrt', 'arbeitsmittel', 'fortbildung', 'konto', 'telefon'];
    const ids: string[] = [];
    for (const person of ['A', 'B'] as const) {
      for (const [i, kategorie] of kategorien.entries()) {
        ids.push(
          await legeBuchungAn(
            u1,
            eingabe({ person, kategorie, betragCent: 10000 * (i + 1), beschreibung: `Beispiel ${person}${i}` }),
            paar,
          ),
        );
      }
    }
    await inPapierkorb(u1, ids[3]);
    db1.schliessen();

    // "App neu öffnen"
    const db2 = neueTestDb(pfad);
    await migriere(db2);
    const u2 = testUmgebung(db2);
    expect(await ladeHaushalt(db2)).toEqual(paar);
    const sichtbar = await ladeBuchungen(db2, 2026, 'arbeitnehmer');
    expect(sichtbar).toHaveLength(9);
    expect(summeWirksam(sichtbar)).toBe(2 * 150000 - 40000);

    await ausPapierkorbHolen(u2, ids[3]);
    expect(await ladeBuchungen(db2, 2026, 'arbeitnehmer')).toHaveLength(10);
    db2.schliessen();
  });
});
