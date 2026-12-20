import { migriere } from '../migrationen';
import { SpeicherFehler } from '../schnittstelle';
import { ladeVorauszahlungen, speichereVorauszahlungen, summeVorauszahlungen } from '../vorauszahlungen';
import { neueTestDb } from './testDb';

describe('Vorauszahlungen', () => {
  it('speichern, überschreiben, summieren', async () => {
    const db = neueTestDb();
    await migriere(db);
    await speichereVorauszahlungen(db, [1, 2, 3, 4].map((q) => ({ jahr: 2026, quartal: q as 1 | 2 | 3 | 4, person: 'gemeinsam' as const, estCent: 50000, soliCent: 0, kistCent: 4500 })));
    await speichereVorauszahlungen(db, [{ jahr: 2026, quartal: 4, person: 'gemeinsam', estCent: 70000, soliCent: 0, kistCent: 6300 }]);
    const l = await ladeVorauszahlungen(db, 2026);
    expect(l).toHaveLength(4);
    expect(summeVorauszahlungen(l)).toEqual({ estCent: 220000, soliCent: 0, kistCent: 19800 });
    expect(await ladeVorauszahlungen(db, 2025)).toEqual([]);
  });
  it('negative Beträge: nichts wird gespeichert', async () => {
    const db = neueTestDb();
    await migriere(db);
    await expect(
      speichereVorauszahlungen(db, [
        { jahr: 2026, quartal: 1, person: 'A', estCent: 100, soliCent: 0, kistCent: 0 },
        { jahr: 2026, quartal: 2, person: 'A', estCent: -1, soliCent: 0, kistCent: 0 },
      ]),
    ).rejects.toThrow(SpeicherFehler);
    expect(await ladeVorauszahlungen(db, 2026)).toEqual([]);
  });
});
