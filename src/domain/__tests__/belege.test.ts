import { aufbewahrung, aufbewahrungBis, betragFuerDateiname, fristLaeuft, paketPfad } from '../belege';

describe('Aufbewahrung', () => {
  it('§18: 8 Jahre ab Ende des Belegjahres', () => {
    expect(aufbewahrung({ einkunftsart: 'par18', datum: '2024-05-03' })).toMatchObject({ pflicht: true, bis: '2032-12-31' });
  });
  it('Arbeitnehmer und Vermietung: keine Pflicht', () => {
    expect(aufbewahrung({ einkunftsart: 'arbeitnehmer', datum: '2026-01-01' }).pflicht).toBe(false);
    expect(aufbewahrung({ einkunftsart: 'vuv', datum: '2026-01-01' }).bis).toBeUndefined();
  });
  it('späteste Frist über mehrere Buchungen', () => {
    expect(
      aufbewahrungBis([
        { einkunftsart: 'par18', datum: '2023-12-31' },
        { einkunftsart: 'par18', datum: '2025-01-01' },
        { einkunftsart: 'vuv', datum: '2026-01-01' },
      ]),
    ).toBe('2033-12-31');
    expect(aufbewahrungBis([{ einkunftsart: 'vuv', datum: '2026-01-01' }])).toBeUndefined();
  });
  it('fristLaeuft bis einschließlich Enddatum', () => {
    expect(fristLaeuft('2032-12-31', '2032-12-31')).toBe(true);
    expect(fristLaeuft('2032-12-31', '2033-01-01')).toBe(false);
    expect(fristLaeuft(undefined, '2026-01-01')).toBe(false);
  });
});

describe('Dateinamen im Steuerberater-Paket', () => {
  it('Betrag ohne Tausenderpunkt', () => {
    expect(betragFuerDateiname(123456)).toBe('1234,56');
    expect(betragFuerDateiname(5)).toBe('0,05');
  });
  it('Muster Datum_Modul_Kategorie_Betrag, Ordner je Modul, eindeutig', () => {
    const v = new Set<string>();
    const b = { datum: '2026-03-05', einkunftsart: 'arbeitnehmer' as const, kategorie: 'fachliteratur', betragCent: 4990 };
    expect(paketPfad(b, 'jpg', v)).toBe('Arbeitnehmer/2026-03-05_Arbeitnehmer_Fachliteratur_49,90.jpg');
    expect(paketPfad(b, 'jpg', v)).toBe('Arbeitnehmer/2026-03-05_Arbeitnehmer_Fachliteratur_49,90_2.jpg');
    expect(paketPfad({ ...b, einkunftsart: 'vuv', kategorie: 'nk_ausgabe' }, 'pdf', v)).toBe(
      'Vermietung/2026-03-05_Vermietung_Umlagefähige-Nebenkosten_49,90.pdf',
    );
    expect(paketPfad({ ...b, einkunftsart: 'par18', kategorie: 'software' }, 'pdf', v)).toBe('Paragraf18/2026-03-05_Paragraf18_Software-Tools_49,90.pdf');
  });
});
