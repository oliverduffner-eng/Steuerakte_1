/**
 * Objekte (Vermietung) mit Eigentumsanteilen. Beträge der Buchungen gelten für
 * das ganze Objekt; die Zuordnung (Person oder „gemeinsam“) folgt dem Eigentum.
 */
import { vuvZuordnung } from '../domain/buchungen';
import type { Haushalt, Objekt, PersonId } from '../domain/typen';
import { objektHatFehler, pruefeObjekt } from '../domain/vuv';
import { lese, schreibe } from './hilfen';
import { exklusiv } from './hilfen';
import { SpeicherFehler, type Db } from './schnittstelle';
import type { Umgebung } from './repository';

interface ObjektZeile {
  id: string;
  name: string;
  art: Objekt['art'];
  vermieteter_anteil_prozent: number;
  kaufdatum: string | null;
  fertigstellungsjahr: number | null;
  kaufpreis_cent: number | null;
  anschaffungsnebenkosten_cent: number | null;
  gebaeudeanteil_prozent: number | null;
  gebaeudeanteil_quelle: Objekt['gebaeudeanteilQuelle'] | null;
  verkauft_am: string | null;
  notiz: string;
  archiviert: number;
}

export async function ladeObjekte(db: Db, mitArchiv = false): Promise<Objekt[]> {
  return lese(async () => {
    const zeilen = await db.getAllAsync<ObjektZeile>(
      `SELECT * FROM objekt ${mitArchiv ? '' : 'WHERE archiviert = 0'} ORDER BY archiviert, name COLLATE NOCASE, erstellt_am`,
      [],
    );
    const eigentum = await db.getAllAsync<{ objekt_id: string; person: PersonId; anteil_prozent: number }>(
      'SELECT objekt_id, person, anteil_prozent FROM objekt_eigentum ORDER BY person',
      [],
    );
    const frueher = await db.getAllAsync<{ objekt_id: string; bis_jahr: number; person: PersonId; anteil_prozent: number }>(
      'SELECT objekt_id, bis_jahr, person, anteil_prozent FROM objekt_eigentum_frueher ORDER BY bis_jahr, person',
      [],
    );
    const zeitraeume = (objektId: string) => {
      const eigene = frueher.filter((f) => f.objekt_id === objektId);
      return [...new Set(eigene.map((f) => f.bis_jahr))].map((bisJahr) => ({
        bisJahr,
        eigentum: eigene.filter((f) => f.bis_jahr === bisJahr).map((f) => ({ person: f.person, anteilProzent: f.anteil_prozent })),
      }));
    };
    return zeilen.map(
      (z): Objekt => ({
        id: z.id,
        name: z.name,
        art: z.art,
        eigentum: eigentum.filter((e) => e.objekt_id === z.id).map((e) => ({ person: e.person, anteilProzent: e.anteil_prozent })),
        eigentumFrueher: zeitraeume(z.id),
        vermieteterAnteilProzent: z.vermieteter_anteil_prozent,
        kaufdatum: z.kaufdatum ?? undefined,
        fertigstellungsjahr: z.fertigstellungsjahr ?? undefined,
        kaufpreisCent: z.kaufpreis_cent ?? undefined,
        anschaffungsnebenkostenCent: z.anschaffungsnebenkosten_cent ?? undefined,
        gebaeudeanteilProzent: z.gebaeudeanteil_prozent ?? undefined,
        gebaeudeanteilQuelle: z.gebaeudeanteil_quelle ?? undefined,
        verkauftAm: z.verkauft_am ?? undefined,
        notiz: z.notiz,
        archiviert: z.archiviert === 1,
      }),
    );
  }, 'Die Objekte konnten nicht geladen werden.');
}

/**
 * Legt ein Objekt an (ohne `id`) oder ändert es. Ändern sich die Eigentümer, wird die
 * Zuordnung aller Buchungen und Serien des Objekts in derselben Transaktion angepasst.
 */
