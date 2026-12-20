/**
 * Belege (SPEC 7). Ein Beleg hat eine oder mehrere Dateien (Foto, PDF) im App-Speicher
 * und kann zu mehreren Buchungen gehören. Ohne Verknüpfung liegt er im Eingangskorb.
 * Die Dateien selbst schreibt und löscht die Oberfläche (src/ui/belegDateien.ts);
 * hier stehen nur die Datenbank-Einträge. Belege werden nie automatisch gelöscht.
 */
import type { Beleg, BelegArt } from '../domain/belege';
import { exklusiv, lese, schreibe } from './hilfen';
import type { Umgebung } from './repository';
import { SpeicherFehler, type Db } from './schnittstelle';

interface BelegZeile {
  id: string;
  aufgenommen_am: string;
  notiz: string;
  geloescht_am: string | null;
  aufbewahren_bis: string | null;
}

async function zuBelegen(db: Db, zeilen: BelegZeile[]): Promise<Beleg[]> {
  if (zeilen.length === 0) return [];
  const ids = zeilen.map((z) => z.id);
  const platz = ids.map(() => '?').join(', ');
  const dateien = await db.getAllAsync<{ id: string; beleg_id: string; name: string; art: BelegArt; reihenfolge: number }>(
    `SELECT id, beleg_id, name, art, reihenfolge FROM beleg_datei WHERE beleg_id IN (${platz}) ORDER BY reihenfolge, name`,
    ids,
  );
  const links = await db.getAllAsync<{ beleg_id: string; buchung_id: string }>(
    `SELECT beleg_id, buchung_id FROM buchung_beleg WHERE beleg_id IN (${platz})`,
    ids,
  );
  return zeilen.map((z) => ({
    id: z.id,
    aufgenommenAm: z.aufgenommen_am,
    notiz: z.notiz,
    geloeschtAm: z.geloescht_am ?? undefined,
    aufbewahrenBis: z.aufbewahren_bis ?? undefined,
    dateien: dateien.filter((d) => d.beleg_id === z.id).map((d) => ({ id: d.id, name: d.name, art: d.art, reihenfolge: d.reihenfolge })),
    buchungIds: links.filter((l) => l.beleg_id === z.id).map((l) => l.buchung_id),
  }));
}

export type BelegAuswahl = 'eingangskorb' | 'alle' | 'papierkorb';

/**
 * Eingangskorb: nicht gelöschte Belege ohne Verknüpfung zu einem nicht gelöschten Eintrag.
 * Alle: alle nicht gelöschten Belege. Papierkorb: gelöschte Belege.
 */
export async function ladeBelege(db: Db, auswahl: BelegAuswahl): Promise<Beleg[]> {
  const wo =
    auswahl === 'papierkorb'
      ? 'geloescht_am IS NOT NULL'
      : auswahl === 'alle'
        ? 'geloescht_am IS NULL'
        : `geloescht_am IS NULL AND NOT EXISTS (SELECT 1 FROM buchung_beleg bb JOIN buchung b ON b.id = bb.buchung_id
             WHERE bb.beleg_id = beleg.id AND b.geloescht_am IS NULL)`;
  return lese(async () => {
    const zeilen = await db.getAllAsync<BelegZeile>(`SELECT id, aufgenommen_am, notiz, geloescht_am, aufbewahren_bis FROM beleg WHERE ${wo} ORDER BY aufgenommen_am DESC`, []);
    return zuBelegen(db, zeilen);
  }, 'Die Belege konnten nicht geladen werden.');
}

export async function ladeBeleg(db: Db, id: string): Promise<Beleg | null> {
  return lese(async () => {
    const z = await db.getFirstAsync<BelegZeile>('SELECT id, aufgenommen_am, notiz, geloescht_am, aufbewahren_bis FROM beleg WHERE id = ?', [id]);
    return z ? (await zuBelegen(db, [z]))[0] : null;
  }, 'Der Beleg konnte nicht geladen werden.');
}

