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
import { aendereBuchung, endgueltigLoeschen, inPapierkorb, ladeBuchung, ladeBuchungen, legeBuchungAn, speichereHaushalt, duplikatVorlage } from '../repository';
import { SpeicherFehler } from '../schnittstelle';
import { neueTestDb, testUmgebung } from './testDb';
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

  it('Buchung ändern setzt die Belege genau auf die Liste', async () => {
    const u = await bereit();
    const x = await legeBelegAn(u, [{ name: 'x.jpg', art: 'bild' }]);
    const y = await legeBelegAn(u, [{ name: 'y.pdf', art: 'pdf' }]);
    const b = await legeBuchungAn(u, e(), allein, [x]);
    const v = duplikatVorlage((await ladeBuchung(u.db, b))!);
    await aendereBuchung(u, b, v, allein, [y]);
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id)).toEqual([y]);
    expect((await ladeBelege(u.db, 'eingangskorb')).map((z) => z.id)).toEqual([x]);
    await aendereBuchung(u, b, v, allein); // ohne Liste: Belege bleiben
    expect((await ladeBelegeZuBuchung(u.db, b)).map((z) => z.id)).toEqual([y]);
    await aendereBuchung(u, b, v, allein, []);
    expect(await ladeBelegeZuBuchung(u.db, b)).toEqual([]);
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
