import { migriere, MIGRATIONEN } from '../migrationen';
import { ladeBuchungen, ladeBuchungenJahre, ladeHaushalt, legeBuchungAn, inPapierkorb, speichereHaushalt, aendereBuchung, ladeBuchung, duplikatVorlage } from '../repository';
import { ladeObjekte, loescheObjekt, speichereObjekt } from '../objekte';
import { ladeKleinunternehmer, ladeLohnsteuerbescheinigungen, loescheLohnsteuerbescheinigung, setzeKleinunternehmer, speichereLohnsteuerbescheinigung } from '../lohnsteuer';
import { beendeSerie, erzeugeFaelligeBuchungen, ladeSerien, legeSerieAn, loescheSerie } from '../serien';
import { SpeicherFehler, type Db } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';
import type { BuchungEingabe, Haushalt, Objekt, Serie } from '../../domain/typen';
import { einkuenfteHaushalt } from '../../domain/berechnung/einkuenfte';

const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'HE',
  personen: [
    { id: 'A', name: 'Beispiel Anna', kirchensteuerpflichtig: true },
    { id: 'B', name: 'Beispiel Ben', kirchensteuerpflichtig: false },
  ],
};
const wohnung = (x: Partial<Omit<Objekt, 'id'>> = {}): Omit<Objekt, 'id'> => ({
  name: 'Beispielwohnung',
  art: 'wohnung',
  eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }],
  vermieteterAnteilProzent: 10000,
  notiz: '',
  archiviert: false,
  ...x,
});
const miete = (objektId: string, x: Partial<BuchungEingabe> = {}): BuchungEingabe => ({
  einkunftsart: 'vuv',
  person: 'gemeinsam',
  objektId,
  typ: 'einnahme',
  datum: '2026-01-03',
  steuerjahr: 2026,
  kategorie: 'miete',
  betragCent: 75000,
  anteilProzent: 10000,
  steuerfrei: false,
  beschreibung: 'Beispiel: Miete',
  belegVerweis: '',
  ...x,
});

async function bereit(db: Db = neueTestDb()) {
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, paar, 2026);
  return u;
}

describe('Migration 2 auf vorhandene Daten', () => {
  it('Buchungen aus Version 1 bleiben erhalten, neue Spalte ist leer', async () => {
    const db = neueTestDb();
    await migriere(db, MIGRATIONEN.slice(0, 1));
    const u = testUmgebung(db);
    await speichereHaushalt(u, paar, 2026);
    await db.runAsync(
      `INSERT INTO buchung (id, einkunftsart, person, typ, datum, steuerjahr, kategorie, betrag_cent, erstellt_am, geaendert_am)
       VALUES ('alt', 'arbeitnehmer', 'A', 'ausgabe', '2026-02-01', 2026, 'konto', 1600, 'x', 'x')`,
      [],
    );
    expect(await migriere(db)).toBe(MIGRATIONEN.length);
    const b = await ladeBuchung(db, 'alt');
    expect(b?.betragCent).toBe(1600);
    expect(b?.zuFreibetrag).toBeUndefined();
  });
});