/** Nicht gelöschte Belege einer Buchung. */
export async function ladeBelegeZuBuchung(db: Db, buchungId: string): Promise<Beleg[]> {
  return lese(async () => {
    const zeilen = await db.getAllAsync<BelegZeile>(
      `SELECT beleg.id, aufgenommen_am, notiz, geloescht_am, aufbewahren_bis FROM beleg JOIN buchung_beleg bb ON bb.beleg_id = beleg.id
       WHERE bb.buchung_id = ? AND beleg.geloescht_am IS NULL ORDER BY aufgenommen_am`,
      [buchungId],
    );
    return zuBelegen(db, zeilen);
  }, 'Die Belege konnten nicht geladen werden.');
}

/** Alle Beleg-Verknüpfungen nicht gelöschter Belege mit Buchungen der Steuerjahre (für Export). */
export async function ladeBelegeFuerJahre(db: Db, jahre: readonly number[]): Promise<Beleg[]> {
  if (jahre.length === 0) return [];
  return lese(async () => {
    const zeilen = await db.getAllAsync<BelegZeile>(
      `SELECT DISTINCT beleg.id, aufgenommen_am, notiz, beleg.geloescht_am, beleg.aufbewahren_bis FROM beleg
       JOIN buchung_beleg bb ON bb.beleg_id = beleg.id JOIN buchung b ON b.id = bb.buchung_id
       WHERE beleg.geloescht_am IS NULL AND b.geloescht_am IS NULL AND b.steuerjahr IN (${jahre.map(() => '?').join(', ')})
       ORDER BY aufgenommen_am`,
      [...jahre],
    );
    return zuBelegen(db, zeilen);
  }, 'Die Belege konnten nicht geladen werden.');
}

