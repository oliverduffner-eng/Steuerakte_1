import { istMittelpunkt, pruefeArbeitszimmerAngaben, vergleicheArbeitszimmer, type ArbeitszimmerAngaben } from '../arbeitszimmer';

// Erfundenes Beispiel
const basis: ArbeitszimmerAngaben = {
  jahr: 2026,
  eigenerRaum: true,
  schwerpunkt: 'zuhause',
  mehrAlsHaelfteZuhause: true,
  monateOhne: 0,
  zimmerQm: 12,
  wohnungQm: 100,
  wohnkostenJahrCent: 1800000, // 18.000 € Miete, Nebenkosten, Energie
  zimmerkostenCent: 0,
  homeofficeTage: 220,
  homeofficeTageUebrigeMonate: 0,
};

describe('Arbeitszimmer oder Homeoffice-Pauschale (E-79)', () => {
  it('Mittelpunkt: qualitativ zu Hause, oder gleichwertig mit mehr als der Hälfte der Zeit', () => {
    expect(istMittelpunkt('zuhause', false)).toBe(true);
    expect(istMittelpunkt('gleichwertig', true)).toBe(true);
    expect(istMittelpunkt('gleichwertig', false)).toBe(false);
    expect(istMittelpunkt('auswaerts', true)).toBe(false);
  });
  it('ganzes Jahr: tatsächliche Kosten 18.000 € × 12 % = 2.160 € schlagen Pauschale 1.260 € und Homeoffice 1.260 €', () => {
    const r = vergleicheArbeitszimmer(basis);
    expect(r.zulaessig).toBe(true);
    expect(r.homeofficeCent).toBe(126000); // 220 × 6 = 1.320, gedeckelt
    expect(r.pauschaleCent).toBe(126000);
    expect(r.tatsaechlichCent).toBe(216000);
    expect(r.arbeitszimmerArt).toBe('tatsaechlich');
    expect(r.empfehlung).toBe('arbeitszimmer');
    expect(r.mehrCent).toBe(90000);
  });
  it('kleines Zimmer, günstige Wohnung: Jahrespauschale 1.260 € statt 600 € tatsächlich; gleich hoch wie Homeoffice → Homeoffice', () => {
    const r = vergleicheArbeitszimmer({ ...basis, wohnkostenJahrCent: 600000, zimmerQm: 10 });
    expect(r.tatsaechlichCent).toBe(60000);
    expect(r.arbeitszimmerArt).toBe('pauschale');
    expect(r.arbeitszimmerGesamtCent).toBe(126000);
    expect(r.empfehlung).toBe('homeoffice'); // kein Vorteil, Homeoffice braucht keinen Nachweis
  });
  it('wenige Homeoffice-Tage: Pauschale 1.260 € schlägt 80 Tage × 6 € = 480 €', () => {
    const r = vergleicheArbeitszimmer({ ...basis, wohnkostenJahrCent: 0, homeofficeTage: 80 });
    expect(r.homeofficeCent).toBe(48000);
    expect(r.empfehlung).toBe('arbeitszimmer');
    expect(r.mehrCent).toBe(78000);
  });
  it('4 volle Monate ohne Mittelpunkt: Pauschale 840 €, Kosten 8/12, dazu 40 Homeoffice-Tage der übrigen Monate (240 €)', () => {
    const r = vergleicheArbeitszimmer({ ...basis, monateOhne: 4, homeofficeTageUebrigeMonate: 40 });
    expect(r.pauschaleCent).toBe(84000);
    expect(r.tatsaechlichCent).toBe(144000); // 2.160 × 8/12
    expect(r.arbeitszimmerGesamtCent).toBe(168000);
  });
  it('Arbeitsecke oder kein Mittelpunkt: Arbeitszimmer unzulässig, Empfehlung Homeoffice, Gründe genannt', () => {
    const r = vergleicheArbeitszimmer({ ...basis, eigenerRaum: false, schwerpunkt: 'auswaerts' });
    expect(r.zulaessig).toBe(false);
    expect(r.gruende).toHaveLength(2);
    expect(r.arbeitszimmerGesamtCent).toBe(0);
    expect(r.empfehlung).toBe('homeoffice');
  });
  it('Mittelpunkt ab 15.03.: 2 volle Monate ohne → Pauschale 10/12 = 1.050 €', () => {
    const r = vergleicheArbeitszimmer({ ...basis, wohnkostenJahrCent: 0, monateOhne: 2, homeofficeTage: 0 });
    expect(r.pauschaleCent).toBe(105000);
  });
  it('12 Monate ohne Mittelpunkt: unzulässig mit Grund', () => {
    const r = vergleicheArbeitszimmer({ ...basis, monateOhne: 12 });
    expect(r.zulaessig).toBe(false);
    expect(r.gruende.join()).toMatch(/keinem Monat/);
  });
  it('gleichwertig und mehr als die Hälfte zu Hause: zulässig; Zimmerkosten 500 € kommen dazu; Rundung auf Cent', () => {
    const r = vergleicheArbeitszimmer({ ...basis, schwerpunkt: 'gleichwertig', mehrAlsHaelfteZuhause: true, zimmerQm: 11, wohnungQm: 97, wohnkostenJahrCent: 1500000, zimmerkostenCent: 50000 });
    expect(r.zulaessig).toBe(true);
    // 15.000 € × 11/97 = 1.701,03 € (gerundet) + 500 €
    expect(r.tatsaechlichCent).toBe(170103 + 50000);
    const nein = vergleicheArbeitszimmer({ ...basis, schwerpunkt: 'gleichwertig', mehrAlsHaelfteZuhause: false });
    expect(nein.zulaessig).toBe(false);
  });
  it('Eingabefehler werden gemeldet', () => {
    expect(pruefeArbeitszimmerAngaben({ ...basis, monateOhne: 13, zimmerQm: 120 })).toHaveLength(2);
    expect(pruefeArbeitszimmerAngaben({ ...basis, homeofficeTageUebrigeMonate: 300 })).toHaveLength(1);
    expect(() => vergleicheArbeitszimmer({ ...basis, monateOhne: -1 })).toThrow(/Monate/);
  });
});
