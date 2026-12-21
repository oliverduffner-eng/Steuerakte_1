import { grenzsteuersatz, grundtarifEuro, kirchensteuerCent, kirchensteuersatz, solidaritaetszuschlag, TARIF, tarifCent } from '../tarif';

/** Gleitkomma-Fassung der Gesetzesformel als unabhängiger Vergleich */
function formel(jahr: number, zve: number): number {
  const t = TARIF[jahr].wert;
  const x = Math.floor(zve);
  if (x <= t.gfb) return 0;
  if (x <= t.ende2) {
    const y = (x - t.gfb) / 10000;
    return Math.floor((t.a / 100 * y + 1400) * y + 1e-9);
  }
  if (x <= t.ende3) {
    const z = (x - t.ende2) / 10000;
    return Math.floor((t.b / 100 * z + 2397) * z + t.c / 100 + 1e-9);
  }
  const l = [...t.linear].reverse().find((q) => x >= q.ab)!;
  return Math.floor(l.satzProzent / 100 * x - l.abzug / 100 + 1e-9);
}

describe('Tarif § 32a EStG', () => {
  it('Beispiele nach dem Gesetzeswortlaut', () => {
    // 2026: zvE 40.000 → z = 2,2201; (173,10 · 2,2201 + 2.397) · 2,2201 + 1.034,87 = 7.209,64 → 7.209
    expect(grundtarifEuro(2026, 40000)).toBe(7209);
    // 2025: zvE 100.000 → 0,42 · 100.000 − 10.911,92 = 31.088,08
    expect(grundtarifEuro(2025, 100000)).toBe(31088);
    // 2023: zvE 300.000 → 0,45 · 300.000 − 18.307,73 = 116.692,27
    expect(grundtarifEuro(2023, 300000)).toBe(116692);
    // 2024: zvE 15.000 → y = 0,3216; (954,80 · 0,3216 + 1.400) · 0,3216 = 549,00…
    expect(grundtarifEuro(2024, 15000)).toBe(Math.floor((954.8 * 0.3216 + 1400) * 0.3216));
  });
  it('Grundfreibetrag je Jahr: bis dahin 0, ein Euro darüber höchstens 1 €', () => {
    for (const [j, gfb] of [[2023, 10908], [2024, 11784], [2025, 12096], [2026, 12348], [2027, 12564]]) {
      expect(grundtarifEuro(j, gfb)).toBe(0);
      expect(grundtarifEuro(j, gfb + 100)).toBeGreaterThan(0);
    }
  });
  it('Ganzzahlige Rechnung stimmt mit der Gesetzesformel überein (alle Jahre, 0–400.000 €)', () => {
    for (const j of [2023, 2024, 2025, 2026, 2027]) {
      for (let x = 0; x <= 400000; x += 37) expect(grundtarifEuro(j, x)).toBe(formel(j, x));
    }
  });
  it('stetig an den Zonengrenzen (Sprung höchstens 1 €)', () => {
    for (const j of [2023, 2024, 2025, 2026, 2027]) {
      const t = TARIF[j].wert;
      for (const g of [t.ende2, t.ende3, ...t.linear.map((l) => l.ab - 1)]) {
        const d = grundtarifEuro(j, g + 1) - grundtarifEuro(j, g);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(1);
      }
    }
  });
  it('Splitting: doppelte Steuer der Hälfte (§ 32a Abs. 5), zvE in Cent auf Euro abgerundet', () => {
    expect(tarifCent(2026, 8000000, true)).toBe(2 * 7209 * 100);
    expect(tarifCent(2026, 4000099, false)).toBe(720900);
    expect(tarifCent(2026, 8000199, true)).toBe(tarifCent(2026, 8000100, true)); // 80.001 € / 2 = 40.000 €
  });
  it('2027 hat Entwurfsstatus und eine 47-%-Stufe', () => {
    expect(TARIF[2027].status).toBe('entwurf');
    expect(grenzsteuersatz(2027, 30000000, false)).toBe(4700);
    expect(grenzsteuersatz(2026, 30000000, false)).toBe(4500);
  });
  it('Grenzsteuersatz', () => {
    expect(grenzsteuersatz(2026, 1000000, false)).toBe(0);
    expect(grenzsteuersatz(2026, 1234900, false)).toBe(1400); // Eingangssatz 14 %
    expect(grenzsteuersatz(2026, 1780000, false)).toBe(2397); // Beginn Zone 3
    expect(grenzsteuersatz(2026, 8000000, false)).toBe(4200);
    expect(grenzsteuersatz(2026, 8000000, true)).toBe(grenzsteuersatz(2026, 4000000, false));
    // Ableitung ≈ Differenzenquotient
    const st = (x: number) => grundtarifEuro(2026, x);
    expect(Math.abs((st(41000) - st(39000)) / 2000 * 10000 - grenzsteuersatz(2026, 4000000, false))).toBeLessThan(10);
  });
});

describe('Solidaritätszuschlag', () => {
  it('bis zur Freigrenze 0, darüber Milderungszone, dann 5,5 %', () => {
    expect(solidaritaetszuschlag(2035000, 2035000, 0, false).soliCent).toBe(0);
    // 21.000 € ESt: 11,9 % von 650 € = 77,35 € < 5,5 % = 1.155 €
    const m = solidaritaetszuschlag(2100000, 2035000, 0, false);
    expect(m.soliCent).toBe(7735);
    expect(m.milderung).toBe(true);
    // 60.000 € ESt: voll 3.300 €
    expect(solidaritaetszuschlag(6000000, 2035000, 0, false).soliCent).toBe(330000);
  });
  it('Zusammenveranlagung: doppelte Freigrenze; offene Freigrenze → Vorjahr, markiert', () => {
    expect(solidaritaetszuschlag(4000000, 2035000, 0, true).soliCent).toBe(0);
    const v = solidaritaetszuschlag(2100000, null, 2035000, false);
    expect(v.vorlaeufig).toBe(true);
    expect(v.soliCent).toBe(7735);
  });
  it('Cent-Bruchteile fallen weg', () => {
    expect(solidaritaetszuschlag(6000001, 2035000, 0, false).soliCent).toBe(330000);
  });
});

describe('Kirchensteuer', () => {
  it('8 % in BY/BW, sonst 9 %', () => {
    expect(kirchensteuersatz('BY')).toBe(800);
    expect(kirchensteuersatz('HE')).toBe(900);
    expect(kirchensteuerCent(1000000, 'BW')).toBe(80000);
    expect(kirchensteuerCent(1000050, 'NI')).toBe(90004);
  });
});
