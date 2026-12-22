import { erzeugeAfa, ladeWirtschaftsgueter, loescheWirtschaftsgut, speichereWirtschaftsgut } from '../anlagen';
import { migriere } from '../migrationen';
import { ladeObjekte, speichereObjekt } from '../objekte';
import { aendereBuchung, aendereNurBelege, ausPapierkorbHolen, inPapierkorb, ladeBuchungen, ladePapierkorb, speichereHaushalt } from '../repository';
import { duplikatVorlage } from '../repository';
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
    const id = await speichereWirtschaftsgut(u, { ...handy, art: 'computer', nutzungsdauerJahre: 1 });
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

  it('AfA Arbeitsmittel und Gebäude-AfA sind getrennt: jeder Bereich legt nur seine Einträge an (Olis Wunsch 22.12.2026)', async () => {
    const u = await bereit();
    await speichereWirtschaftsgut(u, handy);
    await speichereObjekt(u, {
      name: 'Beispielhaus', art: 'haus', eigentum: [{ person: 'A', anteilProzent: 10000 }], vermieteterAnteilProzent: 10000,
      kaufdatum: '2026-10-01', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 3000000, gebaeudeanteilProzent: 7500,
      gebaeudeanteilQuelle: 'kaufvertrag', notiz: '', archiviert: false,
    }, paar, 2026);
    expect((await erzeugeAfa(u, 2026, 'anlagen')).geaendert).toBe(1);
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(0);
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).map((b) => b.rechner)).toEqual(['afa_anlage']);
    const g = await erzeugeAfa(u, 2026, 'gebaeude');
    expect(g.geaendert).toBe(1);
    // (300.000 + 30.000) × 75 % × 2 % × 3/12 = 1.237,50 €
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => [b.rechner, b.betragCent])).toEqual([['afa_gebaeude', 123750]]);
    // 2027 nur für Arbeitsmittel: die Gebäude-AfA 2027 entsteht dadurch nicht
    await erzeugeAfa(u, 2027, 'anlagen');
    expect(await ladeBuchungen(u.db, 2027, 'vuv')).toHaveLength(0);
    expect(await ladeBuchungen(u.db, 2027, 'arbeitnehmer')).toHaveLength(1);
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

  const haus = {
    name: 'Beispielhaus', art: 'haus' as const, eigentum: [{ person: 'A' as const, anteilProzent: 10000 }], vermieteterAnteilProzent: 10000,
    kaufdatum: '2025-01-15', fertigstellungsjahr: 1995, kaufpreisCent: 30000000, anschaffungsnebenkostenCent: 0, gebaeudeanteilProzent: 8000,
    gebaeudeanteilQuelle: 'kaufvertrag' as const, notiz: '', archiviert: false,
  };

  it('Änderung am Wirtschaftsgut wirkt auf alle schon erzeugten Jahre (Notebook 2025 → 2026)', async () => {
    const u = await bereit();
    const nb = { ...handy, bezeichnung: 'Beispiel-Notebook', art: 'computer', nutzungsdauerJahre: 1, kostenCent: 149900, anschaffungsdatum: '2025-11-30' };
    const id = await speichereWirtschaftsgut(u, nb);
    await erzeugeAfa(u, 2025);
    await erzeugeAfa(u, 2026);
    expect((await ladeBuchungen(u.db, 2025, 'arbeitnehmer')).map((b) => b.betragCent)).toEqual([149900]);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toEqual([]);
    await speichereWirtschaftsgut(u, { ...nb, id, anschaffungsdatum: '2026-01-10' });
    // ohne Jahr: nur die Jahre, in denen es schon AfA gab (2025)
    await erzeugeAfa(u);
    expect(await ladeBuchungen(u.db, 2025, 'arbeitnehmer')).toEqual([]);
    await erzeugeAfa(u, 2026);
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).map((b) => b.betragCent)).toEqual([149900]);
  });

  it('Papierkorb je Bereich: Gebäude ohne Kaufdaten räumt nur Gebäude-AfA, gelöschtes Wirtschaftsgut nur Arbeitsmittel-AfA', async () => {
    const u = await bereit();
    const gutId = await speichereWirtschaftsgut(u, handy);
    const o = await speichereObjekt(u, haus, paar, 2026);
    await erzeugeAfa(u, 2026, 'anlagen');
    await erzeugeAfa(u, 2026, 'gebaeude');
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(1);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(1);
    // Gebäude ohne Kaufpreis: Lauf „gebaeude“ verschiebt nur die Gebäude-AfA
    await speichereObjekt(u, { ...haus, kaufpreisCent: undefined }, paar, 2026, o);
    await erzeugeAfa(u, undefined, 'gebaeude');
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(0);
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).map((b) => b.rechner)).toEqual(['afa_anlage']);
    // Kaufdaten zurück, Gebäude-AfA neu; dann Wirtschaftsgut löschen: nur die Arbeitsmittel-AfA geht
    await speichereObjekt(u, haus, paar, 2026, o);
    await erzeugeAfa(u, 2026, 'gebaeude');
    await loescheWirtschaftsgut(u, gutId);
    await erzeugeAfa(u, undefined, 'anlagen');
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(0);
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.rechner)).toEqual(['afa_gebaeude']);
  });

  it('Gebäude: geänderte Kaufdaten wirken auf alle Jahre; fehlen Daten, wandern Einträge in den Papierkorb; archiviert bleibt unberührt', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, haus, paar, 2026);
    await erzeugeAfa(u, 2025);
    await erzeugeAfa(u, 2026);
    // 300.000 × 80 % = 240.000; 2 % = 4.800 €; 2025: 12 Monate
    expect((await ladeBuchungen(u.db, 2025, 'vuv')).map((b) => b.betragCent)).toEqual([480000]);
    await speichereObjekt(u, { ...haus, kaufpreisCent: 40000000 }, paar, 2026, o);
    await erzeugeAfa(u);
    expect((await ladeBuchungen(u.db, 2025, 'vuv')).map((b) => b.betragCent)).toEqual([640000]);
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.betragCent)).toEqual([640000]);
    await speichereObjekt(u, { ...haus, kaufpreisCent: undefined }, paar, 2026, o);
    const r = await erzeugeAfa(u);
    expect(r.ohneDaten).toEqual(['Beispielhaus']);
    expect(await ladeBuchungen(u.db, 2025, 'vuv')).toEqual([]);
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toEqual([]);
    // archiviert (verkauft): keine neuen Einträge, vorhandene bleiben
    await speichereObjekt(u, haus, paar, 2026, o);
    await erzeugeAfa(u, 2026);
    await speichereObjekt(u, { ...haus, archiviert: true }, paar, 2026, o);
    await erzeugeAfa(u, 2027);
    expect(await ladeBuchungen(u.db, 2027, 'vuv')).toEqual([]);
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.betragCent)).toEqual([480000]);
  });

  it('frühere Eigentumsanteile werden gespeichert, geladen und beim Entfernen der zweiten Person berücksichtigt', async () => {
    const u = await bereit();
    const halb = [{ person: 'A' as const, anteilProzent: 5000 }, { person: 'B' as const, anteilProzent: 5000 }];
    const o = await speichereObjekt(u, { ...haus, eigentum: [{ person: 'A', anteilProzent: 10000 }], eigentumFrueher: [{ bisJahr: 2025, eigentum: halb }] }, paar, 2026);
    const [geladen] = await ladeObjekte(u.db, true);
    expect(geladen.id).toBe(o);
    expect(geladen.eigentumFrueher).toEqual([{ bisJahr: 2025, eigentum: halb }]);
    await expect(speichereHaushalt(u, { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] }, 2026)).rejects.toThrow(/Eigentümer/);
  });

  it('Verkauf: archiviertes Objekt mit Verkaufsdatum – Verkaufsjahr anteilig, spätere AfA in den Papierkorb', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, haus, paar, 2026, undefined);
    await erzeugeAfa(u, 2026);
    await erzeugeAfa(u, 2027);
    await speichereObjekt(u, { ...haus, verkauftAm: '2026-03-31', archiviert: true }, paar, 2026, o);
    await erzeugeAfa(u);
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.betragCent)).toEqual([120000]); // 3/12 von 4.800 €
    expect(await ladeBuchungen(u.db, 2027, 'vuv')).toEqual([]);
    await expect(speichereObjekt(u, { ...haus, verkauftAm: '2010-01-01' }, paar, 2026, o)).rejects.toThrow(/vor dem Kaufdatum/);
  });

  it('automatisch erzeugte Einträge: Formular darf sie nicht ändern, Belege schon', async () => {
    const u = await bereit();
    await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    const [b] = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    await expect(aendereBuchung(u, b.id, { ...duplikatVorlage(b), betragCent: 1 }, paar)).rejects.toThrow(/Rechner „AfA erzeugen“/);
    await aendereNurBelege(u, b.id, { dazu: [], weg: [] });
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer'))[0].betragCent).toBe(17985);
  });

  it('höchstens ein aktiver automatischer Eintrag je Jahr; Wiederherstellen eines alten wird klar abgelehnt', async () => {
    const u = await bereit();
    await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    const [alt] = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    await inPapierkorb(u, alt.id);
    await erzeugeAfa(u, 2026);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toHaveLength(1);
    await expect(ausPapierkorbHolen(u, alt.id)).rejects.toThrow(/neueren automatisch erzeugten Eintrag/);
    // Die Datenbank selbst verhindert Dubletten
    await expect(
      u.db.runAsync(
        "INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, anteil_prozent, steuerfrei, beschreibung, beleg_verweis, rechner, wirtschaftsgut_id, erstellt_am, geaendert_am) SELECT 'x', einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, anteil_prozent, steuerfrei, beschreibung, beleg_verweis, rechner, wirtschaftsgut_id, erstellt_am, geaendert_am FROM buchung WHERE geloescht_am IS NULL",
        [],
      ),
    ).rejects.toThrow();
  });

  it('Wechsel der Einkunftsart am Wirtschaftsgut wird übernommen', async () => {
    const u = await bereit();
    const id = await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    await speichereWirtschaftsgut(u, { ...handy, id, einkunftsart: 'par18' });
    expect((await erzeugeAfa(u)).geaendert).toBe(1);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toEqual([]);
    expect((await ladeBuchungen(u.db, 2026, 'par18')).map((b) => b.betragCent)).toEqual([17985]);
  });

  it('Personenwechsel: alter AfA-Eintrag im Papierkorb lässt sich nicht zusätzlich wiederherstellen', async () => {
    const u = await bereit();
    const id = await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    const [alt] = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    await inPapierkorb(u, alt.id);
    await speichereWirtschaftsgut(u, { ...handy, id, person: 'B' });
    await erzeugeAfa(u, 2026);
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).map((b) => b.person)).toEqual(['B']);
    await expect(ausPapierkorbHolen(u, alt.id)).rejects.toThrow(/neueren automatisch erzeugten Eintrag/);
  });

  it('AfA eines gelöschten Wirtschaftsguts: Wiederherstellen mit klarer Meldung abgelehnt', async () => {
    const u = await bereit();
    const id = await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    await loescheWirtschaftsgut(u, id);
    const [p] = await ladePapierkorb(u.db);
    await expect(ausPapierkorbHolen(u, p.id)).rejects.toThrow(/Wirtschaftsgut zu dieser AfA wurde gelöscht/);
  });

  it('Belege an automatisch erzeugtem Eintrag anhängen und lösen; gelöschter Eintrag wird abgelehnt', async () => {
    const u = await bereit();
    await speichereWirtschaftsgut(u, handy);
    await erzeugeAfa(u, 2026);
    const [b] = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    const jetzt = '2026-12-19T10:00:00.000Z';
    await u.db.runAsync("INSERT INTO beleg (id, aufgenommen_am, notiz, erstellt_am, geaendert_am) VALUES ('beleg1', ?, 'Beispiel-Rechnung', ?, ?)", [jetzt, jetzt, jetzt]);
    await aendereNurBelege(u, b.id, { dazu: ['beleg1'], weg: [] });
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer'))[0].belegAnzahl).toBe(1);
    await aendereNurBelege(u, b.id, { dazu: [], weg: ['beleg1'] });
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer'))[0].belegAnzahl).toBe(0);
    await inPapierkorb(u, b.id);
    await expect(aendereNurBelege(u, b.id, { dazu: ['beleg1'], weg: [] })).rejects.toThrow(/nicht gefunden/);
  });
});
