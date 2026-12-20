import {
  filtereBuchungen,
  hatFehler,
  pruefeBuchung,
  sortiereBuchungen,
  summenJeKategorie,
  summeWirksam,
  wirksamerBetragCent,
} from '../buchungen';
import type { Buchung, BuchungEingabe, Haushalt } from '../typen';

const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'BY',
  personen: [
    { id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false },
    { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: true },
  ],
};
const allein: Haushalt = { ...paar, veranlagung: 'einzel', personen: [paar.personen[0]] };

const eingabe = (x: Partial<BuchungEingabe> = {}): BuchungEingabe => ({
  einkunftsart: 'arbeitnehmer',
  person: 'A',
  typ: 'ausgabe',
  datum: '2026-03-05',
  steuerjahr: 2026,
  kategorie: 'arbeitsmittel',
  betragCent: 12999,
  anteilProzent: 10000,
  steuerfrei: false,
  beschreibung: 'Beispiel: Bürostuhl',
  belegVerweis: '',
  ...x,
});

let zaehler = 0;
const buchung = (x: Partial<Buchung> = {}): Buchung => ({
  ...eingabe(),
  id: `id${++zaehler}`,
  erstelltAm: `2026-01-01T00:00:${String(zaehler).padStart(2, '0')}Z`,
  geaendertAm: '2026-01-01T00:00:00Z',
  ...x,
});

describe('pruefeBuchung', () => {
  it('gültige Eingabe', () => expect(pruefeBuchung(eingabe(), paar)).toEqual({}));

  it('Person B gibt es bei einer Person nicht', () => {
    expect(pruefeBuchung(eingabe({ person: 'B' }), allein).person).toBeDefined();
  });
  it('„gemeinsam“ nur bei Zusammenveranlagung und nie für Werbungskosten', () => {
    expect(pruefeBuchung(eingabe({ person: 'gemeinsam' }), allein).person).toMatch(/Zusammenveranlagung/);
    expect(pruefeBuchung(eingabe({ person: 'gemeinsam' }), paar).person).toMatch(/einer Person/);
  });
  it('Datum, Jahr, Kategorie, Betrag, Anteil', () => {
    const f = pruefeBuchung(
      eingabe({ datum: '2026-02-30', steuerjahr: 2022, kategorie: 'gibtsnicht', betragCent: 0, anteilProzent: 0 }),
      paar,
    );
    expect(Object.keys(f).sort()).toEqual(['anteilProzent', 'betragCent', 'datum', 'kategorie', 'steuerjahr']);
    expect(hatFehler(f)).toBe(true);
  });
  it('AfA nur automatisch', () => {
    expect(pruefeBuchung(eingabe({ kategorie: 'afa' }), paar).kategorie).toMatch(/automatisch/);
  });
  it('Kategorie muss zum Typ passen', () => {
    expect(pruefeBuchung(eingabe({ typ: 'einnahme' }), paar).kategorie).toBeDefined();
  });
  it('Betrag als Kommazahl wird abgelehnt', () => {
    expect(pruefeBuchung(eingabe({ betragCent: 12.5 }), paar).betragCent).toBeDefined();
  });
  it('Steuerjahr darf vom Datum abweichen (10-Tage-Regel)', () => {
    expect(pruefeBuchung(eingabe({ datum: '2027-01-05', steuerjahr: 2026 }), paar)).toEqual({});
  });
  it('Texte höchstens 500 Zeichen', () => {
    expect(pruefeBuchung(eingabe({ beschreibung: 'x'.repeat(501) }), paar).beschreibung).toBeDefined();
  });
});

describe('Summen', () => {
  it('Anteil und Minderung durch Arbeitgeber-Erstattung', () => {
    const liste = [
      buchung({ kategorie: 'arbeitsmittel', betragCent: 100000, anteilProzent: 5000 }), // 500,00
      buchung({ kategorie: 'fortbildung', betragCent: 45050 }), // 450,50
      buchung({ kategorie: 'arbeitgeber_erstattung', betragCent: 20000 }), // −200,00
      buchung({ kategorie: 'telefon', betragCent: 4999, anteilProzent: 2000 }), // 10,00
    ];
    expect(wirksamerBetragCent(liste[2])).toBe(-20000);
    expect(summeWirksam(liste)).toBe(50000 + 45050 - 20000 + 1000);
    expect(summenJeKategorie(liste)).toEqual([
      { kategorie: 'arbeitsmittel', summeCent: 50000 },
      { kategorie: 'fortbildung', summeCent: 45050 },
      { kategorie: 'telefon', summeCent: 1000 },
      { kategorie: 'arbeitgeber_erstattung', summeCent: -20000 },
    ]);
  });
  it('Summe der Einzelwerte = Summe (Rundung je Eintrag)', () => {
    const liste = [buchung({ betragCent: 1, anteilProzent: 5000 }), buchung({ betragCent: 1, anteilProzent: 5000 })];
    // je 0,5 Cent → je 1 Cent kaufmännisch gerundet
    expect(summeWirksam(liste)).toBe(2);
  });
  it('leere Liste', () => expect(summeWirksam([])).toBe(0));
});

describe('Filter und Sortierung', () => {
  const liste = [
    buchung({ person: 'A', kategorie: 'fortbildung', beschreibung: 'Excel-Kurs', datum: '2026-02-01' }),
    buchung({ person: 'B', kategorie: 'arbeitsmittel', beschreibung: 'Laptop', datum: '2026-05-01' }),
    buchung({ person: 'B', kategorie: 'arbeitsmittel', beschreibung: 'Maus', geloeschtAm: '2026-06-01T00:00:00Z' }),
    buchung({ person: 'A', steuerjahr: 2025, datum: '2025-12-01', beschreibung: 'Vorjahr' }),
    buchung({ person: 'A', kategorie: 'konto', beschreibung: '', belegVerweis: 'Ordner Bank', datum: '2026-05-01' }),
  ];
  const basis = { steuerjahr: 2026, einkunftsart: 'arbeitnehmer' as const, person: 'beide' as const };

  it('blendet Papierkorb und andere Jahre aus', () => {
    expect(filtereBuchungen(liste, basis).map((b) => b.beschreibung)).toEqual(['Excel-Kurs', 'Laptop', '']);
  });
  it('Person', () => {
    expect(filtereBuchungen(liste, { ...basis, person: 'B' }).map((b) => b.beschreibung)).toEqual(['Laptop']);
  });
  it('Text sucht in Beschreibung, Verweis und Kategoriename, ohne Groß/klein', () => {
    expect(filtereBuchungen(liste, { ...basis, text: 'EXCEL' })).toHaveLength(1);
    expect(filtereBuchungen(liste, { ...basis, text: 'ordner' })).toHaveLength(1);
    expect(filtereBuchungen(liste, { ...basis, text: 'kontoführung' })).toHaveLength(1);
  });
  it('Kategorie', () => {
    expect(filtereBuchungen(liste, { ...basis, kategorie: 'arbeitsmittel' })).toHaveLength(1);
  });
  it('sortiert neueste zuerst, bei gleichem Datum zuletzt angelegte zuerst', () => {
    const s = sortiereBuchungen(filtereBuchungen(liste, basis));
    expect(s.map((b) => b.beschreibung)).toEqual(['', 'Laptop', 'Excel-Kurs']);
  });
});
