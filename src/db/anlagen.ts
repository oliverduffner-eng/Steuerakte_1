/**
 * Anlagenverzeichnis (SPEC 4, 8.3) und automatisch erzeugte AfA-Einträge
 * (Arbeitsmittel/§18 über die Nutzungsdauer, Gebäude-AfA je Objekt).
 */
import { vuvZuordnung } from '../domain/buchungen';
import { afaAnlage, afaGebaeude, type Wirtschaftsgut } from '../domain/rechner';
import type { BuchungEingabe, Rechner } from '../domain/typen';
import { exklusiv, lese, schreibe } from './hilfen';
import { ladeObjekte } from './objekte';
import { fuegeBuchungEin, type Umgebung } from './repository';
import { SpeicherFehler, type Db } from './schnittstelle';

interface Zeile {
  id: string;
  einkunftsart: Wirtschaftsgut['einkunftsart'];
  person: Wirtschaftsgut['person'];
  bezeichnung: string;
  art: string;
  anschaffungsdatum: string;
  kosten_cent: number;
  anteil_prozent: number;
  nutzungsdauer_jahre: number;
  begruendung: string;
  ausgeschieden_am: string | null;
}

export async function ladeWirtschaftsgueter(db: Db): Promise<Wirtschaftsgut[]> {
  const z = await lese(() => db.getAllAsync<Zeile>('SELECT * FROM wirtschaftsgut ORDER BY anschaffungsdatum DESC', []), 'Das Anlagenverzeichnis konnte nicht geladen werden.');
  return z.map((x) => ({
    id: x.id,
    einkunftsart: x.einkunftsart,
    person: x.person,
    bezeichnung: x.bezeichnung,
    art: x.art,
    anschaffungsdatum: x.anschaffungsdatum,
    kostenCent: x.kosten_cent,
    anteilProzent: x.anteil_prozent,
    nutzungsdauerJahre: x.nutzungsdauer_jahre,
    begruendung: x.begruendung,
    ausgeschiedenAm: x.ausgeschieden_am ?? undefined,
  }));
}

export function pruefeWirtschaftsgut(w: Omit<Wirtschaftsgut, 'id'>): string | null {
  if (!w.bezeichnung.trim()) return 'Bitte eine Bezeichnung eingeben.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.anschaffungsdatum)) return 'Bitte ein gültiges Anschaffungsdatum eingeben.';
  if (!Number.isSafeInteger(w.kostenCent) || w.kostenCent <= 0) return 'Bitte die Kosten eingeben.';
  if (!Number.isInteger(w.anteilProzent) || w.anteilProzent < 1 || w.anteilProzent > 10000) return 'Anteil: bitte zwischen 0,01 und 100 %.';
  if (!Number.isInteger(w.nutzungsdauerJahre) || w.nutzungsdauerJahre < 1 || w.nutzungsdauerJahre > 50) return 'Nutzungsdauer: bitte 1 bis 50 Jahre.';
  if (w.ausgeschiedenAm && w.ausgeschiedenAm < w.anschaffungsdatum) return 'Das Abgangsdatum liegt vor der Anschaffung.';
  return null;
}

