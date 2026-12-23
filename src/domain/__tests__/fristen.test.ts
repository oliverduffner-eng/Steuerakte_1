import { feiertage, istFeiertag, naechsterWerktag, ostersonntag, wochentag } from '../feiertage';
import { abgabefrist, abgabefristBerater, freiwilligFrist, fristenUeberblick, kommendeFristen, tageBis, vorauszahlungstermine } from '../fristen';

describe('Feiertage einzelner Länder', () => {
  it('Frauentag Berlin ab 2019, Mecklenburg-Vorpommern ab 2023', () => {
    expect(istFeiertag('2023-03-08', 'BE')).toBe(true);
    expect(istFeiertag('2023-03-08', 'MV')).toBe(true);
    expect(istFeiertag('2026-03-08', 'MV')).toBe(true);
    expect(istFeiertag('2023-03-08', 'HH')).toBe(false);
  });
  it('Weltkindertag Thüringen, Mariä Himmelfahrt Saarland', () => {
    expect(istFeiertag('2026-09-20', 'TH')).toBe(true);
    expect(istFeiertag('2026-09-20', 'SN')).toBe(false);
    expect(istFeiertag('2026-08-15', 'SL')).toBe(true);
    expect(istFeiertag('2026-08-15', 'BY')).toBe(false); // nur gemeindeweise, E-43
  });
});

describe('Übergangsfrist VZ 2022', () => {
  it('30.09.2023 war ein Samstag → 02.10.2023; mit Berater 31.07.2024', () => {
    expect(abgabefrist(2022, 'NI').datum).toBe('2023-10-02');
    expect(abgabefristBerater(2022, 'NI').datum).toBe('2024-07-31');
  });
});

describe('Feiertage', () => {
  it('Ostersonntag', () => {
    expect(ostersonntag(2023)).toBe('2023-04-09');
    expect(ostersonntag(2024)).toBe('2024-03-31');
    expect(ostersonntag(2025)).toBe('2025-04-20');
    expect(ostersonntag(2026)).toBe('2026-04-05');
    expect(ostersonntag(2027)).toBe('2027-03-28');
  });
  it('bundeseinheitlich 9, Bayern 12 (ohne Mariä Himmelfahrt), Sachsen mit Buß- und Bettag', () => {
    expect(feiertage(2026, 'HH').length).toBe(10); // 9 + Reformationstag
    expect(feiertage(2026, 'NI').length).toBe(10);
    expect(feiertage(2026, 'BY').map((f) => f.name)).toEqual(expect.arrayContaining(['Heilige Drei Könige', 'Fronleichnam', 'Allerheiligen']));
    expect(feiertage(2026, 'BY').length).toBe(12);
    expect(feiertage(2026, 'SN').find((f) => f.name === 'Buß- und Bettag')?.datum).toBe('2026-11-18');
    expect(feiertage(2025, 'SN').find((f) => f.name === 'Buß- und Bettag')?.datum).toBe('2025-11-19');
    expect(istFeiertag('2026-06-04', 'NW')).toBe(true); // Fronleichnam
    expect(istFeiertag('2026-06-04', 'NI')).toBe(false);
    expect(istFeiertag('2026-03-08', 'MV')).toBe(true);
  });
  it('Wochentag und nächster Werktag', () => {
    expect(wochentag('2026-12-20')).toBe(0);
    expect(naechsterWerktag('2026-12-25', 'BY')).toBe('2026-12-28');
    expect(naechsterWerktag('2026-12-22', 'BY')).toBe('2026-12-22');
  });
});

