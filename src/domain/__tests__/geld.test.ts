import {
  angesetzterBetragCent,
  centZuEingabe,
  formatEuro,
  formatProzent,
  MAX_BETRAG_CENT,
  parseEuroEingabe,
  parseProzentEingabe,
} from '../geld';

describe('formatEuro', () => {
  it.each([
    [0, '0,00 €'],
    [5, '0,05 €'],
    [123456, '1.234,56 €'],
    [100000000, '1.000.000,00 €'],
    [-1600, '−16,00 €'],
    [123000, '1.230,00 €'],
  ])('%i Cent → %s', (cent, text) => {
    expect(formatEuro(cent)).toBe(text);
  });
  it('lehnt Kommazahlen ab', () => {
    expect(() => formatEuro(1.5)).toThrow();
  });
});

describe('parseEuroEingabe', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['12,05', 1205],
    ['0,01', 1],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['1.234.567,89', 123456789],
    ['12.50', 1250],
    ['12.5', 1250],
    ['  1 234,56 € ', 123456],
    ['16,', 1600],
    ['0', 0],
  ])('%p → %p', (eingabe, cent) => {
    expect(parseEuroEingabe(eingabe)).toBe(cent);
  });
  it.each(['', 'abc', '12,345', '1,2,3', '-5', '12.34.5', '1.23,45', '12,3a', '99999999999'])(
    'ungültig: %p',
    (eingabe) => {
      expect(parseEuroEingabe(eingabe)).toBeNull();
    },
  );
  it('Höchstbetrag', () => {
    expect(parseEuroEingabe('99.999.999,99')).toBe(MAX_BETRAG_CENT);
    expect(parseEuroEingabe('100.000.000,00')).toBeNull();
  });
  it('Hin- und Rückweg mit centZuEingabe', () => {
    for (const c of [1, 99, 100, 123456, 9999999999]) expect(parseEuroEingabe(centZuEingabe(c))).toBe(c);
  });
});

describe('Prozent', () => {
  it.each([
    [10000, '100 %'],
    [6667, '66,67 %'],
    [5000, '50 %'],
    [6650, '66,5 %'],
    [2005, '20,05 %'],
    [1, '0,01 %'],
  ])('formatProzent(%i) = %s', (w, t) => expect(formatProzent(w)).toBe(t));

  it.each([
    ['100', 10000],
    ['66,67', 6667],
    ['66.67', 6667],
    ['50 %', 5000],
    ['0,01', 1],
    ['20,5', 2050],
  ])('parseProzentEingabe(%p) = %i', (e, w) => expect(parseProzentEingabe(e)).toBe(w));

  it.each(['0', '100,01', '101', 'x', '', '-5', '1,234'])('ungültig: %p', (e) =>
    expect(parseProzentEingabe(e)).toBeNull(),
  );
});

describe('angesetzterBetragCent', () => {
  it('100 % = voller Betrag', () => expect(angesetzterBetragCent(89999, 10000)).toBe(89999));
  it('50 % von 99,99 € = 50,00 € (49,995 kaufmännisch aufgerundet)', () =>
    expect(angesetzterBetragCent(9999, 5000)).toBe(5000));
  it('66,67 % von 1.200,00 € = 800,04 €', () => expect(angesetzterBetragCent(120000, 6667)).toBe(80004));
  it('20 % von 49,99 € = 10,00 € (9,998 gerundet)', () => expect(angesetzterBetragCent(4999, 2000)).toBe(1000));
  it('20 % von 0,02 € = 0,00 € (0,004 abgerundet)', () => expect(angesetzterBetragCent(2, 2000)).toBe(0));
  it('Höchstbetrag bleibt exakt', () =>
    expect(angesetzterBetragCent(MAX_BETRAG_CENT, 3333)).toBe(Math.round((MAX_BETRAG_CENT * 3333) / 10000)));
  it('lehnt ungültige Werte ab', () => {
    expect(() => angesetzterBetragCent(-1, 10000)).toThrow();
    expect(() => angesetzterBetragCent(100, 10001)).toThrow();
    expect(() => angesetzterBetragCent(1.5, 10000)).toThrow();
  });
});