describe('Objekte', () => {
  it('anlegen, laden, Miteigentum und Dritte', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung(), paar, 2026);
    await speichereObjekt(u, wohnung({ name: 'Elternhaus', eigentum: [{ person: 'A', anteilProzent: 3333 }] }), paar, 2026);
    const liste = await ladeObjekte(u.db);
    expect(liste.map((o) => o.name)).toEqual(['Beispielwohnung', 'Elternhaus']);
    expect(liste.find((o) => o.id === id)?.eigentum).toEqual([
      { person: 'A', anteilProzent: 5000 },
      { person: 'B', anteilProzent: 5000 },
    ]);
  });

  it('ungültige Anteile werden nicht gespeichert', async () => {
    const u = await bereit();
    await expect(speichereObjekt(u, wohnung({ eigentum: [{ person: 'A', anteilProzent: 7000 }, { person: 'B', anteilProzent: 5000 }] }), paar, 2026)).rejects.toThrow(SpeicherFehler);
    expect(await ladeObjekte(u.db)).toEqual([]);
  });

  it('Eigentümerwechsel passt die Zuordnung aller Buchungen an (auch im Papierkorb)', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung(), paar, 2026);
    const b1 = await legeBuchungAn(u, miete(id), paar);
    const b2 = await legeBuchungAn(u, miete(id, { datum: '2026-02-03' }), paar);
    await inPapierkorb(u, b2);
    await speichereObjekt(u, wohnung({ eigentum: [{ person: 'B', anteilProzent: 10000 }] }), paar, 2026, id);
    expect((await ladeBuchung(u.db, b1))?.person).toBe('B');
    expect((await ladeBuchung(u.db, b2))?.person).toBe('B');
  });

  it('löschen nur ohne Einträge, sonst archivieren', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung(), paar, 2026);
    const b = await legeBuchungAn(u, miete(id), paar);
    await inPapierkorb(u, b);
    await expect(loescheObjekt(u.db, id)).rejects.toThrow(/archivieren/);
    const leer = await speichereObjekt(u, wohnung({ name: 'Leer' }), paar, 2026);
    await loescheObjekt(u.db, leer);
    expect((await ladeObjekte(u.db, true)).map((o) => o.id)).toEqual([id]);
  });

  it('archivierte Objekte nur mit mitArchiv', async () => {
    const u = await bereit();
    await speichereObjekt(u, wohnung({ archiviert: true }), paar, 2026);
    expect(await ladeObjekte(u.db)).toHaveLength(0);
    expect(await ladeObjekte(u.db, true)).toHaveLength(1);
  });
});

describe('Buchungen Vermietung und §18', () => {
  it('Vermietung mit Objekt speichern, laden, duplizieren', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung(), paar, 2026);
    const b = await legeBuchungAn(u, miete(id), paar);
    const geladen = await ladeBuchung(u.db, b);
    expect(geladen?.objektId).toBe(id);
    expect(duplikatVorlage(geladen!).objektId).toBe(id);
  });
  it('Vermietung ohne gültiges Objekt wird abgelehnt', async () => {
    const u = await bereit();
    await expect(legeBuchungAn(u, miete('gibtsnicht'), paar)).rejects.toThrow(/Objekt/);
  });
  it('§18-Ausgabe zum Übungsleiter-Freibetrag speichern und ändern', async () => {
    const u = await bereit();
    const e: BuchungEingabe = {
      einkunftsart: 'par18', person: 'A', typ: 'ausgabe', datum: '2026-05-01', steuerjahr: 2026, kategorie: 'fahrt',
      betragCent: 12000, anteilProzent: 10000, steuerfrei: false, zuFreibetrag: 'uebungsleiter', beschreibung: '', belegVerweis: '',
    };
    const id = await legeBuchungAn(u, e, paar);
    expect((await ladeBuchung(u.db, id))?.zuFreibetrag).toBe('uebungsleiter');
    await aendereBuchung(u, id, { ...e, zuFreibetrag: undefined }, paar);
    expect((await ladeBuchung(u.db, id))?.zuFreibetrag).toBeUndefined();
  });
});

describe('Haushalt mit Phase-2-Daten', () => {
  it('Einzelveranlagung trotz gemeinsamer Vermietung möglich (Miteigentum, E-21)', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung(), paar, 2026);
    await legeBuchungAn(u, miete(id), paar);
    await speichereHaushalt(u, { ...paar, veranlagung: 'einzel' }, 2026);
    expect((await ladeHaushalt(u.db))?.veranlagung).toBe('einzel');
  });
  it('Person B mit Eigentumsanteil oder Lohnsteuerbescheinigung lässt sich nicht entfernen', async () => {
    const u = await bereit();
    const id = await speichereObjekt(u, wohnung({ eigentum: [{ person: 'B', anteilProzent: 10000 }] }), paar, 2026);
    await expect(speichereHaushalt(u, { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] }, 2026)).rejects.toThrow(/Eigentümer/);
    await speichereObjekt(u, wohnung({ eigentum: [{ person: 'A', anteilProzent: 10000 }] }), paar, 2026, id);
    const l = await speichereLohnsteuerbescheinigung(u, { person: 'B', jahr: 2026, arbeitgeber: 'Beispiel AG', zeilen: { '3': 100000 } }, paar);
    await expect(speichereHaushalt(u, { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] }, 2026)).rejects.toThrow(/Lohnsteuerbescheinigungen/);
    await loescheLohnsteuerbescheinigung(u.db, l);
    await setzeKleinunternehmer(u.db, 'B', 2026, true);
    await speichereHaushalt(u, { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] }, 2026);
    expect((await ladeHaushalt(u.db))?.personen).toHaveLength(1);
  });
});

