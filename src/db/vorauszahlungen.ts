/**
 * ESt-, Soli- und KiSt-Vorauszahlungen je Jahr und Quartal (Wunsch Oli, SPEC 6.3).
 * Bei Zusammenveranlagung gehören sie dem Haushalt („gemeinsam“), sonst der Person.
 */
import type { Zuordnung } from '../domain/typen';
import { exklusiv, lese, schreibe } from './hilfen';
import type { Db } from './schnittstelle';
import { SpeicherFehler } from './schnittstelle';

export interface Vorauszahlung {
  jahr: number;
  quartal: 1 | 2 | 3 | 4;
  person: Zuordnung;
  estCent: number;
  soliCent: number;
  kistCent: number;
}

export async function ladeVorauszahlungen(db: Db, jahr: number): Promise<Vorauszahlung[]> {
  const zeilen = await lese(
    () =>
      db.getAllAsync<{ jahr: number; quartal: 1 | 2 | 3 | 4; person: Zuordnung; est_cent: number; soli_cent: number; kist_cent: number }>(
        'SELECT * FROM vorauszahlung WHERE jahr = ? ORDER BY person, quartal',
        [jahr],
      ),
    'Die Vorauszahlungen konnten nicht geladen werden.',
  );
  return zeilen.map((z) => ({ jahr: z.jahr, quartal: z.quartal, person: z.person, estCent: z.est_cent, soliCent: z.soli_cent, kistCent: z.kist_cent }));
}

/** Speichert die vier Quartale einer Person auf einmal (alles oder nichts). */
export async function speichereVorauszahlungen(db: Db, liste: readonly Vorauszahlung[]): Promise<void> {
  for (const v of liste) {
    for (const c of [v.estCent, v.soliCent, v.kistCent]) {
      if (!Number.isSafeInteger(c) || c < 0) throw new SpeicherFehler('Bitte nur Beträge ab 0 € eingeben.');
    }
    if (![1, 2, 3, 4].includes(v.quartal)) throw new SpeicherFehler('Ungültiges Quartal.');
  }
  return exklusiv(db, async () => {
    try {
      await db.withTransactionAsync(async () => {
        for (const v of liste) {
          await schreibe(
            db,
            `INSERT INTO vorauszahlung (jahr, quartal, person, est_cent, soli_cent, kist_cent) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(jahr, quartal, person) DO UPDATE SET est_cent = excluded.est_cent, soli_cent = excluded.soli_cent, kist_cent = excluded.kist_cent`,
            [v.jahr, v.quartal, v.person, v.estCent, v.soliCent, v.kistCent],
            1,
            'Die Vorauszahlungen konnten nicht gespeichert werden.',
          );
        }
      });
    } catch (e) {
      if (e instanceof SpeicherFehler) throw e;
      throw new SpeicherFehler('Die Vorauszahlungen konnten nicht gespeichert werden.', e);
    }
  });
}

/** Summe je Steuerart (für Übersicht und spätere Anrechnung, SPEC 6.3 Stufe 9). */
export function summeVorauszahlungen(liste: readonly Vorauszahlung[], person?: Zuordnung) {
  const l = person ? liste.filter((v) => v.person === person) : liste;
  return {
    estCent: l.reduce((s, v) => s + v.estCent, 0),
    soliCent: l.reduce((s, v) => s + v.soliCent, 0),
    kistCent: l.reduce((s, v) => s + v.kistCent, 0),
  };
}
