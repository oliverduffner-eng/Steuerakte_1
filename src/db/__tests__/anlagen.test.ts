import { erzeugeAfa, ladeWirtschaftsgueter, loescheWirtschaftsgut, speichereWirtschaftsgut } from '../anlagen';
import { migriere } from '../migrationen';
import { speichereObjekt } from '../objekte';
import { ladeBuchungen, ladePapierkorb, speichereHaushalt } from '../repository';
import { SpeicherFehler } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';
import type { Haushalt } from '../../domain/typen';

const paar: Haushalt = {
  veranlagung: 'zusammen', bundesland: 'BY',
  personen: [{ id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false }, { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: false }],
};

async function bereit() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  return u;
}

const handy = {
  einkunftsart: 'arbeitnehmer' as const, person: 'A' as const, bezeichnung: 'Beispiel-Smartphone', art: 'smartphone', anschaffungsdatum: '2026-04-15',
  kostenCent: 119900, anteilProzent: 8000, nutzungsdauerJahre: 5, begruendung: '',
};

describe('Anlagenverzeichnis und AfA-Einträge', () => {
  it('Wirtschaftsgut speichern, AfA erzeugen, erneut erzeugen ändert nichts, Änderung wird übernommen', async () => {
    const u = await bereit();
    const id = await speichereWirtschaftsgut(u, handy);
    expect(await ladeWirtschaftsgueter(u.db)).toHaveLength(1);
    expect((await erzeugeAfa(u, 2026)).geaendert).toBe(1);
    let l = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    expect(l.map((b) => [b.kategorie, b.betragCent, b.anteilProzent, b.rechner, b.wirtschaftsgutId])).toEqual([['afa', 17985, 8000, 'afa_anlage', id]]);
    expect((await erzeugeAfa(u, 2026)).geaendert).toBe(0);
    await speichereWirtschaftsgut(u, { ...handy, id, anteilProzent: 10000 });
    expect((await erzeugeAfa(u, 2026)).geaendert).toBe(1);
    l = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    expect(l).toHaveLength(1);
    expect(l[0].anteilProzent).toBe(10000);
  });

  it('abgeschrieben → Eintrag in den Papierkorb; Löschen des Wirtschaftsguts → AfA in den Papierkorb', async () => {
    const u = await bereit();
    const id = await speichereWirtschaftsgut(u, { ...handy, nutzungsdauerJahre: 1 });
    await erzeugeAfa(u, 2026);
    await erzeugeAfa(u, 2027);
    expect(await ladeBuchungen(u.db, 2027, 'arbeitnehmer')).toEqual([]);
    await loescheWirtschaftsgut(u, id);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toEqual([]);
    expect((await ladePapierkorb(u.db)).map((b) => b.betragCent)).toEqual([119900]);
  });

  it('ungültige Angaben werden abgelehnt', async () => {
    const u = await bereit();
    await expect(speichereWirtschaftsgut(u, { ...handy, kostenCent: 0 })).rejects.toThrow(SpeicherFehler);
    await expect(speichereWirtschaftsgut(u, { ...handy, ausgeschiedenAm: '2025-01-01' })).rejects.toThrow(/Abgang/);
  });

  it('Gebäude-AfA je Objekt mit vermietetem Anteil und Miteigentum; fehlende Daten werden gemeldet', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, {
      name: 'Beispielhaus', art: 'haus', eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }], vermieteterAnteilProzent: 6000,
      kaufdatum: '2026-10-01', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 3000000, gebaeudeanteilProzent: 7500,
      gebaeudeanteilQuelle: 'kaufvertrag', notiz: '', archiviert: false,
    }, paar, 2026);
    await speichereObjekt(u, { name: 'Ohne Kaufdaten', art: 'wohnung', eigentum: [{ person: 'A', anteilProzent: 10000 }], vermieteterAnteilProzent: 10000, notiz: '', archiviert: false }, paar, 2026);
    const r = await erzeugeAfa(u, 2026);
    expect(r.ohneDaten).toEqual(['Ohne Kaufdaten']);
    const l = await ladeBuchungen(u.db, 2026, 'vuv');
    expect(l.map((b) => [b.objektId, b.person, b.betragCent, b.anteilProzent, b.rechner])).toEqual([[o, 'gemeinsam', 123750, 6000, 'afa_gebaeude']]);
  });
});