describe('Lohnsteuerbescheinigung', () => {
  it('anlegen, ändern, Nullzeilen weglassen, löschen', async () => {
    const u = await bereit();
    const id = await speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: ' Beispiel GmbH ', zeilen: { '3': 4500000, '4': 600000, '5': 0 } }, paar);
    let liste = await ladeLohnsteuerbescheinigungen(u.db, 2026);
    expect(liste).toEqual([{ id, person: 'A', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { '3': 4500000, '4': 600000 } }]);
    await speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { '3': 4600000 } }, paar, id);
    liste = await ladeLohnsteuerbescheinigungen(u.db);
    expect(liste[0].zeilen).toEqual({ '3': 4600000 });
    await loescheLohnsteuerbescheinigung(u.db, id);
    expect(await ladeLohnsteuerbescheinigungen(u.db)).toEqual([]);
    expect(await u.db.getAllAsync('SELECT * FROM lstb_zeile', [])).toEqual([]);
  });
  it('ungültige Bescheinigung wird abgelehnt, Fehler beim Ändern einer gelöschten', async () => {
    const u = await bereit();
    await expect(speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: '', zeilen: { '3': 1 } }, paar)).rejects.toThrow(/Arbeitgeber/);
    await expect(speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: 'X', zeilen: { '3': 1 } }, paar, 'weg')).rejects.toThrow(SpeicherFehler);
  });
  it('Kleinunternehmer-Schalter je Person und Jahr', async () => {
    const u = await bereit();
    await setzeKleinunternehmer(u.db, 'A', 2026, true);
    await setzeKleinunternehmer(u.db, 'A', 2026, false);
    await setzeKleinunternehmer(u.db, 'B', 2026, true);
    expect(await ladeKleinunternehmer(u.db, 2026)).toEqual({ A: false, B: true });
    expect(await ladeKleinunternehmer(u.db, 2025)).toEqual({});
  });
});

