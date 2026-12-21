/**
 * Modul V (SPEC 5.4, 5.5) und besondere Lohnfälle (SPEC 5.1): Kinder, Jahressteuerbescheinigungen,
 * Lohnfälle, persönliche Angaben je Jahr. Dazu das Laden aller Daten für die Steuerberechnung.
 */
import type { Steuerdaten } from '../domain/berechnung/steuer';
import type { BesondererLohnfall, Kapitalertrag, Kind, LohnfallArt, PersonAngaben, PersonId, Zuordnung } from '../domain/typen';
import { LEERE_ANGABEN } from '../domain/typen';
import { exklusiv, lese, schreibe } from './hilfen';
import { ladeLohnsteuerbescheinigungen } from './lohnsteuer';
import { ladeObjekte } from './objekte';
import { ladeBuchungenJahre, type Umgebung } from './repository';
import { SpeicherFehler, type Db } from './schnittstelle';
import { ladeVorauszahlungen } from './vorauszahlungen';

const istDatum = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const istCent = (n: number, negativErlaubt = false) => Number.isSafeInteger(n) && (negativErlaubt || n >= 0);

async function transaktion(u: Umgebung, meldung: string, fn: () => Promise<void>) {
  return exklusiv(u.db, async () => {
    try {
      await u.db.withTransactionAsync(fn);
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler(meldung, e);
    }
  });
}

/* ---------- Kinder ---------- */

export async function ladeKinder(db: Db): Promise<Kind[]> {
  const kinder = await lese(
    () => db.getAllAsync<{ id: string; name: string; geburtsdatum: string; zuordnung: Zuordnung }>('SELECT id, name, geburtsdatum, zuordnung FROM kind ORDER BY geburtsdatum', []),
    'Die Kinder konnten nicht geladen werden.',
  );
  const jahre = await lese(() => db.getAllAsync<{ kind_id: string; jahr: number; monate: number }>('SELECT kind_id, jahr, monate FROM kind_jahr', []), 'Die Kinder konnten nicht geladen werden.');
  return kinder.map((k) => ({
    ...k,
    kindergeldMonate: Object.fromEntries(jahre.filter((j) => j.kind_id === k.id).map((j) => [j.jahr, j.monate])),
  }));
}

export function pruefeKind(k: Omit<Kind, 'id'>): string | null {
  if (!k.name.trim()) return 'Bitte einen Namen eingeben.';
  if (!istDatum(k.geburtsdatum)) return 'Bitte ein gültiges Geburtsdatum eingeben.';
  for (const m of Object.values(k.kindergeldMonate)) if (!Number.isInteger(m) || m < 0 || m > 12) return 'Monate mit Kindergeld: 0 bis 12.';
  return null;
}

export async function speichereKind(u: Umgebung, k: Omit<Kind, 'id'> & { id?: string }): Promise<string> {
  const f = pruefeKind(k);
  if (f) throw new SpeicherFehler(f);
  const id = k.id ?? u.neueId();
  await transaktion(u, 'Das Kind konnte nicht gespeichert werden.', async () => {
    const jetzt = u.jetzt();
    if (k.id) {
      await schreibe(u.db, 'UPDATE kind SET name = ?, geburtsdatum = ?, zuordnung = ?, geaendert_am = ? WHERE id = ?', [k.name.trim(), k.geburtsdatum, k.zuordnung, jetzt, id], 1, 'Das Kind konnte nicht gespeichert werden.');
    } else {
      await schreibe(u.db, 'INSERT INTO kind (id, name, geburtsdatum, zuordnung, erstellt_am, geaendert_am) VALUES (?, ?, ?, ?, ?, ?)', [id, k.name.trim(), k.geburtsdatum, k.zuordnung, jetzt, jetzt], 1, 'Das Kind konnte nicht gespeichert werden.');
    }
    for (const [jahr, monate] of Object.entries(k.kindergeldMonate)) {
      await schreibe(
        u.db,
        'INSERT INTO kind_jahr (kind_id, jahr, monate) VALUES (?, ?, ?) ON CONFLICT(kind_id, jahr) DO UPDATE SET monate = excluded.monate',
        [id, Number(jahr), monate],
        1,
        'Die Monate mit Kindergeld konnten nicht gespeichert werden.',
      );
    }
  });
  return id;
}

