import { strToU8, unzipSync, zipSync } from 'fflate';
import { legeBelegAn } from '../belege';
import { migriere, MIGRATIONEN } from '../migrationen';
import { speichereObjekt } from '../objekte';
import { ladeBuchungen, legeBuchungAn, speichereHaushalt } from '../repository';
import { SpeicherFehler } from '../schnittstelle';
import { belegDateinamen, entpackeSicherung, leseSicherung, sicherungZip, spieleSicherungEin, uebersicht } from '../sicherung';
import { neueTestDb, testUmgebung } from './testDb';
import type { BuchungEingabe, Haushalt } from '../../domain/typen';

const paar: Haushalt = {
  veranlagung: 'zusammen', bundesland: 'BY',
  personen: [{ id: 'A', name: 'Beispiel Anna', kirchensteuerpflichtig: false }, { id: 'B', name: 'Beispiel Ben', kirchensteuerpflichtig: true }],
};
const e = (x: Partial<BuchungEingabe> = {}): BuchungEingabe => ({
  einkunftsart: 'arbeitnehmer', person: 'A', typ: 'ausgabe', datum: '2026-03-01', steuerjahr: 2026, kategorie: 'arbeitsmittel',
  betragCent: 8999, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Beispiel Maus', belegVerweis: '', ...x,
});

async function mitDaten() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  const beleg = await legeBelegAn(u, [{ name: 'beleg-1.jpg', art: 'bild' }, { name: 'beleg-2.pdf', art: 'pdf' }], 'Beispiel-Bon');
  await legeBuchungAn(u, e(), paar, [beleg]);
  await legeBuchungAn(u, e({ person: 'B', betragCent: 12345, beschreibung: 'Beispiel Fachbuch' }), paar);
  await speichereObjekt(u, {
    name: 'Beispiel-Wohnung', art: 'wohnung', notiz: '', archiviert: false, vermieteterAnteilProzent: 10000,
    eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }],
    eigentumFrueher: [{ bisJahr: 2025, eigentum: [{ person: 'A', anteilProzent: 10000 }] }],
  }, paar, 2026);
  return u;
}

const dateiInhalt: Record<string, Uint8Array> = { 'beleg-1.jpg': strToU8('JPEG-Beispiel'), 'beleg-2.pdf': strToU8('%PDF-Beispiel') };
const ohneZeit = (s: { erstelltAm: string }) => ({ ...s, erstelltAm: '' });