describe('Serien', () => {
  const serie = (objektId: string, x: Partial<Omit<Serie, 'id'>> = {}): Omit<Serie, 'id'> => {
    const { datum: _d, steuerjahr: _s, ...vorlage } = miete(objektId);
    return { vorlage, rhythmus: 'monatlich', tagImMonat: 3, beginn: '2026-01-03', ...x };
  };

  it('erzeugt sofort alle Buchungen bis heute, beim nächsten Start nur neue', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const r = await legeSerieAn(u, serie(o), paar, '2026-04-02');
    expect(r.erzeugt).toBe(3);
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.datum).sort()).toEqual(['2026-01-03', '2026-02-03', '2026-03-03']);
    expect((await erzeugeFaelligeBuchungen(u, paar, '2026-04-02')).anzahl).toBe(0);
    expect(await erzeugeFaelligeBuchungen(u, paar, '2026-06-10')).toEqual({ anzahl: 3, fehler: [] });
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(6);
  });

  it('gelöschte Buchung einer Serie wird nicht neu erzeugt', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    await legeSerieAn(u, serie(o), paar, '2026-02-10');
    const [erste] = await ladeBuchungen(u.db, 2026, 'vuv');
    await inPapierkorb(u, erste.id);
    await erzeugeFaelligeBuchungen(u, paar, '2026-02-10');
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(1);
  });

  it('gleichzeitige Aufrufe erzeugen nichts doppelt', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    await legeSerieAn(u, serie(o), paar, '2026-01-03');
    const [a, b] = await Promise.all([erzeugeFaelligeBuchungen(u, paar, '2026-12-31'), erzeugeFaelligeBuchungen(u, paar, '2026-12-31')]);
    expect(a.anzahl + b.anzahl).toBe(11);
    expect(a.fehler.concat(b.fehler)).toEqual([]);
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(12);
  });

  it('beenden: danach keine neuen Buchungen, vorhandene bleiben', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { id } = await legeSerieAn(u, serie(o), paar, '2026-03-05');
    await beendeSerie(u, id, '2026-03-31');
    await erzeugeFaelligeBuchungen(u, paar, '2026-12-31');
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(3);
    await expect(beendeSerie(u, id, '2025-01-01')).rejects.toThrow(/Ende/);
  });

  it('löschen: Buchungen bleiben als normale Einträge', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { id } = await legeSerieAn(u, serie(o), paar, '2026-02-05');
    await loescheSerie(u, id);
    expect(await ladeSerien(u.db)).toEqual([]);
    const b = await ladeBuchungen(u.db, 2026, 'vuv');
    expect(b).toHaveLength(2);
    expect(b.every((x) => x.serieId === undefined)).toBe(true);
  });

  it('über den Jahreswechsel: Steuerjahr folgt dem Datum; nicht über das letzte unterstützte Jahr hinaus', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    await legeSerieAn(u, serie(o, { rhythmus: 'jaehrlich', tagImMonat: 15, beginn: '2026-12-15' }), paar, '2030-01-01');
    const alle = await ladeBuchungenJahre(u.db, [2026, 2027, 2028]);
    expect(alle.map((b) => `${b.datum}/${b.steuerjahr}`).sort()).toEqual(['2026-12-15/2026', '2027-12-15/2027']);
  });

  it('ungültige Serie legt nichts an (alles oder nichts)', async () => {
    const u = await bereit();
    await expect(legeSerieAn(u, serie('gibtsnicht'), paar, '2026-05-01')).rejects.toThrow(SpeicherFehler);
    expect(await ladeSerien(u.db)).toEqual([]);
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toEqual([]);
  });
});

describe('Prüfer-Befunde S1/S2', () => {
  it('S1: verschobener Serien-Eintrag blockiert die Serie nicht', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { datum: _d, steuerjahr: _s, ...vorlage } = miete(o);
    await legeSerieAn(u, { vorlage, rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-01' }, paar, '2026-03-15');
    const maerz = (await ladeBuchungen(u.db, 2026, 'vuv')).find((b) => b.datum === '2026-03-01')!;
    await aendereBuchung(u, maerz.id, { ...duplikatVorlage(maerz), datum: '2026-04-01' }, paar);
    const r = await erzeugeFaelligeBuchungen(u, paar, '2026-06-30');
    expect(r.fehler).toEqual([]);
    expect(r.anzahl).toBe(2); // 01.05. und 01.06.; 01.04. ist schon belegt
    const daten = (await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.datum).sort();
    expect(daten).toEqual(['2026-01-01', '2026-02-01', '2026-04-01', '2026-05-01', '2026-06-01']);
    expect((await erzeugeFaelligeBuchungen(u, paar, '2026-07-31')).anzahl).toBe(1);
  });

  it('S2: scheiternde Serie rollt einen gleichzeitig gespeicherten Eintrag nicht mit zurück', async () => {
    const u = await bereit();
    await legeSerieAn(
      u,
      {
        vorlage: { einkunftsart: 'arbeitnehmer', person: 'A', typ: 'ausgabe', kategorie: 'konto', betragCent: 300, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Beispiel Konto', belegVerweis: '' },
        rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-01',
      },
      paar,
      '2026-01-01',
    );
    // Der dritte Termin scheitert erst in der Datenbank, also mitten in der Transaktion der Serie.
    await u.db.execAsync(
      `CREATE TRIGGER kaputt BEFORE INSERT ON buchung WHEN NEW.serie_id IS NOT NULL AND NEW.datum = '2026-03-01'
       BEGIN SELECT RAISE(ABORT, 'Testfehler'); END;`,
    );
    const eingabe: BuchungEingabe = {
      einkunftsart: 'arbeitnehmer', person: 'A', typ: 'ausgabe', datum: '2026-05-05', steuerjahr: 2026, kategorie: 'fachliteratur',
      betragCent: 2500, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Beispiel Buch', belegVerweis: '',
    };
    // Mitten in der Serien-Transaktion (vor dem Februar-Termin) eine Pause erzwingen, damit der
    // gleichzeitige Speichervorgang ohne Sperre genau in diese Transaktion fiele.
    const roh = u.db.runAsync.bind(u.db);
    u.db.runAsync = async (sql, params) => {
      if (sql.includes('INSERT INTO buchung') && params.includes('2026-02-01')) await new Promise((r) => setTimeout(r, 30));
      return roh(sql, params);
    };
    const serie = erzeugeFaelligeBuchungen(u, paar, '2026-06-30');
    await new Promise((r) => setTimeout(r, 5));
    const [r, id] = await Promise.all([serie, legeBuchungAn(u, eingabe, paar)]);
    expect(r.fehler).toHaveLength(1);
    expect(await ladeBuchung(u.db, id)).not.toBeNull();
    // Die Serie ist komplett zurückgerollt: nur der Januar-Termin existiert.
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).filter((x) => x.serieId).map((x) => x.datum)).toEqual(['2026-01-01']);
  });

  it('gleichzeitige Transaktionen (Objekt speichern und Serie anlegen) laufen nacheinander', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { datum: _d, steuerjahr: _s, ...vorlage } = miete(o);
    await Promise.all([
      speichereObjekt(u, wohnung({ name: 'Zweite' }), paar, 2026),
      legeSerieAn(u, { vorlage, rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-01' }, paar, '2026-03-01'),
      speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: 'Beispiel', zeilen: { '3': 100 } }, paar),
    ]);
    expect(await ladeObjekte(u.db)).toHaveLength(2);
    expect(await ladeBuchungen(u.db, 2026, 'vuv')).toHaveLength(3);
  });

  it('Serie am 29. im Nicht-Schaltjahr: 28.02.', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { datum: _d, steuerjahr: _s, ...vorlage } = miete(o);
    await legeSerieAn(u, { vorlage, rhythmus: 'monatlich', tagImMonat: 29, beginn: '2026-01-29' }, paar, '2026-03-31');
    expect((await ladeBuchungen(u.db, 2026, 'vuv')).map((b) => b.datum).sort()).toEqual(['2026-01-29', '2026-02-28', '2026-03-29']);
  });
});

