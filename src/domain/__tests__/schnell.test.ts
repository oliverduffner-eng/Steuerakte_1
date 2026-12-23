import { schnellEingabe, standardAnteil } from '../schnell';
import { objekt, paar } from './hilfen';

const basis = { einkunftsart: 'arbeitnehmer' as const, typ: 'ausgabe' as const, kategorie: 'arbeitsmittel', betragCent: 4990, datum: '2026-03-14', person: 'B' as const, beschreibung: ' Maus ' };

describe('Schnellerfassung (Beleg im Mittelpunkt, 23.12.2026)', () => {
  it('Arbeitnehmer: Steuerjahr aus dem Datum, Anteil 100 %, Beschreibung ohne Leerzeichen', () => {
    const r = schnellEingabe(basis, paar, [], {});
    expect(r).toEqual({
      ok: true,
      eingabe: { einkunftsart: 'arbeitnehmer', person: 'B', objektId: undefined, typ: 'ausgabe', datum: '2026-03-14', steuerjahr: 2026, kategorie: 'arbeitsmittel', betragCent: 4990, anteilProzent: 10000, steuerfrei: false, beschreibung: 'Maus', belegVerweis: '' },
    });
  });
  it('gemerkter Anteil je Kategorie wird übernommen (z. B. 80 % beruflich)', () => {
    const r = schnellEingabe(basis, paar, [], { arbeitsmittel: 8000 });
    expect(r.ok && r.eingabe.anteilProzent).toBe(8000);
  });
  it('Vermietung: Person aus dem Eigentum, Anteil = vermieteter Anteil (60 %)', () => {
    const o = objekt({ eigentum: [{ person: 'A', anteilProzent: 5000 }, { person: 'B', anteilProzent: 5000 }], vermieteterAnteilProzent: 6000 });
    const r = schnellEingabe({ ...basis, einkunftsart: 'vuv', kategorie: 'erhaltung', objektId: 'o1' }, paar, [o], {});
    expect(r.ok && [r.eingabe.person, r.eingabe.anteilProzent, r.eingabe.objektId]).toEqual(['gemeinsam', 6000, 'o1']);
  });
  it('Vermietung ohne Objekt → Fehler', () => {
    const r = schnellEingabe({ ...basis, einkunftsart: 'vuv', kategorie: 'erhaltung' }, paar, [objekt()], {});
    expect(r.ok).toBe(false);
    expect(!r.ok && r.fehler).toContain('Bitte ein Objekt wählen.');
  });
  it('fehlender Betrag und Datum → zwei Meldungen; Kinderbetreuung braucht Details', () => {
    const r = schnellEingabe({ ...basis, betragCent: null, datum: null }, paar, [], {});
    expect(!r.ok && r.fehler).toHaveLength(2);
    const k = schnellEingabe({ ...basis, einkunftsart: 'privat', kategorie: 'kinderbetreuung' }, paar, [], {});
    expect(!k.ok && k.brauchtDetails).toBe(true);
  });
  it('falscher Typ der Kategorie (Miete als Ausgabe) → Fehler', () => {
    const r = schnellEingabe({ ...basis, einkunftsart: 'vuv', kategorie: 'miete', objektId: 'o1' }, paar, [objekt()], {});
    expect(r.ok).toBe(false);
  });
  it('Vermietung Einnahme: 100 %, Person aus dem Eigentum (nur A)', () => {
    const o = objekt({ eigentum: [{ person: 'A', anteilProzent: 10000 }], vermieteterAnteilProzent: 5000 });
    const r = schnellEingabe({ ...basis, einkunftsart: 'vuv', typ: 'einnahme', kategorie: 'miete', objektId: 'o1', betragCent: 85000 }, paar, [o], {});
    expect(r.ok && [r.eingabe.person, r.eingabe.anteilProzent, r.eingabe.typ]).toEqual(['A', 10000, 'einnahme']);
  });
  it('Steuerjahr folgt dem Datum (Beleg vom 31.12.2025 → 2025)', () => {
    const r = schnellEingabe({ ...basis, datum: '2025-12-31' }, paar, [], {});
    expect(r.ok && r.eingabe.steuerjahr).toBe(2025);
  });
  it('Privat mit Person „gemeinsam“ bleibt gemeinsam', () => {
    const r = schnellEingabe({ ...basis, einkunftsart: 'privat', kategorie: 'spende', person: 'gemeinsam' }, paar, [], {});
    expect(r.ok && r.eingabe.person).toBe('gemeinsam');
  });
  it('Einnahme immer 100 %', () => {
    expect(standardAnteil('vuv', 'einnahme', 'miete', objekt({ vermieteterAnteilProzent: 5000 }), {})).toBe(10000);
  });
});
