import { berechneSteuer } from '../../domain/berechnung/steuer';
import type { Haushalt } from '../../domain/typen';
import { LEERE_ANGABEN } from '../../domain/typen';
import { migriere } from '../migrationen';
import {
  ladeAngaben, ladeKapitalertraege, ladeKinder, ladeLohnfaelle, ladeSteuerdaten, loescheKapitalertrag, loescheKind, loescheLohnfall,
  speichereAngaben, speichereKapitalertrag, speichereKind, speichereLohnfall,
} from '../modulV';
import { aendereBuchung, inPapierkorb, ladeBuchungen, legeBuchungAn, speichereHaushalt } from '../repository';
import { legeSerieAn, ladeSerien } from '../serien';
import { SpeicherFehler } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';

const paar: Haushalt = {
  veranlagung: 'zusammen', bundesland: 'NI',
  personen: [{ id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false }, { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: false }],
};

async function bereit() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  return u;
}

const kita = (kindId?: string) => ({
  einkunftsart: 'privat' as const, person: 'gemeinsam' as const, typ: 'ausgabe' as const, datum: '2026-02-01', steuerjahr: 2026, kategorie: 'kinderbetreuung',
  betragCent: 30000, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Beispiel-Kita', belegVerweis: '', kindId,
});

describe('Modul V in der Datenbank', () => {
  it('Zweite Person entfernen ist gesperrt, solange Kinder, Kapitalerträge, Lohnfälle oder Angaben an ihr hängen', async () => {
    const allein: Haushalt = { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] };
    for (const anlegen of [
      (u: Awaited<ReturnType<typeof bereit>>) => speichereKind(u, { name: 'Beispielkind', geburtsdatum: '2021-06-01', zuordnung: 'gemeinsam', kindergeldMonate: {} }),
      (u: Awaited<ReturnType<typeof bereit>>) =>
        speichereKapitalertrag(u, { person: 'B', jahr: 2026, bank: 'Beispielbank', ertraegeCent: 100, aktiengewinneCent: 0, aktienverlusteCent: 0, sonstigeVerlusteCent: 0, kapestCent: 0, soliCent: 0, kistCent: 0, quellensteuerCent: 0, sparerGenutztCent: 0 }),
      (u: Awaited<ReturnType<typeof bereit>>) => speichereLohnfall(u, { person: 'B', jahr: 2026, art: 'elterngeld', betragCent: 100, beschreibung: '' }),
      (u: Awaited<ReturnType<typeof bereit>>) => speichereAngaben(u, { ...LEERE_ANGABEN('B', 2026), gdb: 50 }),
      (u: Awaited<ReturnType<typeof bereit>>) => speichereAngaben(u, { ...LEERE_ANGABEN('B', 2026), weitereEinkuenfteCent: -100 }),
      (u: Awaited<ReturnType<typeof bereit>>) => speichereKind(u, { name: 'Beispielkind', geburtsdatum: '2021-06-01', zuordnung: 'B', kindergeldMonate: {} }),
    ]) {
      const u = await bereit();
      await anlegen(u);
      await expect(speichereHaushalt(u, allein, 2026)).rejects.toThrow(/zweite Person/);
    }
    // Leere Angaben (nur gespeichert, alles 0) sperren nicht und werden mit entfernt
    const u = await bereit();
    await speichereAngaben(u, LEERE_ANGABEN('B', 2026));
    await speichereHaushalt(u, allein, 2026);
    expect(await ladeAngaben(u.db, 2026)).toEqual([]);
  });

  it('Kind mit Monaten je Jahr speichern, ändern, löschen nur ohne Einträge', async () => {
    const u = await bereit();
    const id = await speichereKind(u, { name: 'Beispielkind', geburtsdatum: '2021-06-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12, 2025: 7 } });
    await speichereKind(u, { id, name: 'Beispielkind', geburtsdatum: '2021-06-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 11 } });
    const [k] = await ladeKinder(u.db);
    expect(k.kindergeldMonate).toEqual({ 2025: 7, 2026: 11 });
    const bid = await legeBuchungAn(u, kita(id), paar);
    await expect(loescheKind(u, id)).rejects.toThrow(/Einträge/);
    await inPapierkorb(u, bid);
    await expect(loescheKind(u, id)).rejects.toThrow(/Papierkorb/);
    await expect(speichereKind(u, { name: '', geburtsdatum: '2021-06-01', zuordnung: 'A', kindergeldMonate: {} })).rejects.toThrow(SpeicherFehler);
  });

  it('Kind und Arbeitskosten am Eintrag und an der Serie', async () => {
    const u = await bereit();
    const id = await speichereKind(u, { name: 'Beispielkind', geburtsdatum: '2021-06-01', zuordnung: 'gemeinsam', kindergeldMonate: { 2026: 12 } });
    const bid = await legeBuchungAn(u, kita(id), paar);
    const hw = { ...kita(), kategorie: 'handwerker', arbeitskostenCent: 20000 };
    const hid = await legeBuchungAn(u, hw, paar);
    let l = await ladeBuchungen(u.db, 2026, 'privat');
    expect(l.find((b) => b.id === bid)!.kindId).toBe(id);
    expect(l.find((b) => b.id === hid)!.arbeitskostenCent).toBe(20000);
    await aendereBuchung(u, hid, { ...hw, arbeitskostenCent: 10000 }, paar);
    l = await ladeBuchungen(u.db, 2026, 'privat');
    expect(l.find((b) => b.id === hid)!.arbeitskostenCent).toBe(10000);
    await expect(legeBuchungAn(u, { ...hw, arbeitskostenCent: 40000 }, paar)).rejects.toThrow(/Arbeitskosten/);
    await expect(legeBuchungAn(u, { ...hw, kindId: id }, paar)).rejects.toThrow(/Kind/);
    const { erzeugt } = await legeSerieAn(u, { vorlage: { ...kita(id) }, rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-01', ende: '2026-03-01' }, paar, '2026-12-01');
    expect(erzeugt).toBe(3);
    expect((await ladeSerien(u.db))[0].vorlage.kindId).toBe(id);
    expect((await ladeBuchungen(u.db, 2026, 'privat')).filter((b) => b.serieId).every((b) => b.kindId === id)).toBe(true);
  });

  it('Kapitalerträge, Lohnfälle, Angaben: speichern, laden, löschen', async () => {
    const u = await bereit();
    const k = await speichereKapitalertrag(u, {
      person: 'A', jahr: 2026, bank: 'Beispielbank', ertraegeCent: 300000, aktiengewinneCent: 50000, aktienverlusteCent: 0, sonstigeVerlusteCent: 0,
      kapestCent: 50000, soliCent: 2750, kistCent: 0, quellensteuerCent: 0, sparerGenutztCent: 100000,
    });
    expect((await ladeKapitalertraege(u.db, 2026))[0].ertraegeCent).toBe(300000);
    await expect(speichereKapitalertrag(u, { ...(await ladeKapitalertraege(u.db, 2026))[0], id: undefined, aktiengewinneCent: 400000 })).rejects.toThrow(/Aktiengewinne/);
    const l = await speichereLohnfall(u, { person: 'B', jahr: 2026, art: 'elterngeld', betragCent: 800000, beschreibung: 'Beispiel' });
    expect((await ladeLohnfaelle(u.db, 2026))[0].art).toBe('elterngeld');
    await speichereAngaben(u, { ...LEERE_ANGABEN('A', 2026), gdb: 50 });
    await speichereAngaben(u, { ...LEERE_ANGABEN('A', 2026), gdb: 60 });
    expect((await ladeAngaben(u.db, 2026))[0].gdb).toBe(60);
    await expect(speichereAngaben(u, { ...LEERE_ANGABEN('A', 2026), gdb: 10 })).rejects.toThrow(/Behinderung/);
    const d = await ladeSteuerdaten(u.db, 2026);
    expect([d.kapital.length, d.lohnfaelle.length, d.angaben.length]).toEqual([1, 1, 1]);
    expect(berechneSteuer(d, paar, 2026)).toHaveLength(1);
    await loescheKapitalertrag(u, k);
    await loescheLohnfall(u, l);
    expect(await ladeKapitalertraege(u.db, 2026)).toEqual([]);
    expect(await ladeLohnfaelle(u.db, 2026)).toEqual([]);
  });
});