/** Löschen nur, wenn kein Eintrag (auch im Papierkorb) oder keine Serie auf das Kind verweist. */
export async function loescheKind(u: Umgebung, id: string): Promise<void> {
  await transaktion(u, 'Das Kind konnte nicht gelöscht werden.', async () => {
    const n = await u.db.getFirstAsync<{ n: number }>('SELECT (SELECT COUNT(*) FROM buchung WHERE kind_id = ?) + (SELECT COUNT(*) FROM serie WHERE kind_id = ?) AS n', [id, id]);
    if ((n?.n ?? 0) > 0) throw new SpeicherFehler('Zu diesem Kind gibt es noch Einträge (auch im Papierkorb) oder Serien. Ändere oder lösche diese zuerst.');
    await u.db.runAsync('DELETE FROM kind_jahr WHERE kind_id = ?', [id]);
    await schreibe(u.db, 'DELETE FROM kind WHERE id = ?', [id], 1, 'Das Kind konnte nicht gelöscht werden.');
  });
}

/* ---------- Kapitalerträge ---------- */

interface KapZeile {
  id: string; person: Zuordnung; jahr: number; bank: string; ertraege_cent: number; aktiengewinne_cent: number; aktienverluste_cent: number;
  sonstige_verluste_cent: number; kapest_cent: number; soli_cent: number; kist_cent: number; quellensteuer_cent: number; sparer_genutzt_cent: number;
}

export async function ladeKapitalertraege(db: Db, jahr: number): Promise<Kapitalertrag[]> {
  const z = await lese(() => db.getAllAsync<KapZeile>('SELECT * FROM kapitalertrag WHERE jahr = ? ORDER BY person, bank', [jahr]), 'Die Kapitalerträge konnten nicht geladen werden.');
  return z.map((x) => ({
    id: x.id, person: x.person, jahr: x.jahr, bank: x.bank, ertraegeCent: x.ertraege_cent, aktiengewinneCent: x.aktiengewinne_cent,
    aktienverlusteCent: x.aktienverluste_cent, sonstigeVerlusteCent: x.sonstige_verluste_cent, kapestCent: x.kapest_cent, soliCent: x.soli_cent,
    kistCent: x.kist_cent, quellensteuerCent: x.quellensteuer_cent, sparerGenutztCent: x.sparer_genutzt_cent,
  }));
}

export function pruefeKapitalertrag(k: Omit<Kapitalertrag, 'id'>): string | null {
  if (!k.bank.trim()) return 'Bitte die Bank bzw. den Broker eingeben.';
  if (!istCent(k.ertraegeCent, true)) return 'Bitte die Kapitalerträge prüfen.';
  for (const c of [k.aktiengewinneCent, k.aktienverlusteCent, k.sonstigeVerlusteCent, k.kapestCent, k.soliCent, k.kistCent, k.quellensteuerCent, k.sparerGenutztCent]) {
    if (!istCent(c)) return 'Bitte nur Beträge ab 0 € eingeben.';
  }
  if (k.aktiengewinneCent > Math.max(0, k.ertraegeCent)) return 'Die Aktiengewinne sind in den Kapitalerträgen enthalten und können nicht höher sein.';
  return null;
}

