import { kindergeldMonateVorschlag } from '../kinder';

describe('kindergeldMonateVorschlag (§ 32 Abs. 3 EStG)', () => {
  it('Geburtsjahr: ab Geburtsmonat', () => expect(kindergeldMonateVorschlag('2026-05-20', 2026)).toBe(8));
  it('Kind unter 18: 12 Monate', () => expect(kindergeldMonateVorschlag('2015-03-01', 2026)).toBe(12));
  it('Jahr des 18. Geburtstags: bis einschließlich Geburtsmonat', () => expect(kindergeldMonateVorschlag('2008-07-15', 2026)).toBe(7));
  it('18. Geburtstag am 1.: Monat zählt nicht mehr', () => expect(kindergeldMonateVorschlag('2008-07-01', 2026)).toBe(6));
  it('über 18 oder noch nicht geboren: 0', () => {
    expect(kindergeldMonateVorschlag('2005-01-10', 2026)).toBe(0);
    expect(kindergeldMonateVorschlag('2027-01-10', 2026)).toBe(0);
  });
});
