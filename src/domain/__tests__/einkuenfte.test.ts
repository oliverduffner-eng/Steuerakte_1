import { einkuenfteArbeitnehmer, einkuenfteHaushalt } from '../berechnung/einkuenfte';
import type { Lohnsteuerbescheinigung } from '../typen';
import { buchung, objekt, paar } from './hilfen';

const lstb = (person: 'A' | 'B', zeilen: Record<string, number>, jahr = 2026): Lohnsteuerbescheinigung => ({
  id: `${person}${jahr}${Object.keys(zeilen).join()}`, person, jahr, arbeitgeber: 'Beispiel AG', zeilen,
});

describe('einkuenfteArbeitnehmer', () => {
  it('Werbungskosten unter Pauschbetrag: 45.000 − 1.230 = 43.770 €', () => {
    const r = einkuenfteArbeitnehmer([buchung({ betragCent: 50000 })], [lstb('A', { '3': 4500000 })], 2026, 'A');
    expect(r.einkuenfteCent).toBe(4377000);
    expect(r.vergleich.einzelnachweisLohnt).toBe(false);
  });
  it('Fahrtkostenzuschuss (Zeile 17) mindert die Pendlerpauschale', () => {
    const b = [buchung({ kategorie: 'fahrt', betragCent: 250000 }), buchung({ kategorie: 'arbeitsmittel', betragCent: 30000 })];
    const r = einkuenfteArbeitnehmer(b, [lstb('A', { '3': 4500000, '17': 40000, '18': 20000 })], 2026, 'A');
    expect(r.anrechnung.fahrtCent).toBe(60000);
    expect(r.vergleich.werbungskostenCent).toBe(220000);
    expect(r.einkuenfteCent).toBe(4280000);
  });
  it('Anrechnung höchstens bis zur Höhe der erfassten Fahrtkosten', () => {
    const b = [buchung({ kategorie: 'fahrt', betragCent: 10000 }), buchung({ kategorie: 'arbeitsmittel', betragCent: 200000 })];
    const r = einkuenfteArbeitnehmer(b, [lstb('A', { '3': 4500000, '17': 50000 })], 2026, 'A');
    expect(r.anrechnung.fahrtCent).toBe(10000);
    expect(r.vergleich.werbungskostenCent).toBe(200000);
  });
  it('Zeile 20 mindert Reisekosten, Zeile 21 doppelte Haushaltsführung', () => {
    const b = [buchung({ kategorie: 'reisekosten', betragCent: 80000 }), buchung({ kategorie: 'dhh', betragCent: 600000 })];
    const r = einkuenfteArbeitnehmer(b, [lstb('A', { '3': 4500000, '20': 30000, '21': 700000 })], 2026, 'A');
    expect(r.anrechnung).toEqual({ fahrtCent: 0, reisekostenCent: 30000, dhhCent: 600000, summeCent: 630000 });
    expect(r.vergleich.werbungskostenCent).toBe(50000);
  });
  it('Pauschbetrag höchstens bis zum Arbeitslohn (Minijob-ähnlich 800 €)', () => {
    const r = einkuenfteArbeitnehmer([], [lstb('A', { '3': 80000 })], 2026, 'A');
    expect(r.einkuenfteCent).toBe(0);
  });
  it('Werbungskosten ohne Lohn (vorweggenommen): negative Einkünfte', () => {
    const r = einkuenfteArbeitnehmer([buchung({ kategorie: 'fortbildung', betragCent: 150000 })], [], 2026, 'A');
    expect(r.einkuenfteCent).toBe(-150000);
  });
});

describe('einkuenfteHaushalt', () => {
  it('Paar mit Lohn, gemeinsamer Wohnung 50/50 und §18 bei B', () => {
    const o = objekt({ eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }] });
    const buchungen = [
      buchung({ kategorie: 'arbeitsmittel', betragCent: 200000 }),
      buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'einnahme', kategorie: 'miete', betragCent: 1000000 }),
      buchung({ einkunftsart: 'vuv', objektId: 'o1', person: 'gemeinsam', typ: 'ausgabe', kategorie: 'schuldzinsen', betragCent: 1400000 }),
      buchung({ einkunftsart: 'par18', person: 'B', typ: 'einnahme', kategorie: 'honorar', betragCent: 300000 }),
    ];
    const r = einkuenfteHaushalt({ buchungen, lstb: [lstb('A', { '3': 4000000 }), lstb('B', { '3': 3000000 })], objekte: [o] }, paar, 2026);
    const [a, b] = r.jePerson;
    expect(a.arbeitnehmer.einkuenfteCent).toBe(3800000);
    expect(a.vuvCent).toBe(-200000);
    expect(a.summeCent).toBe(3600000);
    expect(b.arbeitnehmer.einkuenfteCent).toBe(2877000);
    expect(b.vuvCent).toBe(-200000);
    expect(b.par18.gewinnCent).toBe(300000);
    expect(b.summeCent).toBe(2977000);
    expect(r.summeCent).toBe(6577000);
  });
  it('Person ohne Arbeitnehmertätigkeit: kein Pauschbetrag-Verlust', () => {
    const r = einkuenfteHaushalt({ buchungen: [], lstb: [], objekte: [] }, paar, 2026);
    expect(r.jePerson[1].hatArbeitnehmer).toBe(false);
    expect(r.summeCent).toBe(0);
  });
});
