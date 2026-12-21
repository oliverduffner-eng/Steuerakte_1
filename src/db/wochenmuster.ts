/**
 * Wochenmuster, Abwesenheiten und einzeln umgestellte Tage (SPEC 8.3) sowie die Übernahme
 * des Ergebnisses als Jahreseinträge „Fahrtkosten“ und „Homeoffice“ (Kennung `rechner`).
 */
import type { BuchungEingabe, PersonId } from '../domain/typen';
import { pruefeWochenmuster, type Abwesenheit, type AbwesenheitArt, type TagArt, type TagAusnahme, type Wochenmuster } from '../domain/wochenmuster';
import { exklusiv, lese, schreibe } from './hilfen';
import { fuegeBuchungEin, type Umgebung } from './repository';
import { SpeicherFehler, type Db } from './schnittstelle';

export async function ladeWochenmuster(db: Db): Promise<Wochenmuster[]> {
  const z = await lese(
    () =>
      db.getAllAsync<{ id: string; person: PersonId; gueltig_ab: string; gueltig_bis: string | null; tage: string; entfernung_km: number; kein_anderer_arbeitsplatz: number; eigener_pkw: number }>(
        'SELECT * FROM wochenmuster ORDER BY person, gueltig_ab',
        [],
      ),
    'Die Wochenmuster konnten nicht geladen werden.',
  );
  return z.map((x) => ({
    id: x.id,
    person: x.person,
    gueltigAb: x.gueltig_ab,
    gueltigBis: x.gueltig_bis ?? undefined,
    tage: x.tage,
    entfernungKm: x.entfernung_km,
    keinAndererArbeitsplatz: x.kein_anderer_arbeitsplatz === 1,
    eigenerPkw: x.eigener_pkw === 1,
  }));
}

