/** Lohnsteuerbescheinigungen je Person, Jahr und Arbeitgeber. */
import { lstbHatFehler, pruefeLstb } from '../domain/lohnsteuer';
import type { Haushalt, Lohnsteuerbescheinigung, PersonId } from '../domain/typen';
import { lese, schreibe } from './hilfen';
import { exklusiv } from './hilfen';
import { SpeicherFehler, type Db } from './schnittstelle';
import type { Umgebung } from './repository';

export async function ladeLohnsteuerbescheinigungen(db: Db, jahr?: number): Promise<Lohnsteuerbescheinigung[]> {
  return lese(async () => {
    const kopf = await db.getAllAsync<{ id: string; person: PersonId; jahr: number; arbeitgeber: string }>(
      `SELECT id, person, jahr, arbeitgeber FROM lohnsteuerbescheinigung ${jahr === undefined ? '' : 'WHERE jahr = ?'}
       ORDER BY jahr DESC, person, erstellt_am`,
      jahr === undefined ? [] : [jahr],
    );
    const zeilen = await db.getAllAsync<{ lstb_id: string; zeile: string; betrag_cent: number }>(
      `SELECT z.lstb_id, z.zeile, z.betrag_cent FROM lstb_zeile z JOIN lohnsteuerbescheinigung l ON l.id = z.lstb_id
       ${jahr === undefined ? '' : 'WHERE l.jahr = ?'}`,
      jahr === undefined ? [] : [jahr],
    );
    return kopf.map((k) => {
      const z: Record<string, number> = {};
      for (const r of zeilen) if (r.lstb_id === k.id) z[r.zeile] = r.betrag_cent;
      return { ...k, zeilen: z };
    });
  }, 'Die Lohnsteuerbescheinigungen konnten nicht geladen werden.');
}

/** Anlegen (ohne id) oder ändern. Zeilen mit 0 € werden nicht gespeichert. */
export async function speichereLohnsteuerbescheinigung(
  u: Umgebung,
  l: Omit<Lohnsteuerbescheinigung, 'id'>,
  h: Haushalt,
  id?: string,
): Promise<string> {
  return exklusiv(u.db, async () => {
    const f = pruefeLstb(l, h);
    if (lstbHatFehler(f)) {
      const texte = [f.person, f.jahr, f.arbeitgeber, f.allgemein, ...Object.values(f.zeilen ?? {})].filter(Boolean);
      throw new SpeicherFehler(`Bitte die Angaben prüfen: ${texte.join(' ')}`);
    }
    const { db } = u;
    const jetzt = u.jetzt();
    const lstbId = id ?? u.neueId();
    try {
      await db.withTransactionAsync(async () => {
        if (id) {
          await schreibe(
            db,
            'UPDATE lohnsteuerbescheinigung SET person = ?, jahr = ?, arbeitgeber = ?, geaendert_am = ? WHERE id = ?',
            [l.person, l.jahr, l.arbeitgeber.trim(), jetzt, id],
            1,
            'Die Bescheinigung konnte nicht gespeichert werden. Wurde sie inzwischen gelöscht?',
          );
          await db.runAsync('DELETE FROM lstb_zeile WHERE lstb_id = ?', [id]);
        } else {
          await schreibe(
            db,
            'INSERT INTO lohnsteuerbescheinigung (id, person, jahr, arbeitgeber, erstellt_am, geaendert_am) VALUES (?, ?, ?, ?, ?, ?)',
            [lstbId, l.person, l.jahr, l.arbeitgeber.trim(), jetzt, jetzt],
            1,
            'Die Bescheinigung konnte nicht angelegt werden.',
          );
        }
        for (const [zeile, cent] of Object.entries(l.zeilen)) {
          if (cent === 0) continue;
          await schreibe(
            db,
            'INSERT INTO lstb_zeile (lstb_id, zeile, betrag_cent) VALUES (?, ?, ?)',
            [lstbId, zeile, cent],
            1,
            `Zeile ${zeile} konnte nicht gespeichert werden.`,
          );
        }
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Die Bescheinigung konnte nicht gespeichert werden.', e);
    }
    return lstbId;
  });
}

export async function loescheLohnsteuerbescheinigung(db: Db, id: string): Promise<void> {
  return exklusiv(db, async () => {
    await schreibe(db, 'DELETE FROM lohnsteuerbescheinigung WHERE id = ?', [id], 1, 'Die Bescheinigung konnte nicht gelöscht werden.');
  });
}

/* ---------- Kleinunternehmer-Schalter (je Person und Jahr) ---------- */

export async function ladeKleinunternehmer(db: Db, jahr: number): Promise<Partial<Record<PersonId, boolean>>> {
  const zeilen = await lese(
    () => db.getAllAsync<{ person: PersonId; aktiv: number }>('SELECT person, aktiv FROM kleinunternehmer WHERE jahr = ?', [jahr]),
    'Die Kleinunternehmer-Einstellung konnte nicht geladen werden.',
  );
  const m: Partial<Record<PersonId, boolean>> = {};
  for (const z of zeilen) m[z.person] = z.aktiv === 1;
  return m;
}

export async function setzeKleinunternehmer(db: Db, person: PersonId, jahr: number, aktiv: boolean): Promise<void> {
  return exklusiv(db, async () => {
    await schreibe(
      db,
      'INSERT INTO kleinunternehmer (person, jahr, aktiv) VALUES (?, ?, ?) ON CONFLICT(person, jahr) DO UPDATE SET aktiv = excluded.aktiv',
      [person, jahr, aktiv ? 1 : 0],
      1,
      'Die Kleinunternehmer-Einstellung konnte nicht gespeichert werden.',
    );
  });
}