export async function speichereKapitalertrag(u: Umgebung, k: Omit<Kapitalertrag, 'id'> & { id?: string }): Promise<string> {
  const f = pruefeKapitalertrag(k);
  if (f) throw new SpeicherFehler(f);
  const id = k.id ?? u.neueId();
  const werte = [k.person, k.jahr, k.bank.trim(), k.ertraegeCent, k.aktiengewinneCent, k.aktienverlusteCent, k.sonstigeVerlusteCent, k.kapestCent, k.soliCent, k.kistCent, k.quellensteuerCent, k.sparerGenutztCent];
  await transaktion(u, 'Die Jahressteuerbescheinigung konnte nicht gespeichert werden.', async () => {
    const jetzt = u.jetzt();
    if (k.id) {
      await schreibe(
        u.db,
        `UPDATE kapitalertrag SET person = ?, jahr = ?, bank = ?, ertraege_cent = ?, aktiengewinne_cent = ?, aktienverluste_cent = ?, sonstige_verluste_cent = ?,
           kapest_cent = ?, soli_cent = ?, kist_cent = ?, quellensteuer_cent = ?, sparer_genutzt_cent = ?, geaendert_am = ? WHERE id = ?`,
        [...werte, jetzt, id],
        1,
        'Die Jahressteuerbescheinigung konnte nicht gespeichert werden.',
      );
    } else {
      await schreibe(
        u.db,
        `INSERT INTO kapitalertrag (person, jahr, bank, ertraege_cent, aktiengewinne_cent, aktienverluste_cent, sonstige_verluste_cent, kapest_cent, soli_cent, kist_cent,
           quellensteuer_cent, sparer_genutzt_cent, id, erstellt_am, geaendert_am) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...werte, id, jetzt, jetzt],
        1,
        'Die Jahressteuerbescheinigung konnte nicht gespeichert werden.',
      );
    }
  });
  return id;
}

export async function loescheKapitalertrag(u: Umgebung, id: string): Promise<void> {
  await transaktion(u, 'Die Jahressteuerbescheinigung konnte nicht gelöscht werden.', async () => {
    await schreibe(u.db, 'DELETE FROM kapitalertrag WHERE id = ?', [id], 1, 'Die Jahressteuerbescheinigung konnte nicht gelöscht werden.');
  });
}

/* ---------- Besondere Lohnfälle ---------- */

export const LOHNFALL_ARTEN: readonly { id: LohnfallArt; titel: string; hinweis: string }[] = [
  { id: 'abfindung', titel: 'Abfindung / Entschädigung', hinweis: 'Nur, wenn sie nicht schon in Zeile 10 der Lohnsteuerbescheinigung steht. Ermäßigt besteuert (Fünftelregelung, § 34 EStG).' },
  { id: 'mehrjaehrig', titel: 'Arbeitslohn für mehrere Jahre', hinweis: 'Nachzahlung für mehr als ein Jahr, nicht schon in Zeile 10. Fünftelregelung.' },
  { id: 'ohne_lstb', titel: 'Arbeitslohn ohne Lohnsteuerabzug', hinweis: 'Zum Beispiel von einem ausländischen Arbeitgeber. Voll steuerpflichtig.' },
  { id: 'steuerfrei_dba', titel: 'Steuerfreier Arbeitslohn (DBA, Auslandstätigkeitserlass)', hinweis: 'Nur, wenn nicht in Zeile 16 der Bescheinigung. Erhöht den Steuersatz (Progressionsvorbehalt).' },
  { id: 'elterngeld', titel: 'Elterngeld', hinweis: 'Laut Bescheid der Elterngeldstelle. Progressionsvorbehalt.' },
  { id: 'krankengeld', titel: 'Krankengeld', hinweis: 'Laut Bescheinigung der Krankenkasse. Progressionsvorbehalt.' },
  { id: 'alg1', titel: 'Arbeitslosengeld I', hinweis: 'Laut Bescheinigung der Agentur für Arbeit. Progressionsvorbehalt.' },
  { id: 'kurzarbeitergeld', titel: 'Kurzarbeitergeld', hinweis: 'Nur, wenn nicht schon in Zeile 15 der Lohnsteuerbescheinigung. Progressionsvorbehalt.' },
  { id: 'lohnersatz_sonstiges', titel: 'Sonstige Lohnersatzleistung', hinweis: 'Zum Beispiel Mutterschaftsgeld, Insolvenzgeld. Progressionsvorbehalt.' },
];

export async function ladeLohnfaelle(db: Db, jahr: number): Promise<BesondererLohnfall[]> {
  const z = await lese(
    () => db.getAllAsync<{ id: string; person: PersonId; jahr: number; art: LohnfallArt; betrag_cent: number; beschreibung: string }>('SELECT * FROM lohnfall WHERE jahr = ? ORDER BY person, art', [jahr]),
    'Die besonderen Lohnfälle konnten nicht geladen werden.',
  );
  return z.map((x) => ({ id: x.id, person: x.person, jahr: x.jahr, art: x.art, betragCent: x.betrag_cent, beschreibung: x.beschreibung }));
}

export async function speichereLohnfall(u: Umgebung, l: Omit<BesondererLohnfall, 'id'> & { id?: string }): Promise<string> {
  if (!LOHNFALL_ARTEN.some((a) => a.id === l.art)) throw new SpeicherFehler('Bitte eine Art wählen.');
  if (!istCent(l.betragCent) || l.betragCent <= 0) throw new SpeicherFehler('Bitte einen Betrag größer als 0 eingeben.');
  const id = l.id ?? u.neueId();
  await transaktion(u, 'Der Lohnfall konnte nicht gespeichert werden.', async () => {
    const jetzt = u.jetzt();
    if (l.id) {
      await schreibe(u.db, 'UPDATE lohnfall SET person = ?, jahr = ?, art = ?, betrag_cent = ?, beschreibung = ?, geaendert_am = ? WHERE id = ?', [l.person, l.jahr, l.art, l.betragCent, l.beschreibung.trim(), jetzt, id], 1, 'Der Lohnfall konnte nicht gespeichert werden.');
    } else {
      await schreibe(u.db, 'INSERT INTO lohnfall (id, person, jahr, art, betrag_cent, beschreibung, erstellt_am, geaendert_am) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, l.person, l.jahr, l.art, l.betragCent, l.beschreibung.trim(), jetzt, jetzt], 1, 'Der Lohnfall konnte nicht gespeichert werden.');
    }
  });
  return id;
}

export async function loescheLohnfall(u: Umgebung, id: string): Promise<void> {
  await transaktion(u, 'Der Lohnfall konnte nicht gelöscht werden.', async () => {
    await schreibe(u.db, 'DELETE FROM lohnfall WHERE id = ?', [id], 1, 'Der Lohnfall konnte nicht gelöscht werden.');
  });
}

/* ---------- Persönliche Angaben ---------- */

interface AngabenZeile {
  person: PersonId; jahr: number; gdb: number; merkzeichen_hbl: number; merkzeichen_g: number; merkzeichen_ag: number; pflegt_pflegegrad: number;
  alleinerziehend_monate: number; krankengeld_anspruch: number; unterhalt_empfaenger_einkuenfte_cent: number; weitere_einkuenfte_cent: number;
}

export async function ladeAngaben(db: Db, jahr: number): Promise<PersonAngaben[]> {
  const z = await lese(() => db.getAllAsync<AngabenZeile>('SELECT * FROM person_angaben WHERE jahr = ?', [jahr]), 'Die Angaben konnten nicht geladen werden.');
  return z.map((x) => ({
    person: x.person, jahr: x.jahr, gdb: x.gdb, merkzeichenHBl: x.merkzeichen_hbl === 1, merkzeichenG: x.merkzeichen_g === 1, merkzeichenAG: x.merkzeichen_ag === 1,
    pflegtPflegegrad: x.pflegt_pflegegrad, alleinerziehendMonate: x.alleinerziehend_monate, krankengeldAnspruch: x.krankengeld_anspruch === 1,
    unterhaltEmpfaengerEinkuenfteCent: x.unterhalt_empfaenger_einkuenfte_cent, weitereEinkuenfteCent: x.weitere_einkuenfte_cent,
  }));
}

export function pruefeAngaben(a: PersonAngaben): string | null {
  if (!Number.isInteger(a.gdb) || a.gdb < 0 || a.gdb > 100 || (a.gdb > 0 && a.gdb < 20)) return 'Grad der Behinderung: 0 oder 20 bis 100.';
  if (!Number.isInteger(a.pflegtPflegegrad) || a.pflegtPflegegrad < 0 || a.pflegtPflegegrad > 5) return 'Pflegegrad: 0 bis 5.';
  if (!Number.isInteger(a.alleinerziehendMonate) || a.alleinerziehendMonate < 0 || a.alleinerziehendMonate > 12) return 'Monate alleinerziehend: 0 bis 12.';
  if (!istCent(a.unterhaltEmpfaengerEinkuenfteCent)) return 'Bitte die Einkünfte der unterstützten Person prüfen.';
  if (!istCent(a.weitereEinkuenfteCent, true)) return 'Bitte die weiteren Einkünfte prüfen.';
  return null;
}

export async function speichereAngaben(u: Umgebung, a: PersonAngaben): Promise<void> {
  const f = pruefeAngaben(a);
  if (f) throw new SpeicherFehler(f);
  await transaktion(u, 'Die Angaben konnten nicht gespeichert werden.', async () => {
    await schreibe(
      u.db,
      `INSERT INTO person_angaben (person, jahr, gdb, merkzeichen_hbl, merkzeichen_g, merkzeichen_ag, pflegt_pflegegrad, alleinerziehend_monate, krankengeld_anspruch,
         unterhalt_empfaenger_einkuenfte_cent, weitere_einkuenfte_cent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(person, jahr) DO UPDATE SET gdb = excluded.gdb, merkzeichen_hbl = excluded.merkzeichen_hbl, merkzeichen_g = excluded.merkzeichen_g,
         merkzeichen_ag = excluded.merkzeichen_ag, pflegt_pflegegrad = excluded.pflegt_pflegegrad, alleinerziehend_monate = excluded.alleinerziehend_monate,
         krankengeld_anspruch = excluded.krankengeld_anspruch, unterhalt_empfaenger_einkuenfte_cent = excluded.unterhalt_empfaenger_einkuenfte_cent,
         weitere_einkuenfte_cent = excluded.weitere_einkuenfte_cent`,
      [a.person, a.jahr, a.gdb, a.merkzeichenHBl ? 1 : 0, a.merkzeichenG ? 1 : 0, a.merkzeichenAG ? 1 : 0, a.pflegtPflegegrad, a.alleinerziehendMonate,
        a.krankengeldAnspruch ? 1 : 0, a.unterhaltEmpfaengerEinkuenfteCent, a.weitereEinkuenfteCent],
      1,
      'Die Angaben konnten nicht gespeichert werden.',
    );
  });
}

export function angabenOderLeer(liste: readonly PersonAngaben[], person: PersonId, jahr: number): PersonAngaben {
  return liste.find((a) => a.person === person && a.jahr === jahr) ?? LEERE_ANGABEN(person, jahr);
}

/* ---------- Alles für die Steuerberechnung ---------- */

export async function ladeSteuerdaten(db: Db, jahr: number): Promise<Steuerdaten> {
  const [buchungen, lstb, objekte, kinder, kapital, lohnfaelle, angaben, vorauszahlungen] = await Promise.all([
    ladeBuchungenJahre(db, [jahr]),
    ladeLohnsteuerbescheinigungen(db, jahr),
    ladeObjekte(db, true),
    ladeKinder(db),
    ladeKapitalertraege(db, jahr),
    ladeLohnfaelle(db, jahr),
    ladeAngaben(db, jahr),
    ladeVorauszahlungen(db, jahr),
  ]);
  return { buchungen, lstb, objekte, kinder, kapital, lohnfaelle, angaben, vorauszahlungen };
}