/** Legt ein Muster an (ohne id) oder ändert es. */
export async function speichereWochenmuster(u: Umgebung, m: Omit<Wochenmuster, 'id'> & { id?: string }): Promise<string> {
  const fehler = pruefeWochenmuster(m);
  if (fehler) throw new SpeicherFehler(fehler);
  return exklusiv(u.db, async () => {
    const jetzt = u.jetzt();
    const werte = [m.person, m.gueltigAb, m.gueltigBis ?? null, m.tage, m.entfernungKm, m.keinAndererArbeitsplatz ? 1 : 0, m.eigenerPkw ? 1 : 0];
    if (m.id) {
      await schreibe(
        u.db,
        `UPDATE wochenmuster SET person = ?, gueltig_ab = ?, gueltig_bis = ?, tage = ?, entfernung_km = ?, kein_anderer_arbeitsplatz = ?, eigener_pkw = ?, geaendert_am = ? WHERE id = ?`,
        [...werte, jetzt, m.id],
        1,
        'Das Wochenmuster konnte nicht gespeichert werden.',
      );
      return m.id;
    }
    const id = u.neueId();
    await schreibe(
      u.db,
      `INSERT INTO wochenmuster (id, person, gueltig_ab, gueltig_bis, tage, entfernung_km, kein_anderer_arbeitsplatz, eigener_pkw, erstellt_am, geaendert_am)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, ...werte, jetzt, jetzt],
      1,
      'Das Wochenmuster konnte nicht gespeichert werden.',
    );
    return id;
  });
}

export async function loescheWochenmuster(db: Db, id: string): Promise<void> {
  return exklusiv(db, () => schreibe(db, 'DELETE FROM wochenmuster WHERE id = ?', [id], 1, 'Das Wochenmuster konnte nicht gelöscht werden.'));
}

export async function ladeAbwesenheiten(db: Db): Promise<Abwesenheit[]> {
  return lese(() => db.getAllAsync<Abwesenheit>('SELECT id, person, von, bis, art FROM abwesenheit ORDER BY von', []), 'Die Abwesenheiten konnten nicht geladen werden.');
}

export async function speichereAbwesenheit(u: Umgebung, a: { person: PersonId; von: string; bis: string; art: AbwesenheitArt }): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.von) || !/^\d{4}-\d{2}-\d{2}$/.test(a.bis)) throw new SpeicherFehler('Bitte gültige Daten eingeben.');
  if (a.bis < a.von) throw new SpeicherFehler('Das Ende liegt vor dem Beginn.');
  return exklusiv(u.db, async () => {
    const id = u.neueId();
    await schreibe(u.db, 'INSERT INTO abwesenheit (id, person, von, bis, art) VALUES (?, ?, ?, ?, ?)', [id, a.person, a.von, a.bis, a.art], 1, 'Die Abwesenheit konnte nicht gespeichert werden.');
    return id;
  });
}

export async function loescheAbwesenheit(db: Db, id: string): Promise<void> {
  return exklusiv(db, () => schreibe(db, 'DELETE FROM abwesenheit WHERE id = ?', [id], 1, 'Die Abwesenheit konnte nicht gelöscht werden.'));
}

export async function ladeTagAusnahmen(db: Db, jahr: number): Promise<TagAusnahme[]> {
  return lese(
    () => db.getAllAsync<TagAusnahme>("SELECT person, datum, art FROM tag_ausnahme WHERE datum LIKE ? ORDER BY datum", [`${jahr}-%`]),
    'Die Kalenderänderungen konnten nicht geladen werden.',
  );
}

/** Stellt einen Tag im Kalender um; `null` nimmt die Umstellung zurück (dann gilt wieder das Muster). */
export async function setzeTagAusnahme(db: Db, person: PersonId, datum: string, art: TagArt | null): Promise<void> {
  return exklusiv(db, async () => {
    if (art === null) {
      await lese(() => db.runAsync('DELETE FROM tag_ausnahme WHERE person = ? AND datum = ?', [person, datum]), 'Der Tag konnte nicht zurückgesetzt werden.');
      return;
    }
    await schreibe(
      db,
      'INSERT INTO tag_ausnahme (person, datum, art) VALUES (?, ?, ?) ON CONFLICT(person, datum) DO UPDATE SET art = excluded.art',
      [person, datum, art],
      1,
      'Der Tag konnte nicht umgestellt werden.',
    );
  });
}

export interface Uebernahme {
  fahrtCent: number;
  homeofficeCent: number;
  beschreibungFahrt: string;
  beschreibungHomeoffice: string;
}

/**
 * Schreibt das Ergebnis als je einen Jahreseintrag (31.12.) „fahrt“ und „homeoffice“ der Person.
 * Vorhandene Rechner-Einträge desselben Jahres werden aktualisiert; ist ein Betrag 0, wandert
 * der vorhandene Eintrag in den Papierkorb. Alles in einer Transaktion.
 */
export async function uebernehmeWochenmuster(u: Umgebung, person: PersonId, jahr: number, e: Uebernahme): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        const teile = [
          { rechner: 'wochenmuster_fahrt' as const, kategorie: 'fahrt', betrag: e.fahrtCent, text: e.beschreibungFahrt },
          { rechner: 'wochenmuster_homeoffice' as const, kategorie: 'homeoffice', betrag: e.homeofficeCent, text: e.beschreibungHomeoffice },
        ];
        for (const t of teile) {
          if (!Number.isSafeInteger(t.betrag) || t.betrag < 0) throw new SpeicherFehler('Ungültiger Betrag.');
          const vorhanden = await u.db.getAllAsync<{ id: string }>(
            "SELECT id FROM buchung WHERE rechner = ? AND person = ? AND steuerjahr = ? AND einkunftsart = 'arbeitnehmer' AND geloescht_am IS NULL",
            [t.rechner, person, jahr],
          );
          const jetzt = u.jetzt();
          if (t.betrag === 0) {
            for (const v of vorhanden) {
              await schreibe(u.db, 'UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE id = ?', [jetzt, jetzt, v.id], 1, 'Der alte Eintrag konnte nicht entfernt werden.');
            }
            continue;
          }
          if (vorhanden.length > 0) {
            await schreibe(
              u.db,
              'UPDATE buchung SET betrag_cent = ?, anteil_prozent = 10000, beschreibung = ?, datum = ?, kategorie = ?, geaendert_am = ? WHERE id = ?',
              [t.betrag, t.text, `${jahr}-12-31`, t.kategorie, jetzt, vorhanden[0].id],
              1,
              'Der Eintrag konnte nicht aktualisiert werden.',
            );
            // Doppelte Rechner-Einträge (sollte es nicht geben) in den Papierkorb, damit nichts doppelt zählt.
            for (const v of vorhanden.slice(1)) {
              await schreibe(u.db, 'UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE id = ?', [jetzt, jetzt, v.id], 1, 'Ein doppelter Eintrag konnte nicht entfernt werden.');
            }
          } else {
            const eingabe: BuchungEingabe = {
              einkunftsart: 'arbeitnehmer', person, typ: 'ausgabe', datum: `${jahr}-12-31`, steuerjahr: jahr, kategorie: t.kategorie,
              betragCent: t.betrag, anteilProzent: 10000, steuerfrei: false, beschreibung: t.text, belegVerweis: '',
            };
            await fuegeBuchungEin(u, eingabe, undefined, { rechner: t.rechner });
          }
        }
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Das Ergebnis konnte nicht übernommen werden.', err);
    }
  });
}