export async function speichereObjekt(
  u: Umgebung,
  o: Omit<Objekt, 'id'>,
  h: Haushalt,
  aktuellesJahr: number,
  id?: string,
): Promise<string> {
  return exklusiv(u.db, async () => {
    const f = pruefeObjekt(o, h, aktuellesJahr);
    if (objektHatFehler(f)) throw new SpeicherFehler(`Bitte die Angaben prüfen: ${Object.values(f).join(' ')}`);
    const { db } = u;
    const jetzt = u.jetzt();
    const objektId = id ?? u.neueId();
    const werte = [
      o.name.trim(),
      o.art,
      o.vermieteterAnteilProzent,
      o.kaufdatum ?? null,
      o.fertigstellungsjahr ?? null,
      o.kaufpreisCent ?? null,
      o.anschaffungsnebenkostenCent ?? null,
      o.gebaeudeanteilProzent ?? null,
      o.gebaeudeanteilQuelle ?? null,
      o.verkauftAm ?? null,
      o.notiz.trim(),
      o.archiviert ? 1 : 0,
    ];
    try {
      await db.withTransactionAsync(async () => {
        if (id) {
          await schreibe(
            db,
            `UPDATE objekt SET name = ?, art = ?, vermieteter_anteil_prozent = ?, kaufdatum = ?, fertigstellungsjahr = ?,
               kaufpreis_cent = ?, anschaffungsnebenkosten_cent = ?, gebaeudeanteil_prozent = ?, gebaeudeanteil_quelle = ?,
               verkauft_am = ?, notiz = ?, archiviert = ?, geaendert_am = ? WHERE id = ?`,
            [...werte, jetzt, id],
            1,
            'Das Objekt konnte nicht gespeichert werden. Wurde es inzwischen gelöscht?',
          );
          await db.runAsync('DELETE FROM objekt_eigentum WHERE objekt_id = ?', [id]);
          await db.runAsync('DELETE FROM objekt_eigentum_frueher WHERE objekt_id = ?', [id]);
        } else {
          await schreibe(
            db,
            `INSERT INTO objekt (name, art, vermieteter_anteil_prozent, kaufdatum, fertigstellungsjahr, kaufpreis_cent,
               anschaffungsnebenkosten_cent, gebaeudeanteil_prozent, gebaeudeanteil_quelle, verkauft_am, notiz, archiviert,
               erstellt_am, geaendert_am, id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [...werte, jetzt, jetzt, objektId],
            1,
            'Das Objekt konnte nicht angelegt werden.',
          );
        }
        for (const z of o.eigentumFrueher ?? []) {
          for (const e of z.eigentum) {
            await schreibe(
              db,
              'INSERT INTO objekt_eigentum_frueher (objekt_id, bis_jahr, person, anteil_prozent) VALUES (?, ?, ?, ?)',
              [objektId, z.bisJahr, e.person, e.anteilProzent],
              1,
              'Die früheren Eigentumsanteile konnten nicht gespeichert werden.',
            );
          }
        }
        for (const e of o.eigentum) {
          await schreibe(
            db,
            'INSERT INTO objekt_eigentum (objekt_id, person, anteil_prozent) VALUES (?, ?, ?)',
            [objektId, e.person, e.anteilProzent],
            1,
            'Die Eigentumsanteile konnten nicht gespeichert werden.',
          );
        }
        if (id) {
          const zuordnung = vuvZuordnung(o);
          await db.runAsync("UPDATE buchung SET person = ?, geaendert_am = ? WHERE objekt_id = ? AND einkunftsart = 'vuv' AND person <> ?", [
            zuordnung,
            jetzt,
            objektId,
            zuordnung,
          ]);
          await db.runAsync("UPDATE serie SET person = ?, geaendert_am = ? WHERE objekt_id = ? AND einkunftsart = 'vuv' AND person <> ?", [
            zuordnung,
            jetzt,
            objektId,
            zuordnung,
          ]);
        }
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Das Objekt konnte nicht gespeichert werden.', e);
    }
    return objektId;
  });
}

/** Löschen nur, wenn keine Einträge (auch nicht im Papierkorb) und keine Serien daran hängen. */
export async function loescheObjekt(db: Db, id: string): Promise<void> {
  return exklusiv(db, async () => {
    const n = await lese(
      () =>
        db.getFirstAsync<{ n: number }>(
          'SELECT (SELECT COUNT(*) FROM buchung WHERE objekt_id = ?) + (SELECT COUNT(*) FROM serie WHERE objekt_id = ?) AS n',
          [id, id],
        ),
      'Das Objekt konnte nicht geprüft werden.',
    );
    if ((n?.n ?? 0) > 0) {
      throw new SpeicherFehler(
        'An diesem Objekt hängen noch Einträge (auch im Papierkorb) oder Serien. Statt zu löschen, kannst du es archivieren (z. B. nach dem Verkauf).',
      );
    }
    await schreibe(db, 'DELETE FROM objekt WHERE id = ?', [id], 1, 'Das Objekt konnte nicht gelöscht werden.');
  });
}
