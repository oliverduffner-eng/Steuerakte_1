import { gueltigerPersonenFilter, haushaltHatFehler, personenAuswahl, personName, pruefeHaushalt } from '../haushalt';
import type { Haushalt } from '../typen';

const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'NW',
  personen: [
    { id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: true },
    { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: false, geburtsjahr: 1990 },
  ],
};

describe('pruefeHaushalt', () => {
  it('gültig', () => expect(haushaltHatFehler(pruefeHaushalt(paar, 2026))).toBe(false));
  it('Zusammenveranlagung braucht zwei Personen', () => {
    const f = pruefeHaushalt({ ...paar, personen: [paar.personen[0]] }, 2026);
    expect(f.allgemein).toMatch(/zwei Personen/);
  });
  it('Ehegatten mit Einzelveranlagung (zwei Personen) sind erlaubt', () => {
    expect(haushaltHatFehler(pruefeHaushalt({ ...paar, veranlagung: 'einzel' }, 2026))).toBe(false);
  });
  it('Name Pflicht, Geburtsjahr plausibel, Bundesland gültig', () => {
    const f = pruefeHaushalt(
      {
        veranlagung: 'einzel',
        bundesland: 'XX' as never,
        personen: [{ id: 'A', name: '  ', kirchensteuerpflichtig: false, geburtsjahr: 2030 }],
      },
      2026,
    );
    expect(f.bundesland).toBeDefined();
    expect(f.name?.A).toBeDefined();
    expect(f.geburtsjahr?.A).toBeDefined();
  });
  it('Personen-IDs müssen A, B sein', () => {
    const f = pruefeHaushalt({ ...paar, personen: [paar.personen[1], paar.personen[0]] }, 2026);
    expect(f.allgemein).toBeDefined();
  });
});

describe('Personenwahl', () => {
  it('bei zwei Personen: beide, A, B', () => expect(personenAuswahl(paar)).toEqual(['beide', 'A', 'B']));
  it('bei einer Person nur A', () => {
    const allein = { ...paar, veranlagung: 'einzel' as const, personen: [paar.personen[0]] };
    expect(personenAuswahl(allein)).toEqual(['A']);
    expect(gueltigerPersonenFilter(allein, 'B')).toBe('A');
  });
  it('Namen', () => {
    expect(personName(paar, 'B')).toBe('Beispiel B');
    expect(personName(paar, 'gemeinsam')).toBe('Gemeinsam');
  });
});