export async function speichereWirtschaftsgut(u: Umgebung, w: Omit<Wirtschaftsgut, 'id'> & { id?: string }): Promise<string> {
  const fehler = pruefeWirtschaftsgut(w);
  if (fehler) throw new SpeicherFehler(fehler);
  return exklusiv(u.db, async () => {
    const jetzt = u.jetzt();
    const werte = [w.einkunftsart, w.person, w.bezeichnung.trim(), w.art, w.anschaffungsdatum, w.kostenCent, w.anteilProzent, w.nutzungsdauerJahre, w.begruendung.trim(), w.ausgeschiedenAm ?? null];
    if (w.id) {
      await schreibe(
        u.db,
        `UPDATE wirtschaftsgut SET einkunftsart = ?, person = ?, bezeichnung = ?, art = ?, anschaffungsdatum = ?, kosten_cent = ?, anteil_prozent = ?,
           nutzungsdauer_jahre = ?, begruendung = ?, ausgeschieden_am = ?, geaendert_am = ? WHERE id = ?`,
        [...werte, jetzt, w.id],
        1,
        'Das Wirtschaftsgut konnte nicht gespeichert werden.',
      );
      return w.id;
    }
    const id = u.neueId();
    await schreibe(
      u.db,
      `INSERT INTO wirtschaftsgut (einkunftsart, person, bezeichnung, art, anschaffungsdatum, kosten_cent, anteil_prozent, nutzungsdauer_jahre, begruendung, ausgeschieden_am, id, erstellt_am, geaendert_am)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...werte, id, jetzt, jetzt],
      1,
      'Das Wirtschaftsgut konnte nicht gespeichert werden.',
    );
    return id;
  });
}

/** Löscht ein Wirtschaftsgut; seine AfA-Einträge wandern in den Papierkorb. */
export async function loescheWirtschaftsgut(u: Umgebung, id: string): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        const jetzt = u.jetzt();
        await u.db.runAsync('UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE wirtschaftsgut_id = ? AND geloescht_am IS NULL', [jetzt, jetzt, id]);
        await u.db.runAsync('UPDATE buchung SET wirtschaftsgut_id = NULL WHERE wirtschaftsgut_id = ?', [id]);
        await schreibe(u.db, 'DELETE FROM wirtschaftsgut WHERE id = ?', [id], 1, 'Das Wirtschaftsgut konnte nicht gelöscht werden.');
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Das Wirtschaftsgut konnte nicht gelöscht werden.', e);
    }
  });
}

interface Soll {
  jahr: number;
  rechner: Extract<Rechner, 'afa_anlage' | 'afa_gebaeude'>;
  schluessel: { wirtschaftsgutId?: string; objektId?: string };
  eingabe: BuchungEingabe;
}

/** Jahre, für die es schon automatisch erzeugte AfA-Einträge gibt. */
async function jahreMitAfa(db: Db, rechner: readonly string[]): Promise<number[]> {
  const z = await lese(
    () => db.getAllAsync<{ steuerjahr: number }>(`SELECT DISTINCT steuerjahr FROM buchung WHERE rechner IN (${rechner.map(() => '?').join(', ')}) AND geloescht_am IS NULL`, [...rechner]),
    'Die AfA-Einträge konnten nicht geladen werden.',
  );
  return z.map((x) => x.steuerjahr);
}

/**
 * Erzeugt bzw. aktualisiert die AfA-Einträge (31.12.) aus Anlagenverzeichnis und Objekten:
 * für das angegebene Jahr und für alle Jahre, in denen es schon AfA-Einträge gibt (E-49: Änderungen
 * an Wirtschaftsgut oder Objekt wirken auf alle erzeugten Jahre). Ohne Jahr nur die vorhandenen Jahre.
 * Ist die AfA 0 (z. B. abgeschrieben) oder fehlen beim Objekt Kaufdaten, wandert ein vorhandener
 * Eintrag in den Papierkorb. Archivierte Objekte (z. B. verkauft) bleiben unberührt: keine neuen
 * Einträge, vorhandene bleiben stehen (E-53). Gibt die Zahl der angelegten oder geänderten Einträge zurück.
 */
/**
 * Bereich (Olis Wunsch 22.12.2026: AfA Vermietung und Arbeitnehmer komplett getrennt):
 * 'anlagen' = Anlagenverzeichnis (Arbeitnehmer, §18), 'gebaeude' = Gebäude-AfA der Objekte (Vermietung).
 * Die Oberfläche ruft immer genau einen Bereich auf; 'alle' nur für interne Zwecke und Tests.
 */
export type AfaBereich = 'anlagen' | 'gebaeude' | 'alle';

export async function erzeugeAfa(u: Umgebung, jahr?: number, bereich: AfaBereich = 'alle'): Promise<{ geaendert: number; ohneDaten: string[] }> {
  const gueter = bereich === 'gebaeude' ? [] : await ladeWirtschaftsgueter(u.db);
  const objekte = bereich === 'anlagen' ? [] : await ladeObjekte(u.db, true);
  const rechner = bereich === 'anlagen' ? ['afa_anlage'] : bereich === 'gebaeude' ? ['afa_gebaeude'] : ['afa_anlage', 'afa_gebaeude'];
  const jahre = [...new Set([...(await jahreMitAfa(u.db, rechner)), ...(jahr === undefined ? [] : [jahr])])].sort();
  const soll: Soll[] = [];
  const ohneDaten = new Set<string>();
  for (const j of jahre) {
    const datum = `${j}-12-31`;
    for (const w of gueter) {
      const betrag = afaAnlage(w, j);
      soll.push({
        rechner: 'afa_anlage',
        jahr: j,
        schluessel: { wirtschaftsgutId: w.id },
        eingabe: {
          einkunftsart: w.einkunftsart, person: w.person, typ: 'ausgabe', datum, steuerjahr: j, kategorie: 'afa', betragCent: betrag,
          anteilProzent: w.anteilProzent, steuerfrei: false, beschreibung: `AfA ${w.bezeichnung} (${w.nutzungsdauerJahre} J.)`, belegVerweis: '',
        },
      });
    }
    for (const o of objekte) {
      // Archivierte Objekte bekommen keine neue AfA, außer sie haben ein Verkaufsdatum (dann bis zum Verkauf, E-67)
      if (o.archiviert && !o.verkauftAm) continue;
      const a = afaGebaeude(o, j);
      if (!a) ohneDaten.add(o.name);
      soll.push({
        rechner: 'afa_gebaeude',
        jahr: j,
        schluessel: { objektId: o.id },
        eingabe: {
          einkunftsart: 'vuv', person: vuvZuordnung(o), objektId: o.id, typ: 'ausgabe', datum, steuerjahr: j, kategorie: 'afa',
          betragCent: a ? a.afaJahrCent : 0, anteilProzent: o.vermieteterAnteilProzent, steuerfrei: false, beschreibung: a ? a.beschreibung : 'AfA Gebäude', belegVerweis: '',
        },
      });
    }
  }
  const datumVon = (s: Soll) => `${s.jahr}-12-31`;
  return exklusiv(u.db, async () => {
    let geaendert = 0;
    try {
      await u.db.withTransactionAsync(async () => {
        for (const s of soll) {
          const feld = s.schluessel.wirtschaftsgutId ? 'wirtschaftsgut_id' : 'objekt_id';
          const wert = s.schluessel.wirtschaftsgutId ?? s.schluessel.objektId!;
          const vorhanden = await u.db.getAllAsync<{ id: string; betrag_cent: number; anteil_prozent: number; person: string; beschreibung: string; einkunftsart: string }>(
            `SELECT id, betrag_cent, anteil_prozent, person, beschreibung, einkunftsart FROM buchung WHERE rechner = ? AND ${feld} = ? AND steuerjahr = ? AND geloescht_am IS NULL`,
            [s.rechner, wert, s.jahr],
          );
          const jetzt = u.jetzt();
          const e = s.eingabe;
          if (e.betragCent === 0) {
            for (const v of vorhanden) {
              await schreibe(u.db, 'UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE id = ?', [jetzt, jetzt, v.id], 1, 'Ein AfA-Eintrag konnte nicht entfernt werden.');
              geaendert += 1;
            }
            continue;
          }
          if (vorhanden.length) {
            const v = vorhanden[0];
            if (v.betrag_cent !== e.betragCent || v.anteil_prozent !== e.anteilProzent || v.person !== e.person || v.beschreibung !== e.beschreibung || v.einkunftsart !== e.einkunftsart) {
              await schreibe(
                u.db,
                'UPDATE buchung SET betrag_cent = ?, anteil_prozent = ?, person = ?, beschreibung = ?, einkunftsart = ?, datum = ?, geaendert_am = ? WHERE id = ?',
                [e.betragCent, e.anteilProzent, e.person, e.beschreibung, e.einkunftsart, datumVon(s), jetzt, v.id],
                1,
                'Ein AfA-Eintrag konnte nicht aktualisiert werden.',
              );
              geaendert += 1;
            }
            for (const d of vorhanden.slice(1)) {
              await schreibe(u.db, 'UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE id = ?', [jetzt, jetzt, d.id], 1, 'Ein doppelter AfA-Eintrag konnte nicht entfernt werden.');
            }
          } else {
            await fuegeBuchungEin(u, e, undefined, { rechner: s.rechner, wirtschaftsgutId: s.schluessel.wirtschaftsgutId });
            geaendert += 1;
          }
        }
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Die AfA-Einträge konnten nicht erzeugt werden.', err);
    }
    return { geaendert, ohneDaten: [...ohneDaten] };
  });
}