describe('Abnahme Phase 2 (SPEC 13): Miteigentum und Serie', () => {
  it('Wohnung 50/50 mit Mietserie, Zinsen, Lohn A und B → Einkünfte je Person', async () => {
    const u = await bereit();
    const o = await speichereObjekt(u, wohnung(), paar, 2026);
    const { datum: _d, steuerjahr: _s, ...vorlage } = miete(o);
    await legeSerieAn(u, { vorlage, rhythmus: 'monatlich', tagImMonat: 1, beginn: '2026-01-01' }, paar, '2026-12-31');
    await legeBuchungAn(u, miete(o, { typ: 'ausgabe', kategorie: 'schuldzinsen', betragCent: 512345, datum: '2026-12-30' }), paar);
    await speichereLohnsteuerbescheinigung(u, { person: 'A', jahr: 2026, arbeitgeber: 'Beispiel AG', zeilen: { '3': 5000000 } }, paar);
    await speichereLohnsteuerbescheinigung(u, { person: 'B', jahr: 2026, arbeitgeber: 'Beispiel GmbH', zeilen: { '3': 2000000 } }, paar);
    const d = {
      buchungen: await ladeBuchungenJahre(u.db, [2026]),
      lstb: await ladeLohnsteuerbescheinigungen(u.db, 2026),
      objekte: await ladeObjekte(u.db, true),
    };
    const r = einkuenfteHaushalt(d, paar, 2026);
    // Miete 12 × 750 = 9.000 €, Zinsen 5.123,45 € → 3.876,55 €, je Hälfte 1.938,28 / 1.938,27 €
    expect(r.jePerson[0].vuvCent).toBe(193828);
    expect(r.jePerson[1].vuvCent).toBe(193827);
    expect(r.jePerson[0].summeCent).toBe(5000000 - 123000 + 193828);
    expect(r.jePerson[1].summeCent).toBe(2000000 - 123000 + 193827);
    expect(r.summeCent).toBe(7000000 - 246000 + 387655);
  });
});
