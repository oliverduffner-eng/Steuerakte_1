/**
 * Lesen und Schreiben in der Datenbank. Jeder Schreibvorgang wird geprüft
 * (Anzahl geänderter Zeilen); schlägt er fehl, gibt es einen SpeicherFehler
 * mit einer Meldung für den Nutzer. Fehler werden nie verschluckt.
 */
import { aufbewahrung } from '../domain/belege';
import { pruefeBuchung, hatFehler } from '../domain/buchungen';
import { haushaltHatFehler, pruefeHaushalt } from '../domain/haushalt';
import {
  STANDARD_EINSTELLUNGEN,
  type AppEinstellungen,
  type BewirtungKreis,
  type Buchung,
  type BuchungEingabe,
  type Bundesland,
  type Einkunftsart,
  type Haushalt,
  type Person,
  type PersonId,
  type Veranlagung,
} from '../domain/typen';
import { SpeicherFehler, type Db, type Parameter } from './schnittstelle';
import { lese, schreibe } from './hilfen';
import { exklusiv } from './hilfen';
export { lese, schreibe };
import { ladeObjekte } from './objekte';

export interface Umgebung {
  db: Db;
  neueId: () => string;
  /** ISO-Zeitstempel, z. B. new Date().toISOString() */
  jetzt: () => string;
}

/* ---------- Hilfen ---------- */

/* ---------- Haushalt und Personen ---------- */

interface HaushaltZeile {
  veranlagung: Veranlagung;
  bundesland: Bundesland;
}
interface PersonZeile {
  id: PersonId;
  name: string;
  geburtsjahr: number | null;
  kirchensteuerpflichtig: number;
}

export async function ladeHaushalt(db: Db): Promise<Haushalt | null> {
  return lese(async () => {
    const h = await db.getFirstAsync<HaushaltZeile>('SELECT veranlagung, bundesland FROM haushalt WHERE id = 1', []);
    if (!h) return null;
    const personen = await db.getAllAsync<PersonZeile>(
      'SELECT id, name, geburtsjahr, kirchensteuerpflichtig FROM person ORDER BY id',
      [],
    );
    return {
      veranlagung: h.veranlagung,
      bundesland: h.bundesland,
      personen: personen.map(
        (p): Person => ({
          id: p.id,
          name: p.name,
          geburtsjahr: p.geburtsjahr ?? undefined,
          kirchensteuerpflichtig: p.kirchensteuerpflichtig === 1,
        }),
      ),
    };
  }, 'Der Haushalt konnte nicht geladen werden.');
}

/**
 * Speichert Haushalt und Personen (anlegen oder ändern) in einer Transaktion.
 * Person B lässt sich nur entfernen, wenn keine Buchungen (auch nicht im
 * Papierkorb) an ihr hängen. So gehen keine Daten verloren.
 */
