import { werbungskostenVergleich } from '../werbungskosten';
import { jahreswerte, naechstesUnterstuetztesJahr, statusText } from '../jahreswerte';

describe('Arbeitnehmer-Pauschbetrag (Jahreswerte)', () => {
  it.each([
    [2023, 123000, 'geprueft'],
    [2024, 123000, 'geprueft'],
    [2025, 123000, 'geprueft'],
    [2026, 123000, 'geprueft'],
    [2027, 143000, 'entwurf'],
  ])('%i: %i Cent, Status %s', (jahr, cent, status) => {
    const w = jahreswerte(jahr).arbeitnehmerPauschbetragCent;
    expect(w.wert).toBe(cent);
    expect(w.status).toBe(status);
  });
  it('unbekanntes Jahr', () => expect(() => jahreswerte(2022)).toThrow());
  it('Statustexte', () => {
    expect(statusText('entwurf')).toBe('Gesetzentwurf, noch nicht beschlossen');
    expect(statusText('geprueft')).toBeNull();
  });
  it('nächstes unterstütztes Jahr', () => {
    expect(naechstesUnterstuetztesJahr(2020)).toBe(2023);
    expect(naechstesUnterstuetztesJahr(2026)).toBe(2026);
    expect(naechstesUnterstuetztesJahr(2031)).toBe(2027);
  });
});

describe('werbungskostenVergleich', () => {
  it('unter dem Pauschbetrag 2026: 800 € → Pauschbetrag 1.230 €', () => {
    const v = werbungskostenVergleich(80000, 2026);
    expect(v).toEqual({
      werbungskostenCent: 80000,
      pauschbetragCent: 123000,
      pauschbetragStatus: 'geprueft',
      abzugCent: 123000,
      einzelnachweisLohnt: false,
      ueberPauschbetragCent: 0,
      bisPauschbetragCent: 43000,
    });
  });
  it('genau auf dem Pauschbetrag lohnt der Einzelnachweis nicht', () => {
    const v = werbungskostenVergleich(123000, 2025);
    expect(v.einzelnachweisLohnt).toBe(false);
    expect(v.abzugCent).toBe(123000);
  });
  it('über dem Pauschbetrag: 1.500,50 € → 270,50 € mehr', () => {
    const v = werbungskostenVergleich(150050, 2024);
    expect(v.einzelnachweisLohnt).toBe(true);
    expect(v.abzugCent).toBe(150050);
    expect(v.ueberPauschbetragCent).toBe(27050);
  });
  it('2027 mit Entwurfswert 1.430 €', () => {
    const v = werbungskostenVergleich(140000, 2027);
    expect(v.pauschbetragStatus).toBe('entwurf');
    expect(v.abzugCent).toBe(143000);
    expect(v.bisPauschbetragCent).toBe(3000);
  });
  it('negative Summe (Erstattung > Kosten) wird auf 0 begrenzt', () => {
    const v = werbungskostenVergleich(-5000, 2026);
    expect(v.werbungskostenCent).toBe(0);
    expect(v.abzugCent).toBe(123000);
  });
  it('§ 9a Satz 2: Pauschbetrag höchstens in Höhe des Arbeitslohns', () => {
    const v = werbungskostenVergleich(0, 2026, 50000);
    expect(v.pauschbetragCent).toBe(50000);
    expect(v.abzugCent).toBe(50000);
  });
});
