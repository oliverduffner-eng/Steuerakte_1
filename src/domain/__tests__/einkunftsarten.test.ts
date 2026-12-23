import { einkunftsartenUebersicht } from '../berechnung/einkunftsarten';
import type { Lohnsteuerbescheinigung } from '../typen';
import { buchung, objekt, paar } from './hilfen';

// Erfundene Beispieldaten
const lstb = (person: 'A' | 'B', brutto: number): Lohnsteuerbescheinigung => ({
  id: `l${person}`,
  person,
  jahr: 2026,
  arbeitgeber: 'Beispiel GmbH',
  zeilen: { '3': brutto },
});

const o = objekt({ eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }] });
const buchungen = [
  buchung({ betragCent: 300000 }), // A: 3.000 € Werbungskosten
  buchung({ person: 'B', betragCent: 20000 }), // B: 200 € → Pauschbetrag
  buchung({ einkunftsart: 'vuv', person: 'gemeinsam', objektId: 'o1', typ: 'einnahme', kategorie: 'miete', betragCent: 1200000 }),
  buchung({ einkunftsart: 'vuv', person: 'gemeinsam', objektId: 'o1', kategorie: 'erhaltung', betragCent: 200000 }),
  buchung({ einkunftsart: 'par18', typ: 'einnahme', kategorie: 'honorar', betragCent: 500000 }),
  buchung({ einkunftsart: 'par18', kategorie: 'arbeitsmittel_18', betragCent: 100000 }),
];
const d = { buchungen, lstb: [lstb('A', 4000000), lstb('B', 3000000)], objekte: [o] };

describe('Einkünfte je Einkunftsart (E-79)', () => {
  it('beide: Arbeitslohn 70.000 €, Werbungskosten 3.000 € + 1.230 € Pauschbetrag; Vermietung 12.000 − 2.000; § 18 5.000 − 1.000', () => {
    const [an, vuv, p18] = einkunftsartenUebersicht(d, paar, 2026, 'beide', ['arbeitnehmer', 'vuv', 'par18']);
    expect([an.einnahmenCent, an.abzugCent, an.einkuenfteCent]).toEqual([7000000, 423000, 6577000]);
    expect(an.hinweis).toMatch(/Pauschbetrag/);
    expect(an.paragraf).toBe('§ 19 EStG');
    expect([vuv.einnahmenCent, vuv.abzugCent, vuv.einkuenfteCent, vuv.paragraf]).toEqual([1200000, 200000, 1000000, '§ 21 EStG']);
    expect([p18.einnahmenCent, p18.abzugCent, p18.einkuenfteCent]).toEqual([500000, 100000, 400000]);
  });
  it('nur Person A: halber Mietanteil, eigener Lohn ohne Pauschbetrag-Hinweis', () => {
    const [an, vuv] = einkunftsartenUebersicht(d, paar, 2026, 'A', ['arbeitnehmer', 'vuv']);
    expect([an.einnahmenCent, an.abzugCent, an.einkuenfteCent, an.hinweis]).toEqual([4000000, 300000, 3700000, undefined]);
    expect([vuv.einnahmenCent, vuv.einkuenfteCent]).toEqual([600000, 500000]);
  });
});