describe('Fristen (SPEC 8.2)', () => {
  it('Abgabe ohne Berater', () => {
    expect(abgabefrist(2023, 'BY').datum).toBe('2024-09-02');
    expect(abgabefrist(2024, 'BY').datum).toBe('2025-07-31');
    expect(abgabefrist(2025, 'BY').datum).toBe('2026-07-31');
    expect(abgabefrist(2026, 'BY').datum).toBe('2027-08-02'); // 31.07.2027 ist ein Samstag
  });
  it('Abgabe mit Berater inkl. Übergang', () => {
    expect(abgabefristBerater(2023, 'BY').datum).toBe('2025-06-02');
    expect(abgabefristBerater(2024, 'BY').datum).toBe('2026-04-30');
    expect(abgabefristBerater(2025, 'BY').datum).toBe('2027-03-01'); // 28.02.2027 Sonntag
    expect(abgabefristBerater(2026, 'BY').datum).toBe('2028-02-29');
  });
  it('Vorauszahlungen und freiwillige Erklärung', () => {
    expect(vorauszahlungstermine(2026, 'BY').map((f) => f.datum)).toEqual(['2026-03-10', '2026-06-10', '2026-09-10', '2026-12-10']);
    expect(vorauszahlungstermine(2027, 'BY')[1].datum).toBe('2027-06-10');
    expect(freiwilligFrist(2022, 'BY').datum).toBe('2026-12-31');
    expect(freiwilligFrist(2023, 'BY').datum).toBe('2027-12-31');
  });
  it('kommende Fristen sortiert, ohne Vergangenes', () => {
    const f = kommendeFristen('2026-12-20', 'BY', { jahre: [2022, 2025, 2026], vorauszahlungen: true });
    expect(f[0]).toMatchObject({ art: 'freiwillig', datum: '2026-12-31', jahr: 2022 });
    expect(f[1]).toMatchObject({ art: 'vorauszahlung', datum: '2027-03-10' });
    expect(f.every((x, i) => i === 0 || f[i - 1].datum <= x.datum)).toBe(true);
    expect(f.some((x) => x.datum < '2026-12-20')).toBe(false);
  });
  it('tageBis', () => {
    expect(tageBis('2026-12-20', '2026-12-31')).toBe(11);
    expect(tageBis('2026-12-20', '2026-12-19')).toBe(-1);
  });
});

describe('Fristen-Hilfen', () => {
  it('Jahre und Text', () => {
    const { fristJahre, fristText } = jest.requireActual('../fristen');
    expect(fristJahre('2026-12-20')).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect([fristText(0), fristText(1), fristText(11)]).toEqual(['heute', 'morgen', 'in 11 Tagen']);
  });
});

describe('Fristen-Überblick für die Übersicht (Oli 23.12.2026)', () => {
  it('am 23.12.2026: freiwillig letztmals für 2022 (bis 31.12.2026), Pflichtabgabe 2026 bis 02.08.2027, VZ 10.03.2027', () => {
    const u = fristenUeberblick('2026-12-23', 'BY', { vorauszahlungen: true });
    expect([u.freiwillig?.jahr, u.freiwillig?.datum]).toEqual([2022, '2026-12-31']);
    expect([u.pflicht?.jahr, u.pflicht?.datum]).toEqual([2026, '2027-08-02']); // 31.07.2027 ist ein Samstag
    expect(u.vorauszahlung?.datum).toBe('2027-03-10');
  });
  it('ab 01.01.2027 rückt die freiwillige Erklärung auf 2023; ohne Vorauszahlungen kein VZ-Termin; mit Berater längere Frist', () => {
    const u = fristenUeberblick('2027-01-04', 'BY', { mitBerater: true });
    expect(u.freiwillig?.jahr).toBe(2023);
    expect(u.vorauszahlung).toBeNull();
    expect([u.pflicht?.art, u.pflicht?.jahr, u.pflicht?.datum]).toEqual(['abgabeBerater', 2025, '2027-03-01']);
  });
  it('mit Berater am 23.12.2026: nächste Pflichtabgabe ist 2025 am 01.03.2027', () => {
    const u = fristenUeberblick('2026-12-23', 'BY', { mitBerater: true });
    expect([u.pflicht?.art, u.pflicht?.jahr, u.pflicht?.datum]).toEqual(['abgabeBerater', 2025, '2027-03-01']);
  });
});