describe('Datensicherung', () => {
  it('Sichern und in eine leere Datenbank einspielen ergibt denselben Inhalt, Belegdateien liegen in der ZIP', async () => {
    const quelle = await mitDaten();
    const s = await leseSicherung(quelle.db, '2026-12-21T20:00:00.000Z');
    expect(belegDateinamen(s).sort()).toEqual(['beleg-1.jpg', 'beleg-2.pdf']);
    const { zip, fehlend } = sicherungZip(s, (n) => dateiInhalt[n] ?? null);
    expect(fehlend).toEqual([]);
    expect(Object.keys(unzipSync(zip)).sort()).toEqual(['belege/beleg-1.jpg', 'belege/beleg-2.pdf', 'steuerakte.json']);

    const ziel = neueTestDb();
    await migriere(ziel);
    const zu = testUmgebung(ziel);
    const { sicherung, dateien } = await entpackeSicherung(ziel, zip);
    expect([...dateien.keys()].sort()).toEqual(['beleg-1.jpg', 'beleg-2.pdf']);
    const ue = uebersicht(sicherung, dateien, () => false);
    expect([ue.buchungen, ue.belege, ue.belegDateien, ue.fehlendeDateien]).toEqual([2, 1, 2, []]);
    await spieleSicherungEin(zu, sicherung);
    expect(ohneZeit(await leseSicherung(ziel, 'x'))).toEqual(ohneZeit(s));
    expect((await ladeBuchungen(ziel, 2026, 'arbeitnehmer')).map((b) => b.betragCent).sort()).toEqual([12345, 8999]);
  });

  it('ersetzt vorhandene Daten vollständig', async () => {
    const quelle = await mitDaten();
    const s = await leseSicherung(quelle.db, 'x');
    const ziel = await mitDaten();
    await legeBuchungAn(ziel, e({ betragCent: 777, beschreibung: 'Beispiel nur im Ziel' }), paar);
    await spieleSicherungEin(ziel, s);
    const b = await ladeBuchungen(ziel.db, 2026, 'arbeitnehmer');
    expect(b).toHaveLength(2);
    expect(b.some((x) => x.betragCent === 777)).toBe(false);
  });

  it('scheitert eine Zeile, bleibt der alte Stand unverändert und die Meldung ist klar', async () => {
    const quelle = await mitDaten();
    const s = await leseSicherung(quelle.db, 'x');
    const kaputt = JSON.parse(JSON.stringify(s));
    kaputt.tabellen.find((t: { name: string }) => t.name === 'buchung').zeilen[0].person = 'X'; // verletzt CHECK
    const ziel = await mitDaten();
    await legeBuchungAn(ziel, e({ betragCent: 777, beschreibung: 'Beispiel nur im Ziel' }), paar);
    await expect(spieleSicherungEin(ziel, kaputt)).rejects.toThrow(/bisherigen Daten sind unverändert/);
    expect(await ladeBuchungen(ziel.db, 2026, 'arbeitnehmer')).toHaveLength(3);
  });

  it('verletzte Fremdschlüssel (Beleg-Verknüpfung ohne Buchung) werden abgelehnt', async () => {
    const quelle = await mitDaten();
    const s = await leseSicherung(quelle.db, 'x');
    const kaputt = JSON.parse(JSON.stringify(s));
    kaputt.tabellen.find((t: { name: string }) => t.name === 'buchung_beleg').zeilen[0].buchung_id = 'gibt-es-nicht';
    const ziel = await mitDaten();
    await expect(spieleSicherungEin(ziel, kaputt)).rejects.toBeInstanceOf(SpeicherFehler);
    expect(await ladeBuchungen(ziel.db, 2026, 'arbeitnehmer')).toHaveLength(2);
  });

  it('Sicherung einer älteren App-Version (Schema 5) lässt sich in die aktuelle einspielen', async () => {
    const alt = neueTestDb();
    await migriere(alt, MIGRATIONEN.slice(0, 5));
    const ua = testUmgebung(alt);
    await speichereHaushalt(ua, paar, 2026);
    // Direkt per SQL wie in der alten Version (die heutige App schreibt Spalten, die es dort noch nicht gab)
    await alt.runAsync(
      `INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, beschreibung, beleg_verweis, erstellt_am, geaendert_am)
       VALUES ('alt', 'arbeitnehmer', 'A', 'ausgabe', '2026-04-10', 2026, 'fachliteratur', 4990, 'Beispiel', '', 'x', 'x')`,
      [],
    );
    const s = await leseSicherung(alt, 'x');
    expect(s.schema).toBe(5);
    const ziel = neueTestDb();
    await migriere(ziel);
    const { zip } = sicherungZip(s, () => null);
    const { sicherung } = await entpackeSicherung(ziel, zip);
    await spieleSicherungEin(testUmgebung(ziel), sicherung);
    const l = await ladeBuchungen(ziel, 2026, 'arbeitnehmer');
    expect(l.map((b) => [b.id, b.betragCent, b.bewirtung])).toEqual([['alt', 4990, undefined]]);
  });

  it('lehnt fremde, beschädigte und neuere Dateien mit klarer Meldung ab', async () => {
    const u = await mitDaten();
    const s = await leseSicherung(u.db, 'x');
    const zipMit = (json: unknown, extra: Record<string, Uint8Array> = {}) => zipSync({ 'steuerakte.json': strToU8(JSON.stringify(json)), ...extra });
    await expect(entpackeSicherung(u.db, strToU8('kein zip'))).rejects.toThrow(/keine Steuerakte-Sicherung/);
    await expect(entpackeSicherung(u.db, zipSync({ 'a.txt': strToU8('x') }))).rejects.toThrow(/steuerakte.json fehlt/);
    await expect(entpackeSicherung(u.db, zipMit({ ...s, schema: 99 }))).rejects.toThrow(/neueren App-Version/);
    await expect(entpackeSicherung(u.db, zipMit({ ...s, app: 'Andere' }))).rejects.toThrow(/keine Steuerakte-Sicherung/);
    const fremdeSpalte = JSON.parse(JSON.stringify(s));
    fremdeSpalte.tabellen[0].zeilen[0].hack = 1;
    await expect(entpackeSicherung(u.db, zipMit(fremdeSpalte))).rejects.toThrow(/unbekannte Spalte/);
    await expect(entpackeSicherung(u.db, zipMit({ ...s, tabellen: [...s.tabellen, { name: 'gibtsnicht', zeilen: [] }] }))).rejects.toThrow(/unbekannte Tabelle/);
    await expect(entpackeSicherung(u.db, zipMit(s, { 'belege/../../x.jpg': strToU8('x') }))).rejects.toThrow(/unzulässige Datei/);
    await expect(entpackeSicherung(u.db, zipMit({ ...s, tabellen: s.tabellen.filter((t) => t.name !== 'haushalt') }))).rejects.toThrow(/keinen Haushalt/);
    // falsche Typen: Text oder Kommazahl in einer Cent-Spalte, Zahl in einer Text-Spalte
    for (const [spalte, wert] of [['betrag_cent', 'kein Betrag'], ['betrag_cent', 12.5], ['beschreibung', 42]] as const) {
      const falsch = JSON.parse(JSON.stringify(s));
      falsch.tabellen.find((t: { name: string }) => t.name === 'buchung').zeilen[0][spalte] = wert;
      await expect(entpackeSicherung(u.db, zipMit(falsch))).rejects.toThrow(`ungültigen Wert in „buchung.${spalte}“`);
    }
  });

  it('fehlende Belegdateien werden gemeldet; Dateien, die schon auf dem Gerät liegen, zählen nicht als fehlend', async () => {
    const u = await mitDaten();
    const s = await leseSicherung(u.db, 'x');
    const { zip, fehlend } = sicherungZip(s, (n) => (n === 'beleg-1.jpg' ? dateiInhalt[n] : null));
    expect(fehlend).toEqual(['beleg-2.pdf']);
    const { sicherung, dateien } = await entpackeSicherung(u.db, zip);
    expect(uebersicht(sicherung, dateien, () => false).fehlendeDateien).toEqual(['beleg-2.pdf']);
    expect(uebersicht(sicherung, dateien, (n) => n === 'beleg-2.pdf').fehlendeDateien).toEqual([]);
  });
});
