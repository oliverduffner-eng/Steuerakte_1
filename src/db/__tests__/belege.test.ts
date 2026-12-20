import { migriere } from '../migrationen';
import {
  belegEndgueltigLoeschen,
  belegInPapierkorb,
  belegZurueckholen,
  fuegeBelegDateiHinzu,
  ladeBeleg,
  ladeBelege,
  ladeBelegeFuerJahre,
  ladeBelegeZuBuchung,
  legeBelegAn,
  loeseBelegZuordnung,
  ordneBelegZu,
  zaehleEingangskorb,
} from '../belege';
import { aendereBuchung, ausPapierkorbHolen, endgueltigLoeschen, inPapierkorb, ladeBuchung, ladeBuchungen, legeBuchungAn, speichereHaushalt, duplikatVorlage } from '../repository';
import { SpeicherFehler } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';
import { legeSerieAn } from '../serien';
import type { BuchungEingabe, Haushalt } from '../../domain/typen';

const allein: Haushalt = { veranlagung: 'einzel', bundesland: 'BY', personen: [{ id: 'A', name: 'Beispiel', kirchensteuerpflichtig: false }] };
const e = (x: Partial<BuchungEingabe> = {}): BuchungEingabe => ({
  einkunftsart: 'arbeitnehmer', person: 'A', typ: 'ausgabe', datum: '2026-03-01', steuerjahr: 2026, kategorie: 'arbeitsmittel',
  betragCent: 8999, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Beispiel Maus', belegVerweis: '', ...x,
});

async function bereit() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, allein, 2026);
  return u;
}