export async function speichereHaushalt(u: Umgebung, h: Haushalt, aktuellesJahr: number): Promise<void> {
  return exklusiv(u.db, async () => {
    const fehler = pruefeHaushalt(h, aktuellesJahr);
    if (haushaltHatFehler(fehler)) {
      throw new SpeicherFehler(
        fehler.allgemein ?? fehler.bundesland ?? 'Bitte die Angaben zu Haushalt und Personen prüfen.',
      );
    }
    const { db } = u;
    const jetzt = u.jetzt();

    if (h.personen.length === 1) {
      const anzahl = await lese(
        () =>
          db.getFirstAsync<{ n: number }>(
            `SELECT (SELECT COUNT(*) FROM buchung WHERE person IN ('B', 'gemeinsam'))
                  + (SELECT COUNT(*) FROM serie WHERE person IN ('B', 'gemeinsam'))
                  + (SELECT COUNT(*) FROM lohnsteuerbescheinigung WHERE person = 'B')
                  + (SELECT COUNT(*) FROM vorauszahlung WHERE person IN ('B', 'gemeinsam') AND est_cent + soli_cent + kist_cent > 0)
                  + (SELECT COUNT(*) FROM wochenmuster WHERE person = 'B')
                  + (SELECT COUNT(*) FROM abwesenheit WHERE person = 'B')
                  + (SELECT COUNT(*) FROM tag_ausnahme WHERE person = 'B')
                  + (SELECT COUNT(*) FROM wirtschaftsgut WHERE person = 'B')
                  + (SELECT COUNT(*) FROM kind WHERE zuordnung IN ('B', 'gemeinsam'))
                  + (SELECT COUNT(*) FROM kapitalertrag WHERE person IN ('B', 'gemeinsam'))
                  + (SELECT COUNT(*) FROM lohnfall WHERE person = 'B')
                  + (SELECT COUNT(*) FROM person_angaben WHERE person = 'B'
                       AND (gdb > 0 OR merkzeichen_hbl = 1 OR merkzeichen_g = 1 OR merkzeichen_ag = 1 OR pflegt_pflegegrad > 0 OR alleinerziehend_monate > 0
                            OR unterhalt_empfaenger_einkuenfte_cent <> 0 OR weitere_einkuenfte_cent <> 0)) AS n`,
            [],
          ),
        'Die Buchungen konnten nicht geprüft werden.',
      );
      if ((anzahl?.n ?? 0) > 0) {
        throw new SpeicherFehler(
          'Die zweite Person hat noch Daten (Einträge auch im Papierkorb, Serien, Lohnsteuerbescheinigungen, Vorauszahlungen, Wochenmuster und Kalender, Anlagen, Kinder, Kapitalerträge, Lohnfälle oder Angaben), oder es gibt gemeinsame Einträge. Bitte diese zuerst löschen oder einer anderen Person zuordnen.',
        );
      }
      const eigentum = await lese(
        () =>
          db.getFirstAsync<{ n: number }>(
            "SELECT (SELECT COUNT(*) FROM objekt_eigentum WHERE person = 'B') + (SELECT COUNT(*) FROM objekt_eigentum_frueher WHERE person = 'B') AS n",
            [],
          ),
        'Die Objekte konnten nicht geprüft werden.',
      );
      if ((eigentum?.n ?? 0) > 0) {
        throw new SpeicherFehler('Die zweite Person ist noch Eigentümer eines Objekts. Bitte zuerst die Eigentumsanteile ändern.');
      }
    }
    if (h.veranlagung === 'einzel') {
      const gemeinsam = await lese(
        // Vermietung: „gemeinsam“ steht für Miteigentum und ist auch bei Einzelveranlagung richtig (E-21).
        () =>
          db.getFirstAsync<{ n: number }>(
            `SELECT (SELECT COUNT(*) FROM buchung WHERE person = 'gemeinsam' AND einkunftsart <> 'vuv')
                  + (SELECT COUNT(*) FROM serie WHERE person = 'gemeinsam' AND einkunftsart <> 'vuv') AS n`,
            [],
          ),
        'Die Buchungen konnten nicht geprüft werden.',
      );
      if ((gemeinsam?.n ?? 0) > 0) {
        throw new SpeicherFehler(
          'Es gibt Einträge mit der Zuordnung „gemeinsam“. Bei Einzelveranlagung müssen sie zuerst einer Person zugeordnet werden.',
        );
      }
    }

    try {
      await db.withTransactionAsync(async () => {
        const vorhanden = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM haushalt', []);
        if (vorhanden && vorhanden.n > 0) {
          await schreibe(
            db,
            'UPDATE haushalt SET veranlagung = ?, bundesland = ?, geaendert_am = ? WHERE id = 1',
            [h.veranlagung, h.bundesland, jetzt],
            1,
            'Der Haushalt konnte nicht gespeichert werden.',
          );
        } else {
          await schreibe(
            db,
            'INSERT INTO haushalt (id, veranlagung, bundesland, erstellt_am, geaendert_am) VALUES (1, ?, ?, ?, ?)',
            [h.veranlagung, h.bundesland, jetzt, jetzt],
            1,
            'Der Haushalt konnte nicht angelegt werden.',
          );
        }
        for (const p of h.personen) {
          const params: Parameter[] = [p.name.trim(), p.geburtsjahr ?? null, p.kirchensteuerpflichtig ? 1 : 0, jetzt, p.id];
          const gibtEs = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM person WHERE id = ?', [p.id]);
          if (gibtEs && gibtEs.n > 0) {
            await schreibe(
              db,
              'UPDATE person SET name = ?, geburtsjahr = ?, kirchensteuerpflichtig = ?, geaendert_am = ? WHERE id = ?',
              params,
              1,
              `Person ${p.name} konnte nicht gespeichert werden.`,
            );
          } else {
            await schreibe(
              db,
              'INSERT INTO person (name, geburtsjahr, kirchensteuerpflichtig, erstellt_am, geaendert_am, id) VALUES (?, ?, ?, ?, ?, ?)',
              [p.name.trim(), p.geburtsjahr ?? null, p.kirchensteuerpflichtig ? 1 : 0, jetzt, jetzt, p.id],
              1,
              `Person ${p.name} konnte nicht angelegt werden.`,
            );
          }
        }
        if (h.personen.length === 1) {
          await db.runAsync("DELETE FROM kleinunternehmer WHERE person = 'B'", []);
          // Leere Reste der zweiten Person (ohne Wirkung auf die Steuer) mit entfernen
          await db.runAsync("DELETE FROM person_angaben WHERE person = 'B'", []);
          await db.runAsync("DELETE FROM vorauszahlung WHERE person IN ('B', 'gemeinsam')", []);
          await db.runAsync("DELETE FROM person WHERE id = 'B'", []);
        }
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Haushalt und Personen konnten nicht gespeichert werden.', e);
    }
  });
}

/* ---------- Einstellungen ---------- */

export async function ladeEinstellungen(db: Db): Promise<AppEinstellungen> {
  const zeilen = await lese(
    () => db.getAllAsync<{ schluessel: string; wert: string }>('SELECT schluessel, wert FROM einstellung', []),
    'Die Einstellungen konnten nicht geladen werden.',
  );
  const e: AppEinstellungen = structuredCloneEinfach(STANDARD_EINSTELLUNGEN);
  for (const z of zeilen) {
    let wert: unknown;
    try {
      wert = JSON.parse(z.wert);
    } catch (fehler) {
      throw new SpeicherFehler(`Die Einstellung „${z.schluessel}“ ist beschädigt.`, fehler);
    }
    if (z.schluessel === 'ansicht' && wert !== 'belege' && wert !== 'voll') continue; // unbekannter Wert → Standard „voll“
    if (z.schluessel in e) (e as unknown as Record<string, unknown>)[z.schluessel] = wert;
  }
  return e;
}

export async function speichereEinstellung<K extends keyof AppEinstellungen>(
  db: Db,
  schluessel: K,
  wert: AppEinstellungen[K],
): Promise<void> {
  return exklusiv(db, async () => {
    await schreibe(
      db,
      'INSERT INTO einstellung (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert',
      [schluessel, JSON.stringify(wert)],
      1,
      'Die Einstellung konnte nicht gespeichert werden.',
    );
  });
}

function structuredCloneEinfach<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

/* ---------- Buchungen ---------- */

/** Anzahl verknüpfter, nicht gelöschter Belege je Buchung. */
const BELEG_ANZAHL = `(SELECT COUNT(*) FROM buchung_beleg bb JOIN beleg ON beleg.id = bb.beleg_id
  WHERE bb.buchung_id = buchung.id AND beleg.geloescht_am IS NULL) AS beleg_anzahl`;

interface BuchungZeile {
  id: string;
  einkunftsart: Einkunftsart;
  person: Buchung['person'];
  objekt_id: string | null;
  typ: Buchung['typ'];
  datum: string;
  steuerjahr: number;
  kategorie: string;
  betrag_cent: number;
  anteil_prozent: number;
  steuerfrei: number;
  arbeitskosten_cent: number | null;
  kind_id: string | null;
  bewirtung_kreis: BewirtungKreis | null;
  bewirtung_anlass: string | null;
  bewirtung_teilnehmer: string | null;
  wirtschaftsgut_id: string | null;
  serie_id: string | null;
  zu_freibetrag: Buchung['zuFreibetrag'] | null;
  jaehrlich_ueblich: number;
  rechner: Buchung['rechner'] | null;
  beschreibung: string;
  beleg_verweis: string;
  erstellt_am: string;
  geaendert_am: string;
  geloescht_am: string | null;
  beleg_anzahl: number;
}

function zuBuchung(z: BuchungZeile): Buchung {
  return {
    id: z.id,
    einkunftsart: z.einkunftsart,
    person: z.person,
    objektId: z.objekt_id ?? undefined,
    typ: z.typ,
    datum: z.datum,
    steuerjahr: z.steuerjahr,
    kategorie: z.kategorie,
    betragCent: z.betrag_cent,
    anteilProzent: z.anteil_prozent,
    steuerfrei: z.steuerfrei === 1,
    arbeitskostenCent: z.arbeitskosten_cent ?? undefined,
    kindId: z.kind_id ?? undefined,
    bewirtung: z.bewirtung_kreis ? { kreis: z.bewirtung_kreis, anlass: z.bewirtung_anlass ?? '', teilnehmer: z.bewirtung_teilnehmer ?? '' } : undefined,
    wirtschaftsgutId: z.wirtschaftsgut_id ?? undefined,
    serieId: z.serie_id ?? undefined,
    zuFreibetrag: z.zu_freibetrag ?? undefined,
    jaehrlichUeblich: z.jaehrlich_ueblich === 1 ? true : undefined,
    rechner: z.rechner ?? undefined,
    beschreibung: z.beschreibung,
    belegVerweis: z.beleg_verweis,
    erstelltAm: z.erstellt_am,
    geaendertAm: z.geaendert_am,
    geloeschtAm: z.geloescht_am ?? undefined,
    belegAnzahl: z.beleg_anzahl,
  };
}

/** Alle nicht gelöschten Buchungen eines Jahres und einer Einkunftsart. */
export async function ladeBuchungen(db: Db, steuerjahr: number, einkunftsart: Einkunftsart): Promise<Buchung[]> {
  const zeilen = await lese(
    () =>
      db.getAllAsync<BuchungZeile>(
        `SELECT buchung.*, ${BELEG_ANZAHL} FROM buchung WHERE steuerjahr = ? AND einkunftsart = ? AND geloescht_am IS NULL ORDER BY datum DESC, erstellt_am DESC`,
        [steuerjahr, einkunftsart],
      ),
    'Die Einträge konnten nicht geladen werden.',
  );
  return zeilen.map(zuBuchung);
}

/** Alle nicht gelöschten Buchungen der angegebenen Steuerjahre (für Übersicht und Ampeln). */
export async function ladeBuchungenJahre(db: Db, jahre: readonly number[]): Promise<Buchung[]> {
  if (jahre.length === 0) return [];
  const zeilen = await lese(
    () =>
      db.getAllAsync<BuchungZeile>(
        `SELECT buchung.*, ${BELEG_ANZAHL} FROM buchung WHERE steuerjahr IN (${jahre.map(() => '?').join(', ')}) AND geloescht_am IS NULL ORDER BY datum DESC, erstellt_am DESC`,
        [...jahre],
      ),
    'Die Einträge konnten nicht geladen werden.',
  );
  return zeilen.map(zuBuchung);
}

export async function ladeBuchung(db: Db, id: string): Promise<Buchung | null> {
  const z = await lese(
    () => db.getFirstAsync<BuchungZeile>(`SELECT buchung.*, ${BELEG_ANZAHL} FROM buchung WHERE id = ?`, [id]),
    'Der Eintrag konnte nicht geladen werden.',
  );
  return z ? zuBuchung(z) : null;
}

export async function ladePapierkorb(db: Db): Promise<Buchung[]> {
  const zeilen = await lese(
    () => db.getAllAsync<BuchungZeile>(`SELECT buchung.*, ${BELEG_ANZAHL} FROM buchung WHERE geloescht_am IS NOT NULL ORDER BY geloescht_am DESC`, []),
    'Der Papierkorb konnte nicht geladen werden.',
  );
  return zeilen.map(zuBuchung);
}

export async function pruefeOderWirf(db: Db, e: BuchungEingabe, h: Haushalt) {
  const objekte = e.einkunftsart === 'vuv' ? await ladeObjekte(db, true) : [];
  const f = pruefeBuchung(e, h, objekte);
  if (hatFehler(f)) {
    throw new SpeicherFehler(`Bitte die Eingaben prüfen: ${Object.values(f).join(' ')}`);
  }
}

/** Legt eine Buchung an und verknüpft optional Belege, alles in einer Transaktion. */
export async function legeBuchungAn(u: Umgebung, e: BuchungEingabe, h: Haushalt, belegIds: readonly string[] = []): Promise<string> {
  return exklusiv(u.db, async () => {
    await pruefeOderWirf(u.db, e, h);
    let id = '';
    try {
      await u.db.withTransactionAsync(async () => {
        id = await fuegeBuchungEin(u, e);
        await verknuepfeBelege(u.db, id, belegIds);
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Der Eintrag konnte nicht gespeichert werden.', err);
    }
    return id;
  });
}

/** Änderung der Beleg-Verknüpfungen: nur die Differenz, damit fremde Verknüpfungen unberührt bleiben. */
export interface BelegAenderung {
  dazu: readonly string[];
  weg: readonly string[];
}

/**
 * Verknüpft Belege mit einer Buchung (innerhalb einer Transaktion aufrufen). Nur Belege, die nicht
 * im Papierkorb liegen; schon vorhandene Verknüpfungen bleiben, wie sie sind.
 */
export async function verknuepfeBelege(db: Db, buchungId: string, belegIds: readonly string[]): Promise<void> {
  for (const b of belegIds) {
    const r = await db.runAsync(
      'INSERT OR IGNORE INTO buchung_beleg (buchung_id, beleg_id) SELECT ?, id FROM beleg WHERE id = ? AND geloescht_am IS NULL',
      [buchungId, b],
    );
    if (r.changes === 0) {
      const da = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM buchung_beleg WHERE buchung_id = ? AND beleg_id = ?', [buchungId, b]);
      if (!da || da.n === 0) throw new SpeicherFehler('Ein Beleg wurde nicht gefunden oder liegt im Papierkorb. Bitte erneut auswählen.');
    }
  }
}

async function aendereBelege(db: Db, buchungId: string, a: BelegAenderung): Promise<void> {
  for (const b of a.weg) await db.runAsync('DELETE FROM buchung_beleg WHERE buchung_id = ? AND beleg_id = ?', [buchungId, b]);
  await verknuepfeBelege(db, buchungId, a.dazu.filter((b) => !a.weg.includes(b)));
}

/** Spalten bewirtung_kreis, bewirtung_anlass, bewirtung_teilnehmer. */
function bewirtungWerte(e: BuchungEingabe): Parameter[] {
  const w = e.bewirtung;
  return w ? [w.kreis, w.anlass.trim(), w.teilnehmer.trim()] : [null, null, null];
}

/** „Jährlich üblich“ gilt nur für Erhaltungsaufwand bei Vermietung (15-%-Prüfung). */
function nurErhaltung(e: BuchungEingabe): boolean {
  return !!e.jaehrlichUeblich && e.einkunftsart === 'vuv' && e.kategorie === 'erhaltung';
}

/** Schreibt eine bereits geprüfte Eingabe. `serieId` nur für Buchungen aus einer Serie. */
export async function fuegeBuchungEin(
  u: Umgebung,
  e: BuchungEingabe,
  serieId?: string,
  herkunft?: { rechner: NonNullable<Buchung['rechner']>; wirtschaftsgutId?: string },
): Promise<string> {
  const id = u.neueId();
  const jetzt = u.jetzt();
  await schreibe(
    u.db,
    `INSERT INTO buchung (id, einkunftsart, person, objekt_id, typ, datum, steuerjahr, kategorie, betrag_cent, anteil_prozent,
       steuerfrei, zu_freibetrag, jaehrlich_ueblich, rechner, wirtschaftsgut_id, serie_id, beschreibung, beleg_verweis, erstellt_am, geaendert_am,
       arbeitskosten_cent, kind_id, bewirtung_kreis, bewirtung_anlass, bewirtung_teilnehmer)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      e.einkunftsart,
      e.person,
      e.objektId ?? null,
      e.typ,
      e.datum,
      e.steuerjahr,
      e.kategorie,
      e.betragCent,
      e.anteilProzent,
      e.steuerfrei ? 1 : 0,
      e.zuFreibetrag ?? null,
      nurErhaltung(e) ? 1 : 0,
      herkunft?.rechner ?? null,
      herkunft?.wirtschaftsgutId ?? null,
      serieId ?? null,
      e.beschreibung.trim(),
      e.belegVerweis.trim(),
      jetzt,
      jetzt,
      e.arbeitskostenCent ?? null,
      e.kindId ?? null,
      ...bewirtungWerte(e),
    ],
    1,
    'Der Eintrag konnte nicht gespeichert werden.',
  );
  return id;
}

/** Ändert eine vorhandene, nicht gelöschte Buchung. */
/** Text für automatisch erzeugte Einträge: wo man sie ändert. */
export function rechnerHerkunft(r: string): string {
  return r.startsWith('wochenmuster') ? 'dem Wochenmuster (Arbeitnehmer → Pendler/Homeoffice)' : 'dem Rechner „AfA erzeugen“ (Anlagenverzeichnis bzw. Kaufdaten des Objekts)';
}

/** Ändert eine Buchung. `belegIds` (falls angegeben) ersetzt die Beleg-Verknüpfungen. */
export async function aendereBuchung(u: Umgebung, id: string, e: BuchungEingabe, h: Haushalt, belege?: BelegAenderung): Promise<void> {
  return exklusiv(u.db, async () => {
    const herkunft = await lese(
      () => u.db.getFirstAsync<{ rechner: string | null }>('SELECT rechner FROM buchung WHERE id = ?', [id]),
      'Der Eintrag konnte nicht geprüft werden.',
    );
    if (herkunft?.rechner) {
      throw new SpeicherFehler(`Dieser Eintrag stammt aus ${rechnerHerkunft(herkunft.rechner)} und wird dort berechnet. Ändere ihn dort; hier kannst du nur Belege anhängen oder lösen.`);
    }
    await pruefeOderWirf(u.db, e, h);
    const konflikt = await lese(
      () =>
        u.db.getFirstAsync<{ n: number }>(
          `SELECT COUNT(*) AS n FROM buchung b JOIN buchung ich ON ich.id = ? AND ich.serie_id IS NOT NULL
           WHERE b.serie_id = ich.serie_id AND b.datum = ? AND b.id <> ich.id`,
          [id, e.datum],
        ),
      'Der Eintrag konnte nicht geprüft werden.',
    );
    if ((konflikt?.n ?? 0) > 0) {
      throw new SpeicherFehler('An diesem Datum gibt es schon einen Eintrag derselben Serie (auch im Papierkorb). Bitte ein anderes Datum wählen.');
    }
    try {
      await u.db.withTransactionAsync(async () => {
        await schreibe(
          u.db,
          `UPDATE buchung SET einkunftsart = ?, person = ?, objekt_id = ?, typ = ?, datum = ?, steuerjahr = ?, kategorie = ?,
             betrag_cent = ?, anteil_prozent = ?, steuerfrei = ?, zu_freibetrag = ?, jaehrlich_ueblich = ?, beschreibung = ?, beleg_verweis = ?, geaendert_am = ?,
             arbeitskosten_cent = ?, kind_id = ?, bewirtung_kreis = ?, bewirtung_anlass = ?, bewirtung_teilnehmer = ?
           WHERE id = ? AND geloescht_am IS NULL`,
          [
            e.einkunftsart,
            e.person,
            e.objektId ?? null,
            e.typ,
            e.datum,
            e.steuerjahr,
            e.kategorie,
            e.betragCent,
            e.anteilProzent,
            e.steuerfrei ? 1 : 0,
            e.zuFreibetrag ?? null,
            nurErhaltung(e) ? 1 : 0,
            e.beschreibung.trim(),
            e.belegVerweis.trim(),
            u.jetzt(),
            e.arbeitskostenCent ?? null,
            e.kindId ?? null,
            ...bewirtungWerte(e),
            id,
          ],
          1,
          'Die Änderung konnte nicht gespeichert werden. Wurde der Eintrag inzwischen gelöscht?',
        );
        if (belege) await aendereBelege(u.db, id, belege);
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Die Änderung konnte nicht gespeichert werden.', err);
    }
  });
}

/** Nur die Belege eines Eintrags ändern (z. B. bei automatisch erzeugten Einträgen). */
export async function aendereNurBelege(u: Umgebung, id: string, belege: BelegAenderung): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        await schreibe(u.db, 'UPDATE buchung SET geaendert_am = ? WHERE id = ? AND geloescht_am IS NULL', [u.jetzt(), id], 1, 'Der Eintrag wurde nicht gefunden. Wurde er inzwischen gelöscht?');
        await aendereBelege(u.db, id, belege);
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Die Belege konnten nicht gespeichert werden.', err);
    }
  });
}

/**
 * Legt eine Buchung in den Papierkorb. Mit `mitBelegen` wandern auch ihre Belege in den
 * Papierkorb, aber nur solche, die an keinem anderen (nicht gelöschten) Eintrag hängen.
 */
export async function inPapierkorb(u: Umgebung, id: string, mitBelegen = false): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        const jetzt = u.jetzt();
        await schreibe(
          u.db,
          'UPDATE buchung SET geloescht_am = ?, geaendert_am = ? WHERE id = ? AND geloescht_am IS NULL',
          [jetzt, jetzt, id],
          1,
          'Der Eintrag konnte nicht in den Papierkorb gelegt werden.',
        );
        if (mitBelegen) {
          await u.db.runAsync(
            `UPDATE beleg SET geloescht_am = ?, geaendert_am = ?
             WHERE geloescht_am IS NULL AND id IN (SELECT beleg_id FROM buchung_beleg WHERE buchung_id = ?)
               AND NOT EXISTS (SELECT 1 FROM buchung_beleg bb JOIN buchung b ON b.id = bb.buchung_id
                               WHERE bb.beleg_id = beleg.id AND b.id <> ? AND b.geloescht_am IS NULL)`,
            [jetzt, jetzt, id, id],
          );
        }
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Der Eintrag konnte nicht in den Papierkorb gelegt werden.', err);
    }
  });
}

/**
 * Holt eine Buchung aus dem Papierkorb. Belege, die mit ihr zusammen gelöscht wurden
 * (gleicher Zeitpunkt, „mit Belegen“), kommen mit zurück.
 */
export async function ausPapierkorbHolen(u: Umgebung, id: string): Promise<void> {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(async () => {
        const b = await u.db.getFirstAsync<{ geloescht_am: string | null; rechner: string | null; wirtschaftsgut_id: string | null }>(
          'SELECT geloescht_am, rechner, wirtschaftsgut_id FROM buchung WHERE id = ?',
          [id],
        );
        if (b?.rechner === 'afa_anlage' && !b.wirtschaftsgut_id) {
          throw new SpeicherFehler('Das Wirtschaftsgut zu dieser AfA wurde gelöscht. Lege es im Anlagenverzeichnis neu an; die App erzeugt die AfA dann wieder.');
        }
        if (b?.rechner) {
          const doppelt = await u.db.getFirstAsync<{ n: number }>(
            `SELECT COUNT(*) AS n FROM buchung a JOIN buchung ich ON ich.id = ?
             WHERE a.id <> ich.id AND a.geloescht_am IS NULL AND a.rechner = ich.rechner AND a.steuerjahr = ich.steuerjahr
               AND IFNULL(a.objekt_id, IFNULL(a.wirtschaftsgut_id, a.person)) = IFNULL(ich.objekt_id, IFNULL(ich.wirtschaftsgut_id, ich.person))`,
            [id],
          );
          if ((doppelt?.n ?? 0) > 0) {
            throw new SpeicherFehler(
              `Für dieses Jahr gibt es schon einen neueren automatisch erzeugten Eintrag aus ${rechnerHerkunft(b.rechner)}. Der alte Eintrag bleibt im Papierkorb, damit nichts doppelt zählt.`,
            );
          }
        }
        const jetzt = u.jetzt();
        await schreibe(
          u.db,
          'UPDATE buchung SET geloescht_am = NULL, geaendert_am = ? WHERE id = ? AND geloescht_am IS NOT NULL',
          [jetzt, id],
          1,
          'Der Eintrag konnte nicht wiederhergestellt werden.',
        );
        if (b?.geloescht_am) {
          await u.db.runAsync(
            `UPDATE beleg SET geloescht_am = NULL, geaendert_am = ?
             WHERE geloescht_am = ? AND id IN (SELECT beleg_id FROM buchung_beleg WHERE buchung_id = ?)`,
            [jetzt, b.geloescht_am, id],
          );
        }
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Der Eintrag konnte nicht wiederhergestellt werden.', err);
    }
  });
}

/**
 * Endgültig löschen: nur für Einträge, die schon im Papierkorb liegen. Die Aufbewahrungsfrist
 * des Eintrags wird vorher an seinen Belegen vermerkt (auch an Belegen im Papierkorb),
 * damit beim späteren Löschen eines Belegs weiter gewarnt wird.
 */
export async function endgueltigLoeschen(db: Db, id: string): Promise<void> {
  return exklusiv(db, async () => {
    try {
      await db.withTransactionAsync(async () => {
        const b = await db.getFirstAsync<{ einkunftsart: Einkunftsart; datum: string }>(
          'SELECT einkunftsart, datum FROM buchung WHERE id = ? AND geloescht_am IS NOT NULL',
          [id],
        );
        const bis = b ? aufbewahrung(b).bis : undefined;
        if (bis) {
          await db.runAsync(
            `UPDATE beleg SET aufbewahren_bis = ? WHERE id IN (SELECT beleg_id FROM buchung_beleg WHERE buchung_id = ?)
               AND (aufbewahren_bis IS NULL OR aufbewahren_bis < ?)`,
            [bis, id, bis],
          );
        }
        await schreibe(db, 'DELETE FROM buchung WHERE id = ? AND geloescht_am IS NOT NULL', [id], 1, 'Der Eintrag konnte nicht endgültig gelöscht werden.');
      });
    } catch (err) {
      if (err instanceof SpeicherFehler) throw err;
      throw new SpeicherFehler('Der Eintrag konnte nicht endgültig gelöscht werden.', err);
    }
  });
}

/** Vorlage für „Duplizieren“: alle Felder des Originals, wird erst beim Speichern angelegt. */
export function duplikatVorlage(b: Buchung): BuchungEingabe {
  return {
    einkunftsart: b.einkunftsart,
    person: b.person,
    objektId: b.objektId,
    typ: b.typ,
    datum: b.datum,
    steuerjahr: b.steuerjahr,
    kategorie: b.kategorie,
    betragCent: b.betragCent,
    anteilProzent: b.anteilProzent,
    steuerfrei: b.steuerfrei,
    zuFreibetrag: b.zuFreibetrag,
    jaehrlichUeblich: b.jaehrlichUeblich,
    arbeitskostenCent: b.arbeitskostenCent,
    kindId: b.kindId,
    bewirtung: b.bewirtung,
    beschreibung: b.beschreibung,
    belegVerweis: b.belegVerweis,
  };
}
