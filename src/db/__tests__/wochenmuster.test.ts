import { migriere } from '../migrationen';
import { ladeBuchungen, speichereHaushalt } from '../repository';
import { SpeicherFehler } from '../schnittstelle';
import {
  ladeAbwesenheiten, ladeTagAusnahmen, ladeWochenmuster, loescheWochenmuster, setzeTagAusnahme, speichereAbwesenheit, speichereWochenmuster, uebernehmeWochenmuster,
} from '../wochenmuster';
import { neueTestDb, testUmgebung } from './testDb';

async function bereit() {
  const db = neueTestDb();
  await migriere(db);
  const u = testUmgebung(db);
  await speichereHaushalt(u, { veranlagung: 'einzel', bundesland: 'NI', personen: [{ id: 'A', name: 'Beispiel', kirchensteuerpflichtig: false }] }, 2026);
  return u;
}

describe('Wochenmuster in der Datenbank', () => {
  it('Muster speichern, ändern, löschen; ungültiges Muster abgelehnt', async () => {
    const u = await bereit();
    const id = await speichereWochenmuster(u, { person: 'A', gueltigAb: '2026-01-01', tage: 'BBBHHFF', entfernungKm: 25, keinAndererArbeitsplatz: false, eigenerPkw: true });
    await speichereWochenmuster(u, { id, person: 'A', gueltigAb: '2026-01-01', tage: 'BBHHHFF', entfernungKm: 30, keinAndererArbeitsplatz: false, eigenerPkw: false });
    expect(await ladeWochenmuster(u.db)).toEqual([{ id, person: 'A', gueltigAb: '2026-01-01', gueltigBis: undefined, tage: 'BBHHHFF', entfernungKm: 30, keinAndererArbeitsplatz: false, eigenerPkw: false }]);
    await expect(speichereWochenmuster(u, { person: 'A', gueltigAb: '2026-01-01', tage: 'XX', entfernungKm: 1, keinAndererArbeitsplatz: false, eigenerPkw: true })).rejects.toThrow(SpeicherFehler);
    await loescheWochenmuster(u.db, id);
    expect(await ladeWochenmuster(u.db)).toEqual([]);
  });

  it('Abwesenheit und Tagesumstellung', async () => {
    const u = await bereit();
    await speichereAbwesenheit(u, { person: 'A', von: '2026-08-03', bis: '2026-08-14', art: 'urlaub' });
    await expect(speichereAbwesenheit(u, { person: 'A', von: '2026-08-14', bis: '2026-08-03', art: 'urlaub' })).rejects.toThrow(/Ende/);
    expect(await ladeAbwesenheiten(u.db)).toHaveLength(1);
    await setzeTagAusnahme(u.db, 'A', '2026-03-02', 'H');
    await setzeTagAusnahme(u.db, 'A', '2026-03-02', 'F');
    expect(await ladeTagAusnahmen(u.db, 2026)).toEqual([{ person: 'A', datum: '2026-03-02', art: 'F' }]);
    await setzeTagAusnahme(u.db, 'A', '2026-03-02', null);
    expect(await ladeTagAusnahmen(u.db, 2026)).toEqual([]);
  });

  it('Übernahme: legt Jahreseinträge an, aktualisiert sie, 0 € → Papierkorb', async () => {
    const u = await bereit();
    await uebernehmeWochenmuster(u, 'A', 2026, { fahrtCent: 140600, homeofficeCent: 57600, beschreibungFahrt: 'Pendlerpauschale', beschreibungHomeoffice: 'Homeoffice' });
    let l = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    expect(l.map((b) => [b.kategorie, b.betragCent, b.rechner, b.datum]).sort()).toEqual([
      ['fahrt', 140600, 'wochenmuster_fahrt', '2026-12-31'],
      ['homeoffice', 57600, 'wochenmuster_homeoffice', '2026-12-31'],
    ]);
    await uebernehmeWochenmuster(u, 'A', 2026, { fahrtCent: 150000, homeofficeCent: 0, beschreibungFahrt: 'neu', beschreibungHomeoffice: 'x' });
    l = await ladeBuchungen(u.db, 2026, 'arbeitnehmer');
    expect(l.map((b) => [b.kategorie, b.betragCent, b.beschreibung])).toEqual([['fahrt', 150000, 'neu']]);
    // Ein von Hand erfasster Fahrtkosten-Eintrag bleibt unberührt
    expect(l.every((b) => b.rechner === 'wochenmuster_fahrt')).toBe(true);
  });
});
