/** Eigentumsanteile je Zeitraum (E-32, Olis Entscheidung 21.12.2026). Erfundene Beispieldaten. */
import { eigentumAbJahr, eigentumImJahr, vuvZuordnung } from '../buchungen';
import { einkuenfteVuv } from '../vuv';
import { buchung, objekt } from './hilfen';

const nurA = [{ person: 'A' as const, anteilProzent: 10000 }];
const halb = [{ person: 'A' as const, anteilProzent: 5000 }, { person: 'B' as const, anteilProzent: 5000 }];

describe('Eigentumsanteile je Zeitraum', () => {
  it('ab 2026 50/50, vorher A allein', () => {
    const alt = objekt({ eigentum: nurA });
    const frueher = eigentumAbJahr(alt, 2026);
    expect(frueher).toEqual([{ bisJahr: 2025, eigentum: nurA }]);
    const neu = objekt({ eigentum: halb, eigentumFrueher: frueher });
    expect(eigentumImJahr(neu, 2025)).toEqual(nurA);
    expect(eigentumImJahr(neu, 2026)).toEqual(halb);
    // Buchungen laufen über „gemeinsam“, verteilt nach den Anteilen des Jahres
    expect(vuvZuordnung(neu)).toBe('gemeinsam');
    const miete = (jahr: number) => buchung({ einkunftsart: 'vuv', objektId: 'o1', typ: 'einnahme', kategorie: 'miete', person: 'gemeinsam', betragCent: 1000000, steuerjahr: jahr, datum: `${jahr}-05-01` });
    const b = [miete(2025), miete(2026)];
    expect(einkuenfteVuv([neu], b, 2025, 'A')).toBe(1000000);
    expect(einkuenfteVuv([neu], b, 2025, 'B')).toBe(0);
    expect(einkuenfteVuv([neu], b, 2026, 'A')).toBe(500000);
    expect(einkuenfteVuv([neu], b, 2026, 'B')).toBe(500000);
  });
  it('zweite Änderung: spätere Zeiträume werden ersetzt, frühere bleiben; „für alle Jahre“ löscht sie', () => {
    const o = objekt({ eigentum: halb, eigentumFrueher: [{ bisJahr: 2023, eigentum: nurA }] });
    expect(eigentumAbJahr(o, 2026)).toEqual([{ bisJahr: 2023, eigentum: nurA }, { bisJahr: 2025, eigentum: halb }]);
    expect(eigentumAbJahr(o, 2023)).toEqual([{ bisJahr: 2022, eigentum: nurA }]);
    expect(eigentumAbJahr(o, null)).toEqual([]);
  });
  it('Zuordnung bleibt bei einer Person nur, wenn sie immer Alleineigentümer war', () => {
    expect(vuvZuordnung(objekt({ eigentum: nurA, eigentumFrueher: [{ bisJahr: 2024, eigentum: nurA }] }))).toBe('A');
    expect(vuvZuordnung(objekt({ eigentum: [{ person: 'B', anteilProzent: 10000 }], eigentumFrueher: [{ bisJahr: 2024, eigentum: nurA }] }))).toBe('gemeinsam');
  });
});