describe('Belege', () => {
  it('erst der Beleg: liegt im Eingangskorb, bis er zugeordnet ist', async () => {
    const u = await bereit();
    const id = await legeBelegAn(u, [{ name: 'a.jpg', art: 'bild' }], 'Bon Baumarkt');
    expect((await ladeBelege(u.db, 'eingangskorb')).map((b) => b.id)).toEqual([id]);
    expect(await zaehleEingangskorb(u.db)).toBe(1);
    const b = await legeBuchungAn(u, e(), allein);
    await ordneBelegZu(u, id, b);
    expect(await zaehleEingangskorb(u.db)).toBe(0);
    expect((await ladeBuchung(u.db, b))?.belegAnzahl).toBe(1);
  });

  it('Abnahme: ein Foto gehört zu zwei Buchungen', async () => {
    const u = await bereit();
    const beleg = await legeBelegAn(u, [{ name: 'bon.jpg', art: 'bild' }]);
    const b1 = await legeBuchungAn(u, e(), allein, [beleg]);
    const b2 = await legeBuchungAn(u, e({ kategorie: 'fachliteratur', betragCent: 1999 }), allein);
    await ordneBelegZu(u, beleg, b2);
    await ordneBelegZu(u, beleg, b2); // doppelt: keine Wirkung
    const geladen = await ladeBeleg(u.db, beleg);
    expect(geladen?.buchungIds.sort()).toEqual([b1, b2].sort());
    expect((await ladeBelegeZuBuchung(u.db, b1)).map((x) => x.id)).toEqual([beleg]);
    expect((await ladeBelegeZuBuchung(u.db, b2)).map((x) => x.id)).toEqual([beleg]);
    expect((await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).every((x) => x.belegAnzahl === 1)).toBe(true);
    expect((await ladeBelegeFuerJahre(u.db, [2026])).map((x) => x.id)).toEqual([beleg]);
  });

  it('Buchung ändern überträgt nur die Änderung der Belege', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 'x.jpg', art: 'bild' }]);
    const y = await legeBelegAn(u, [{ name: 'y.pdf', art: 'pdf' }]);
    const b = await legeBuchungAn(u, e(), allein, [x]);
    const v = duplikatVorlage((await ladeBuchung(u.db, b))!);
    await aendereBuchung(u, b, v, allein, { dazu: [y], weg: [x] });
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id)).toEqual([y]);
    expect((await ladeBelege(u.db, 'eingangskorb')).map((z) => z.id)).toEqual([x]);
    await aendereBuchung(u, b, v, allein); // ohne Änderung: Belege bleiben
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id)).toEqual([y]);
    await aendereBuchung(u, b, v, allein, { dazu: [], weg: [y] });
    expect(await ladeBelegeZuBuchung(u.db, b)).toEqual([]);
  });

  it('Bearbeiten erhält die Verknüpfung zu einem Beleg im Papierkorb und zu anderswo zugeordneten Belegen', async () => {
    const u = await bereit();
    const imKorb = await legeBelegAn(u, [{ name: 'k.jpg', art: 'bild' }]);
    const neu = await legeBelegAn(u, [{ name: 'n.jpg', art: 'bild' }]);
    const b = await legeBuchungAn(u, e(), allein, [imKorb]);
    await belegInPapierkorb(u, imKorb);
    // Das Formular kennt den gelöschten Beleg nicht; anderswo wurde inzwischen „neu“ zugeordnet.
    await ordneBelegZu(u, neu, b);
    await aendereBuchung(u, b, duplikatVorlage((await ladeBuchung(u.db, b))!), allein, { dazu: [], weg: [] });
    await belegZurueckholen(u, imKorb);
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id).sort()).toEqual([imKorb, neu].sort());
  });

  it('Belege im Papierkorb lassen sich nicht verknüpfen', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 'g.jpg', art: 'bild' }]);
    await belegInPapierkorb(u, x);
    await expect(legeBuchungAn(u, e(), allein, [x])).rejects.toThrow(/Papierkorb/);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toEqual([]);
  });

  it('Rückgängig nach „mit Belegen löschen“ holt die Belege mit zurück, früher gelöschte nicht', async () => {
    const u = await bereit();
    const mit = await legeBelegAn(u, [{ name: 'm.jpg', art: 'bild' }]);
    const frueher = await legeBelegAn(u, [{ name: 'f.jpg', art: 'bild' }]);
    const b = await legeBuchungAn(u, e(), allein, [mit, frueher]);
    await belegInPapierkorb(u, frueher);
    await inPapierkorb(u, b, true);
    expect((await ladeBelege(u.db, 'papierkorb')).map((z) => z.id).sort()).toEqual([mit, frueher].sort());
    await ausPapierkorbHolen(u, b);
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id)).toEqual([mit]);
    expect((await ladeBuchung(u.db, b))?.belegAnzahl).toBe(1);
    expect((await ladeBelege(u.db, 'papierkorb')).map((z) => z.id)).toEqual([frueher]);
  });

  it('endgültiges Löschen eines §18-Eintrags vermerkt die Frist am Beleg (auch im Papierkorb)', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 'h.jpg', art: 'bild' }]);
    const y = await legeBelegAn(u, [{ name: 'i.jpg', art: 'bild' }]);
    const b = await legeBuchungAn(u, e({ einkunftsart: 'par18', kategorie: 'arbeitsmittel', datum: '2026-05-02' }), allein, [x, y]);
    await inPapierkorb(u, b, true);
    await belegZurueckholen(u, x);
    await endgueltigLoeschen(u.db, b);
    expect((await ladeBeleg(u.db, x))?.aufbewahrenBis).toBe('2034-12-31');
    expect((await ladeBeleg(u.db, y))?.aufbewahrenBis).toBe('2034-12-31');
    // Arbeitnehmer-Einträge haben keine Pflicht: nichts wird vermerkt
    const z = await legeBelegAn(u, [{ name: 'j.jpg', art: 'bild' }]);
    const c = await legeBuchungAn(u, e(), allein, [z]);
    await inPapierkorb(u, c);
    await endgueltigLoeschen(u.db, c);
    expect((await ladeBeleg(u.db, z))?.aufbewahrenBis).toBeUndefined();
  });

  it('Serie mit Beleg: Beleg hängt am ersten Eintrag; ohne Eintrag bleibt er im Eingangskorb', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 's.jpg', art: 'bild' }]);
    const { id: _a, ...vorlage } = { id: '', ...e({ kategorie: 'telefon', betragCent: 2000 }) };
    const { datum: _d, steuerjahr: _s, ...v } = vorlage;
    const r = await legeSerieAn(u, { vorlage: v, rhythmus: 'monatlich', tagImMonat: 5, beginn: '2026-01-05' }, allein, '2026-03-10', [x]);
    expect(r.erzeugt).toBe(3);
    const ersterEintrag = (await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).find((b) => b.datum === '2026-01-05');
    expect((await ladeBeleg(u.db, x))?.buchungIds).toEqual([ersterEintrag!.id]);
    const y = await legeBelegAn(u, [{ name: 's2.jpg', art: 'bild' }]);
    const r2 = await legeSerieAn(u, { vorlage: v, rhythmus: 'monatlich', tagImMonat: 5, beginn: '2026-06-05' }, allein, '2026-03-10', [y]);
    expect(r2.erzeugt).toBe(0);
    expect((await ladeBelege(u.db, 'eingangskorb')).map((z) => z.id)).toEqual([y]);
  });

  it('unbekannter Beleg beim Anlegen: nichts wird gespeichert', async () => {
    const u = await bereit();
    await expect(legeBuchungAn(u, e(), allein, ['gibtsnicht'])).rejects.toThrow(SpeicherFehler);
    expect(await ladeBuchungen(u.db, 2026, 'arbeitnehmer')).toEqual([]);
  });

  it('Buchung löschen mit Belegen: nur Belege ohne andere Einträge wandern in den Papierkorb', async () => {
    const u = await bereit();
    const allein1 = await legeBelegAn(u, [{ name: 'p.jpg', art: 'bild' }]);
    const geteilt = await legeBelegAn(u, [{ name: 'q.jpg', art: 'bild' }]);
    const b1 = await legeBuchungAn(u, e(), allein, [allein1, geteilt]);
    const b2 = await legeBuchungAn(u, e(), allein, [geteilt]);
    await inPapierkorb(u, b1, true);
    expect((await ladeBelege(u.db, 'papierkorb')).map((z) => z.id)).toEqual([allein1]);
    expect((await ladeBelegeZuBuchung(u.db, b2)).map((z) => z.id)).toEqual([geteilt]);
  });

  it('Buchung löschen ohne Belege: Belege bleiben; endgültig löschen → Beleg geht in den Eingangskorb', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 'r.jpg', art: 'bild' }]);
    const b = await legeBuchungAn(u, e(), allein, [x]);
    await inPapierkorb(u, b);
    expect((await ladeBelege(u.db, 'eingangskorb')).map((z) => z.id)).toEqual([x]);
    await endgueltigLoeschen(u.db, b);
    expect((await ladeBeleg(u.db, x))?.buchungIds).toEqual([]);
  });

  it('Papierkorb und endgültig löschen liefert die Dateinamen', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 's1.jpg', art: 'bild' }]);
    await fuegeBelegDateiHinzu(u, x, { name: 's2.jpg', art: 'bild' });
    await expect(belegEndgueltigLoeschen(u.db, x)).rejects.toThrow(SpeicherFehler); // nicht im Papierkorb
    await belegInPapierkorb(u, x);
    expect(await ladeBelege(u.db, 'alle')).toEqual([]);
    await belegZurueckholen(u, x);
    await belegInPapierkorb(u, x);
    expect((await belegEndgueltigLoeschen(u.db, x)).sort()).toEqual(['s1.jpg', 's2.jpg']);
    expect(await ladeBeleg(u.db, x)).toBeNull();
    expect(await u.db.getAllAsync('SELECT * FROM beleg_datei', [])).toEqual([]);
  });

  it('Zuordnung lösen und Fehlerfälle', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 't.jpg', art: 'bild' }]);
    const b = await legeBuchungAn(u, e(), allein);
    await expect(ordneBelegZu(u, 'gibtsnicht', b)).rejects.toThrow(/Beleg/);
    await expect(ordneBelegZu(u, x, 'gibtsnicht')).rejects.toThrow(/Eintrag/);
    await ordneBelegZu(u, x, b);
    await loeseBelegZuordnung(u, x, b);
    await expect(loeseBelegZuordnung(u, x, b)).rejects.toThrow(SpeicherFehler);
    await expect(legeBelegAn(u, [])).rejects.toThrow(SpeicherFehler);
  });

  it('Dateiname ist eindeutig (UNIQUE)', async () => {
    const u = await bereit();
    await legeBelegAn(u, [{ name: 'gleich.jpg', art: 'bild' }]);
    await expect(legeBelegAn(u, [{ name: 'gleich.jpg', art: 'bild' }])).rejects.toThrow(SpeicherFehler);
    expect(await ladeBelege(u.db, 'alle')).toHaveLength(1);
  });
});