/** Legt einen Beleg mit seinen (bereits gespeicherten) Dateien an. */
export async function legeBelegAn(u: Umgebung, dateien: readonly { name: string; art: BelegArt }[], notiz = ''): Promise<string> {
  if (dateien.length === 0) throw new SpeicherFehler('Ein Beleg braucht mindestens eine Datei.');
  return exklusiv(u.db, async () => {
    const id = u.neueId();
    const jetzt = u.jetzt();
    try {
      await u.db.withTransactionAsync(async () => {
        await schreibe(
          u.db,
          'INSERT INTO beleg (id, aufgenommen_am, notiz, erstellt_am, geaendert_am) VALUES (?, ?, ?, ?, ?)',
          [id, jetzt, notiz.trim(), jetzt, jetzt],
          1,
          'Der Beleg konnte nicht gespeichert werden.',
        );
        let i = 0;
        for (const d of dateien) {
          await schreibe(
            u.db,
            'INSERT INTO beleg_datei (id, beleg_id, name, art, reihenfolge) VALUES (?, ?, ?, ?, ?)',
            [u.neueId(), id, d.name, d.art, i++],
            1,
            'Die Belegdatei konnte nicht gespeichert werden.',
          );
        }
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Der Beleg konnte nicht gespeichert werden.', e);
    }
    return id;
  });
}

/** Fügt einem Beleg eine weitere Seite (Datei) hinzu. */
export async function fuegeBelegDateiHinzu(u: Umgebung, belegId: string, d: { name: string; art: BelegArt }): Promise<void> {
  return exklusiv(u.db, async () => {
    const max = await lese(
      () => u.db.getFirstAsync<{ m: number | null }>('SELECT MAX(reihenfolge) AS m FROM beleg_datei WHERE beleg_id = ?', [belegId]),
      'Der Beleg konnte nicht geladen werden.',
    );
    await schreibe(
      u.db,
      'INSERT INTO beleg_datei (id, beleg_id, name, art, reihenfolge) SELECT ?, id, ?, ?, ? FROM beleg WHERE id = ? AND geloescht_am IS NULL',
      [u.neueId(), d.name, d.art, (max?.m ?? -1) + 1, belegId],
      1,
      'Die Seite konnte nicht hinzugefügt werden. Wurde der Beleg gelöscht?',
    );
  });
}

export async function aendereBelegNotiz(u: Umgebung, id: string, notiz: string): Promise<void> {
  return exklusiv(u.db, async () => {
    await schreibe(u.db, 'UPDATE beleg SET notiz = ?, geaendert_am = ? WHERE id = ?', [notiz.trim().slice(0, 500), u.jetzt(), id], 1, 'Die Notiz konnte nicht gespeichert werden.');
  });
}

/** Verknüpft einen Beleg mit einer (weiteren) Buchung. Schon verknüpft → nichts zu tun. */
export async function ordneBelegZu(u: Umgebung, belegId: string, buchungId: string): Promise<void> {
  return exklusiv(u.db, async () => {
    const r = await lese(
      () =>
        u.db.getFirstAsync<{ beleg: number; buchung: number; schon: number }>(
          `SELECT (SELECT COUNT(*) FROM beleg WHERE id = ? AND geloescht_am IS NULL) AS beleg,
                  (SELECT COUNT(*) FROM buchung WHERE id = ? AND geloescht_am IS NULL) AS buchung,
                  (SELECT COUNT(*) FROM buchung_beleg WHERE beleg_id = ? AND buchung_id = ?) AS schon`,
          [belegId, buchungId, belegId, buchungId],
        ),
      'Die Zuordnung konnte nicht geprüft werden.',
    );
    if (!r || r.beleg === 0) throw new SpeicherFehler('Der Beleg wurde nicht gefunden (oder liegt im Papierkorb).');
    if (r.buchung === 0) throw new SpeicherFehler('Der Eintrag wurde nicht gefunden (oder liegt im Papierkorb).');
    if (r.schon > 0) return;
    await schreibe(u.db, 'INSERT INTO buchung_beleg (buchung_id, beleg_id) VALUES (?, ?)', [buchungId, belegId], 1, 'Der Beleg konnte nicht zugeordnet werden.');
  });
}

export async function loeseBelegZuordnung(u: Umgebung, belegId: string, buchungId: string): Promise<void> {
  return exklusiv(u.db, async () => {
    await schreibe(u.db, 'DELETE FROM buchung_beleg WHERE beleg_id = ? AND buchung_id = ?', [belegId, buchungId], 1, 'Die Zuordnung konnte nicht gelöst werden.');
  });
}

export async function belegInPapierkorb(u: Umgebung, id: string): Promise<void> {
  return exklusiv(u.db, async () => {
    const jetzt = u.jetzt();
    await schreibe(u.db, 'UPDATE beleg SET geloescht_am = ?, geaendert_am = ? WHERE id = ? AND geloescht_am IS NULL', [jetzt, jetzt, id], 1, 'Der Beleg konnte nicht in den Papierkorb gelegt werden.');
  });
}

export async function belegZurueckholen(u: Umgebung, id: string): Promise<void> {
  return exklusiv(u.db, async () => {
    await schreibe(u.db, 'UPDATE beleg SET geloescht_am = NULL, geaendert_am = ? WHERE id = ? AND geloescht_am IS NOT NULL', [u.jetzt(), id], 1, 'Der Beleg konnte nicht zurückgeholt werden.');
  });
}

/**
 * Löscht einen Beleg aus dem Papierkorb endgültig (Datenbank). Gibt die Dateinamen zurück,
 * die der Aufrufer danach aus dem App-Speicher entfernt.
 */
export async function belegEndgueltigLoeschen(db: Db, id: string): Promise<string[]> {
  return exklusiv(db, async () => {
    const dateien = await lese(() => db.getAllAsync<{ name: string }>('SELECT name FROM beleg_datei WHERE beleg_id = ?', [id]), 'Der Beleg konnte nicht geladen werden.');
    await schreibe(db, 'DELETE FROM beleg WHERE id = ? AND geloescht_am IS NOT NULL', [id], 1, 'Der Beleg konnte nicht endgültig gelöscht werden.');
    return dateien.map((d) => d.name);
  });
}

/** Anzahl Belege im Eingangskorb. */
export async function zaehleEingangskorb(db: Db): Promise<number> {
  const r = await lese(
    () =>
      db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM beleg WHERE geloescht_am IS NULL AND NOT EXISTS
           (SELECT 1 FROM buchung_beleg bb JOIN buchung b ON b.id = bb.buchung_id WHERE bb.beleg_id = beleg.id AND b.geloescht_am IS NULL)`,
        [],
      ),
    'Der Eingangskorb konnte nicht gezählt werden.',
  );
  return r?.n ?? 0;
}
