import { aufbewahrung, aufbewahrungBis, belegPasst, betragFuerDateiname, eintragSuchtexte, fristLaeuft, paketPfad } from '../belege';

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

describe('Belegsuche', () => {
  const eintraege: Record<string, string[]> = {
    e1: eintragSuchtexte({ beschreibung: 'Bürostuhl (Beispiel)', einkunftsart: 'arbeitnehmer', kategorie: 'arbeitsmittel', betragCent: 24999, datum: '2026-03-05' }),
  };
  const texte = (id: string) => eintraege[id] ?? [];
  const beleg = { notiz: 'Baumarkt Farbe', aufgenommenAm: '2026-03-05T10:00:00', buchungIds: ['e1'] };
  it('leere Suche findet alles', () => {
    expect(belegPasst(beleg, '   ', texte)).toBe(true);
  });
  it('Notiz, Groß-/Kleinschreibung egal', () => {
    expect(belegPasst(beleg, 'BAUMARKT', texte)).toBe(true);
  });
  it('Aufnahmedatum im deutschen Format', () => {
    expect(belegPasst(beleg, '05.03.2026', texte)).toBe(true);
  });
  it('Text, Betrag und Bereich des verknüpften Eintrags', () => {
    expect(belegPasst(beleg, 'bürostuhl', texte)).toBe(true);
    expect(belegPasst(beleg, '249,99', texte)).toBe(true);
    expect(belegPasst(beleg, 'arbeitnehmer', texte)).toBe(true);
  });
  it('alle Wörter müssen vorkommen', () => {
    expect(belegPasst(beleg, 'farbe stuhl', texte)).toBe(true);
    expect(belegPasst(beleg, 'farbe tapete', texte)).toBe(false);
  });
  it('Beleg ohne Eintrag: nur Notiz und Datum', () => {
    expect(belegPasst({ ...beleg, buchungIds: [] }, 'bürostuhl', texte)).toBe(false);
  });
  it('Betrag mit Tausenderpunkt, auch ohne Punkt gesucht', () => {
    const t = (id: string) => (id === 'e2' ? eintragSuchtexte({ beschreibung: '', einkunftsart: 'vuv', kategorie: 'erhaltung', betragCent: 123456, datum: '2026-04-01' }) : []);
    const b2 = { notiz: '', aufgenommenAm: '2026-04-01T08:00:00', buchungIds: ['e2'] };
    expect(belegPasst(b2, '1.234,56 €', t)).toBe(true);
    expect(belegPasst(b2, '1234', t)).toBe(true);
    expect(belegPasst(b2, '01.04.2026', t)).toBe(true);
    const t3 = () => eintragSuchtexte({ beschreibung: '', einkunftsart: 'vuv', kategorie: 'erhaltung', betragCent: 123456789, datum: '2026-04-01' });
    expect(belegPasst({ ...b2, buchungIds: ['e3'] }, '1234567,89', t3)).toBe(true);
  });
  it('mehrere verknüpfte Einträge werden alle durchsucht', () => {
    const t = (id: string) => (id === 'x' ? ['Fachbuch'] : id === 'y' ? ['Druckerpapier'] : []);
    expect(belegPasst({ notiz: '', aufgenommenAm: '2026-01-01T00:00:00', buchungIds: ['x', 'y'] }, 'druckerpapier fachbuch', t)).toBe(true);
  });
  it('ungültiges Aufnahmedatum stört die Suche nicht', () => {
    expect(belegPasst({ notiz: 'Quittung', aufgenommenAm: 'kaputt', buchungIds: [] }, 'quittung', () => [])).toBe(true);
    expect(belegPasst({ notiz: 'Quittung', aufgenommenAm: 'kaputt', buchungIds: [] }, '2026', () => [])).toBe(false);
  });
});
