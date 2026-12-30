import type { BuchungEingabe } from '../../domain/typen';
import { paar } from '../../domain/__tests__/hilfen';
import { migriere, MIGRATIONEN } from '../migrationen';
import { aendereBuchung, duplikatVorlage, ladeBuchung, legeBuchungAn, speichereHaushalt } from '../repository';
import { legeSerieAn } from '../serien';
import { leseSicherung, spieleSicherungEin } from '../sicherung';
import { neueTestDb, testUmgebung } from './testDb';

const e: BuchungEingabe = {
  einkunftsart: 'par18', person: 'A', typ: 'ausgabe', datum: '2026-05-12', steuerjahr: 2026, kategorie: 'bewirtung', betragCent: 30000,
  anteilProzent: 7000, steuerfrei: false, beschreibung: '', belegVerweis: '',
  bewirtung: { kreis: 'geschaeftlich', anlass: ' Angebot Website ', teilnehmer: 'Erika Beispiel, Max Muster' },
};
async function bereit() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  return u;
}

describe('Bewirtung in der Datenbank (E-82)', () => {
  it('Migration 6 → 7: vorhandene Einträge bleiben, ohne Bewirtung', async () => {
    const db = neueTestDb();
    await migriere(db, MIGRATIONEN.slice(0, 6));
    await db.runAsync(
      `INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, beschreibung, beleg_verweis, erstellt_am, geaendert_am)
       VALUES ('alt', 'arbeitnehmer', 'A', 'ausgabe', '2026-04-10', 2026, 'fachliteratur', 4990, 'Beispiel', '', 'x', 'x')`,
      [],
    );
    await migriere(db);
    const b = await ladeBuchung(db, 'alt');
    expect(b).toMatchObject({ betragCent: 4990, beschreibung: 'Beispiel' });
    expect(b?.bewirtung).toBeUndefined();
  });
  it('anlegen, ändern, Kategorie wechseln (Angaben verschwinden)', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, e, paar);
    expect((await ladeBuchung(u.db, id))?.bewirtung).toEqual({ kreis: 'geschaeftlich', anlass: 'Angebot Website', teilnehmer: 'Erika Beispiel, Max Muster' });
    await aendereBuchung(u, id, { ...e, anteilProzent: 10000, bewirtung: { kreis: 'kollegen', anlass: 'Projektabschluss', teilnehmer: 'Team' } }, paar);
    const b = (await ladeBuchung(u.db, id))!;
    expect([b.anteilProzent, b.bewirtung]).toEqual([10000, { kreis: 'kollegen', anlass: 'Projektabschluss', teilnehmer: 'Team' }]);
    expect(duplikatVorlage(b).bewirtung).toEqual(b.bewirtung);
    await aendereBuchung(u, id, { ...e, kategorie: 'software', bewirtung: undefined }, paar);
    expect((await ladeBuchung(u.db, id))?.bewirtung).toBeUndefined();
  });
  it('100 % bei geschäftlichem Anlass wird nicht gespeichert', async () => {
    const u = await bereit();
    await expect(legeBuchungAn(u, { ...e, anteilProzent: 10000 }, paar)).rejects.toThrow(/gesetzlich festgelegt/);
  });
  it('keine Serie für Bewirtung', async () => {
    const u = await bereit();
    const { datum, steuerjahr: _j, ...vorlage } = e;
    await expect(legeSerieAn(u, { vorlage, rhythmus: 'monatlich', tagImMonat: 12, beginn: datum }, paar, '2026-06-30')).rejects.toThrow(/eigenen Beleg/);
  });
  it('Datensicherung enthält die Angaben', async () => {
    const u = await bereit();
    const id = await legeBuchungAn(u, e, paar);
    const s = await leseSicherung(u.db, 'x');
    const ziel = await bereit();
    await spieleSicherungEin(ziel, s);
    expect((await ladeBuchung(ziel.db, id))?.bewirtung?.teilnehmer).toBe('Erika Beispiel, Max Muster');
  });
});
