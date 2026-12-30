/**
 * Wiederkehrende Buchungen (Serien). Buchungen werden bis heute erzeugt,
 * jede Serie merkt sich, bis wann sie erzeugt hat (`erzeugt_bis`). Ein
 * eindeutiger Index (serie_id, datum) verhindert doppelte Buchungen.
 * Gelöschte oder geänderte Buchungen einer Serie werden nicht neu erzeugt.
 */
import { hatFehler, pruefeBuchung } from '../domain/buchungen';
import { steuerjahrAusDatum } from '../domain/datum';
import { UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import { kategorieFinden } from '../domain/kategorien';
import { pruefeSerie, termine } from '../domain/serien';
import type { BuchungEingabe, Haushalt, Objekt, Serie } from '../domain/typen';
import { lese, schreibe } from './hilfen';
import { exklusiv } from './hilfen';
import { ladeObjekte } from './objekte';
import { fuegeBuchungEin, verknuepfeBelege, type Umgebung } from './repository';
import { SpeicherFehler, type Db } from './schnittstelle';

export interface GespeicherteSerie extends Serie {
  erzeugtBis?: string;
}

interface SerieZeile {
  id: string;
  einkunftsart: BuchungEingabe['einkunftsart'];
  person: BuchungEingabe['person'];
  objekt_id: string | null;
  typ: BuchungEingabe['typ'];
  kategorie: string;
  betrag_cent: number;
  anteil_prozent: number;
  steuerfrei: number;
  zu_freibetrag: BuchungEingabe['zuFreibetrag'] | null;
  beschreibung: string;
  beleg_verweis: string;
  rhythmus: Serie['rhythmus'];
  tag_im_monat: number;
  beginn: string;
  ende: string | null;
  erzeugt_bis: string | null;
  kind_id: string | null;
  arbeitskosten_cent: number | null;
}

function zuSerie(z: SerieZeile): GespeicherteSerie {
  return {
    id: z.id,
    vorlage: {
      einkunftsart: z.einkunftsart,
      person: z.person,
      objektId: z.objekt_id ?? undefined,
      typ: z.typ,
      kategorie: z.kategorie,
      betragCent: z.betrag_cent,
      anteilProzent: z.anteil_prozent,
      steuerfrei: z.steuerfrei === 1,
      zuFreibetrag: z.zu_freibetrag ?? undefined,
      kindId: z.kind_id ?? undefined,
      arbeitskostenCent: z.arbeitskosten_cent ?? undefined,
      beschreibung: z.beschreibung,
      belegVerweis: z.beleg_verweis,
    },
    rhythmus: z.rhythmus,
    tagImMonat: z.tag_im_monat,
    beginn: z.beginn,
    ende: z.ende ?? undefined,
    erzeugtBis: z.erzeugt_bis ?? undefined,
  };
}

export async function ladeSerien(db: Db): Promise<GespeicherteSerie[]> {
  const zeilen = await lese(
    () => db.getAllAsync<SerieZeile>('SELECT * FROM serie ORDER BY beginn DESC, erstellt_am DESC', []),
    'Die Serien konnten nicht geladen werden.',
  );
  return zeilen.map(zuSerie);
}

function eingabeFuer(s: Serie, datum: string): BuchungEingabe {
  return { ...s.vorlage, datum, steuerjahr: steuerjahrAusDatum(datum) };
}

/** Letzter Tag, bis zu dem erzeugt wird: heute, höchstens Ende des letzten unterstützten Jahres. */
function stichtag(heute: string): string {
  const grenze = `${UNTERSTUETZTE_JAHRE[UNTERSTUETZTE_JAHRE.length - 1]}-12-31`;
  return heute < grenze ? heute : grenze;
}

/** Erzeugt die fälligen Buchungen einer Serie. Muss innerhalb einer Transaktion laufen. */
async function erzeugeFuerSerie(u: Umgebung, s: GespeicherteSerie, h: Haushalt, objekte: readonly Objekt[], heute: string) {
  const daten = termine(s, stichtag(heute), s.erzeugtBis);
  const neueIds: string[] = [];
  // Termine, die schon belegt sind (z. B. ein Serien-Eintrag wurde auf dieses Datum verschoben), überspringen.
  const belegt = new Set(
    (await u.db.getAllAsync<{ datum: string }>('SELECT datum FROM buchung WHERE serie_id = ?', [s.id])).map((z) => z.datum),
  );
  for (const datum of daten) {
    if (belegt.has(datum)) continue;
    const e = eingabeFuer(s, datum);
    const f = pruefeBuchung(e, h, objekte);
    if (hatFehler(f)) throw new SpeicherFehler(`Serie „${s.vorlage.beschreibung || s.vorlage.kategorie}“: ${Object.values(f).join(' ')}`);
    neueIds.push(await fuegeBuchungEin(u, e, s.id));
  }
  if (daten.length > 0) {
    await schreibe(
      u.db,
      'UPDATE serie SET erzeugt_bis = ?, geaendert_am = ? WHERE id = ?',
      [daten[daten.length - 1], u.jetzt(), s.id],
      1,
      'Die Serie konnte nicht aktualisiert werden.',
    );
  }
  return neueIds;
}

/**
 * Legt eine Serie an und erzeugt sofort alle Buchungen von `beginn` bis heute.
 * Alles oder nichts: Schlägt eine Buchung fehl, entsteht auch die Serie nicht.
 */
export async function legeSerieAn(
  u: Umgebung,
  s: Omit<Serie, 'id'>,
  h: Haushalt,
  heute: string,
  belegIds: readonly string[] = [],
): Promise<{ id: string; erzeugt: number; belegeVerknuepft: boolean }> {
  return exklusiv(u.db, async () => {
    const fehler = pruefeSerie(s);
    if (fehler) throw new SpeicherFehler(fehler);
    if (kategorieFinden(s.vorlage.einkunftsart, s.vorlage.kategorie)?.mitBewirtung) {
      throw new SpeicherFehler('Eine Bewirtung kann sich nicht automatisch wiederholen: Jedes Essen braucht einen eigenen Beleg mit Anlass und Teilnehmern.');
    }
    const objekte = s.vorlage.einkunftsart === 'vuv' ? await ladeObjekte(u.db, true) : [];
    const f = pruefeBuchung(eingabeFuer({ ...s, id: '' }, s.beginn), h, objekte);
    if (hatFehler(f)) throw new SpeicherFehler(`Bitte die Eingaben prüfen: ${Object.values(f).join(' ')}`);
    const id = u.neueId();
    const jetzt = u.jetzt();
    const v = s.vorlage;
    let erzeugt = 0;
    try {
      await u.db.withTransactionAsync(async () => {
        await schreibe(
          u.db,
          `INSERT INTO serie (id, einkunftsart, person, objekt_id, typ, kategorie, betrag_cent, anteil_prozent, steuerfrei,
             zu_freibetrag, beschreibung, beleg_verweis, rhythmus, tag_im_monat, beginn, ende, erstellt_am, geaendert_am, kind_id, arbeitskosten_cent)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id, v.einkunftsart, v.person, v.objektId ?? null, v.typ, v.kategorie, v.betragCent, v.anteilProzent,
            v.steuerfrei ? 1 : 0, v.zuFreibetrag ?? null, v.beschreibung.trim(), v.belegVerweis.trim(),
            s.rhythmus, s.tagImMonat, s.beginn, s.ende ?? null, jetzt, jetzt, v.kindId ?? null, v.arbeitskostenCent ?? null,
          ],
          1,
          'Die Serie konnte nicht angelegt werden.',
        );
        const ids = await erzeugeFuerSerie(u, { ...s, id }, h, objekte, heute);
        erzeugt = ids.length;
        // Belege gehören zum ersten Eintrag der Serie; ohne Eintrag bleiben sie im Eingangskorb.
        if (ids.length > 0) await verknuepfeBelege(u.db, ids[0], belegIds);
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Die Serie konnte nicht angelegt werden.', e);
    }
    return { id, erzeugt, belegeVerknuepft: erzeugt > 0 || belegIds.length === 0 };
  });
}

/**
 * Erzeugt für alle Serien die seit dem letzten Mal fälligen Buchungen (beim App-Start).
 * Jede Serie in einer eigenen Transaktion; Fehler werden gesammelt und angezeigt,
 * die übrigen Serien laufen weiter. Aufrufe laufen nacheinander, nie gleichzeitig.
 */
export function erzeugeFaelligeBuchungen(u: Umgebung, h: Haushalt, heute: string): Promise<{ anzahl: number; fehler: string[] }> {
  return exklusiv(u.db, async () => {
    const serien = await ladeSerien(u.db);
    const objekte = await ladeObjekte(u.db, true);
    let anzahl = 0;
    const fehler: string[] = [];
    for (const s of serien) {
      try {
        await u.db.withTransactionAsync(async () => {
          anzahl += (await erzeugeFuerSerie(u, s, h, objekte, heute)).length;
        });
      } catch (e) {
        fehler.push(e instanceof SpeicherFehler ? e.message : `Serie „${s.vorlage.beschreibung || s.vorlage.kategorie}“ konnte nicht fortgeschrieben werden.`);
      }
    }
    return { anzahl, fehler };
  });
}

/** Beendet eine Serie: ab dem Tag nach `ende` entstehen keine Buchungen mehr. Vorhandene bleiben. */
export async function beendeSerie(u: Umgebung, id: string, ende: string): Promise<void> {
  return exklusiv(u.db, async () => {
    const s = (await ladeSerien(u.db)).find((x) => x.id === id);
    if (!s) throw new SpeicherFehler('Die Serie gibt es nicht mehr.');
    const fehler = pruefeSerie({ ...s, ende });
    if (fehler) throw new SpeicherFehler(fehler);
    await schreibe(u.db, 'UPDATE serie SET ende = ?, geaendert_am = ? WHERE id = ?', [ende, u.jetzt(), id], 1, 'Die Serie konnte nicht beendet werden.');
  });
}

/** Löscht die Serie. Die bereits erzeugten Buchungen bleiben als normale Einträge erhalten. */
export async function loescheSerie(u: Umgebung, id: string): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        await u.db.runAsync('UPDATE buchung SET serie_id = NULL, geaendert_am = ? WHERE serie_id = ?', [u.jetzt(), id]);
        await schreibe(u.db, 'DELETE FROM serie WHERE id = ?', [id], 1, 'Die Serie konnte nicht gelöscht werden.');
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Die Serie konnte nicht gelöscht werden.', e);
    }
  });
}
