import { berechneWochenmuster, musterAm, pruefeWochenmuster, tageDesJahres, type Wochenmuster } from '../wochenmuster';

const m = (x: Partial<Wochenmuster> = {}): Wochenmuster => ({
  id: 'm1', person: 'A', gueltigAb: '2026-01-01', tage: 'BBBHHFF', entfernungKm: 25, keinAndererArbeitsplatz: false, eigenerPkw: true, ...x,
});

describe('Wochenmuster', () => {
  it('Prüfung', () => {
    expect(pruefeWochenmuster(m())).toBeNull();
    expect(pruefeWochenmuster(m({ tage: 'BBBHH' }))).toMatch(/Wochentag/);
    expect(pruefeWochenmuster(m({ entfernungKm: 0 }))).toMatch(/Entfernung/);
    expect(pruefeWochenmuster(m({ gueltigBis: '2025-12-31' }))).toMatch(/Ende/);
  });

  it('2026 in Niedersachsen: 3 Büro / 2 HO, ohne Abwesenheit', () => {
    const t = tageDesJahres(2026, 'A', 'NI', [m()], [], []);
    expect(t).toHaveLength(365);
    // 2026: 52 volle Wochen + Donnerstag 1.1. → Mo–Mi je 52, Do 53, Fr 52; Feiertage NI 2026 an Werktagen:
    // Mo: Ostermontag 6.4., Pfingstmontag 25.5. ; Di: – ; Mi: – ; Do: Neujahr 1.1., Himmelfahrt 14.5. ;
    // Fr: Karfreitag 3.4., 1.5., 25.12. ; Sa: 3.10., 31.10., 26.12.
    const b = t.filter((x) => x.art === 'B').length;
    const h = t.filter((x) => x.art === 'H').length;
    expect(b).toBe(52 * 3 - 2); // Ostermontag, Pfingstmontag
    expect(h).toBe(53 + 52 - 2 - 3); // Do 53 − Neujahr, Himmelfahrt; Fr 52 − Karfreitag, 1.5., 25.12.
  });

  it('Pendlerpauschale 2026: 0,38 € × 25 km × Bürotage; HO 6 € je Tag', () => {
    const t = tageDesJahres(2026, 'A', 'NI', [m()], [{ id: 'u', person: 'A', von: '2026-08-03', bis: '2026-08-14', art: 'urlaub' }], []);
    const r = berechneWochenmuster(2026, t);
    expect(r.buerotage).toBe(154 - 6); // zwei Urlaubswochen, je 3 Bürotage
    expect(r.fahrtCent).toBe(148 * 25 * 38);
    expect(r.homeofficeTage).toBe(100 - 4);
    expect(r.homeofficeCent).toBe(96 * 600);
  });

  it('Ausnahme im Kalender schlägt Muster und Feiertag', () => {
    const t = tageDesJahres(2026, 'A', 'NI', [m()], [], [{ person: 'A', datum: '2026-01-05', art: 'H' }, { person: 'A', datum: '2026-01-01', art: 'B' }]);
    expect(t.find((x) => x.datum === '2026-01-05')).toMatchObject({ art: 'H', grund: 'ausnahme' });
    expect(t.find((x) => x.datum === '2026-01-01')).toMatchObject({ art: 'B', grund: 'ausnahme', feiertag: 'Neujahr' });
  });

  it('Bürotag ohne gültiges Muster wird gezählt und gemeldet (0 km)', () => {
    const t = tageDesJahres(2026, 'A', 'NI', [m({ gueltigAb: '2026-02-01' })], [], [{ person: 'A', datum: '2026-01-13', art: 'B' }]);
    const r = berechneWochenmuster(2026, t);
    expect(r.buerotageOhneMuster).toBe(1);
    const mitMuster = berechneWochenmuster(2026, tageDesJahres(2026, 'A', 'NI', [m()], [], []));
    expect(mitMuster.buerotageOhneMuster).toBe(0);
  });

  it('Musterwechsel im Jahr und Staffel 2025 (0,30 € bis 20 km, 0,38 € ab 21)', () => {
    const muster = [m({ gueltigAb: '2025-01-01', tage: 'BBBBBFF', entfernungKm: 30 }), m({ id: 'm2', gueltigAb: '2025-07-01', tage: 'HHHHHFF' })];
    expect(musterAm('2025-06-30', muster)?.id).toBe('m1');
    expect(musterAm('2025-07-01', muster)?.id).toBe('m2');
    const r = berechneWochenmuster(2025, tageDesJahres(2025, 'A', 'BY', muster, [], []));
    expect(r.fahrtCent).toBe(r.buerotage * (20 * 30 + 10 * 38));
    expect(r.homeofficeCent).toBe(r.homeofficeTage * 600); // halbes Jahr: unter 1.260 €
    expect(r.homeofficeGekappt).toBe(false);
  });

  it('Homeoffice ganzes Jahr: höchstens 1.260 €', () => {
    const r = berechneWochenmuster(2026, tageDesJahres(2026, 'A', 'BY', [m({ tage: 'HHHHHFF' })], [], []));
    expect(r.homeofficeTage).toBeGreaterThan(210);
    expect(r.homeofficeCent).toBe(126000);
    expect(r.homeofficeGekappt).toBe(true);
  });

  it('ohne eigenen Pkw höchstens 4.500 €', () => {
    const r = berechneWochenmuster(2026, tageDesJahres(2026, 'A', 'BY', [m({ tage: 'BBBBBFF', entfernungKm: 80, eigenerPkw: false })], [], []));
    expect(r.fahrtUngekapptCent).toBeGreaterThan(450000);
    expect(r.fahrtCent).toBe(450000);
    expect(r.fahrtGekappt).toBe(true);
  });

  it('kein anderer Arbeitsplatz: HO-Pauschale auch an Bürotagen', () => {
    const r = berechneWochenmuster(2026, tageDesJahres(2026, 'A', 'NI', [m({ tage: 'BFFFFFF', keinAndererArbeitsplatz: true })], [], []));
    expect(r.hoAnBuerotagen).toBe(r.buerotage);
    expect(r.homeofficeCent).toBe(r.buerotage * 600);
  });

  it('Person B wird nicht mitgezählt', () => {
    const t = tageDesJahres(2026, 'B', 'NI', [m()], [], []);
    expect(t.every((x) => x.art === 'F')).toBe(true);
  });
});
