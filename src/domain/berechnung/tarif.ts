/**
 * Einkommensteuertarif § 32a EStG je Jahr, Splitting, Grenzsteuersatz, Solidaritätszuschlag
 * und Kirchensteuer (SPEC 6.3 Stufen 6 und 8). Reine Funktionen.
 *
 * Die Koeffizienten stehen wörtlich wie im Gesetz (Hundertstel Euro). Gerechnet wird mit
 * ganzen Zahlen (BigInt), damit die Abrundung auf volle Euro (§ 32a Abs. 1 Satz 6) exakt ist.
 * TODO Oli prüfen: Tarifformeln freigeben (Status bis dahin „ungeprueft“; 2027 „entwurf“).
 */
import type { Bundesland } from '../typen';
import type { Jahreswert } from '../jahreswerte';

/** Zone 2: (a · y + 1.400) · y; Zone 3: (b · z + 2.397) · z + c; Zone 4/5/6: satz · x − abzug */
export interface TarifFormel {
  /** Grundfreibetrag in Euro (Zone 1 bis einschließlich) */
  gfb: number;
  /** Ende Zone 2 (einschließlich), Euro */
  ende2: number;
  /** Koeffizient a in Hundertstel (914,51 → 91451) */
  a: number;
  /** Ende Zone 3 (einschließlich), Euro */
  ende3: number;
  b: number;
  /** Konstante c in Hundertstel Euro */
  c: number;
  /** Lineare Zonen ab Ende Zone 3: von (einschließlich), Satz in Prozent, Abzug in Hundertstel Euro */
  linear: readonly { ab: number; satzProzent: number; abzug: number }[];
}

const QUELLE_32A = '§ 32a Abs. 1 EStG';

export const TARIF: Record<number, Jahreswert<TarifFormel>> = {
  2023: {
    wert: { gfb: 10908, ende2: 15999, a: 97918, ende3: 62809, b: 19259, c: 96653, linear: [{ ab: 62810, satzProzent: 42, abzug: 997298 }, { ab: 277826, satzProzent: 45, abzug: 1830773 }] },
    status: 'ungeprueft',
    quelle: `${QUELLE_32A} i. d. F. Inflationsausgleichsgesetz vom 08.12.2022`,
  },
  2024: {
    wert: { gfb: 11784, ende2: 17005, a: 95480, ende3: 66760, b: 18119, c: 99121, linear: [{ ab: 66761, satzProzent: 42, abzug: 1063631 }, { ab: 277826, satzProzent: 45, abzug: 1897106 }] },
    status: 'ungeprueft',
    quelle: `${QUELLE_32A} i. d. F. Gesetz zur steuerlichen Freistellung des Existenzminimums 2024 (BGBl. 2024 I Nr. 386)`,
  },
  2025: {
    wert: { gfb: 12096, ende2: 17443, a: 93230, ende3: 68480, b: 17664, c: 101513, linear: [{ ab: 68481, satzProzent: 42, abzug: 1091192 }, { ab: 277826, satzProzent: 45, abzug: 1924667 }] },
    status: 'ungeprueft',
    quelle: `${QUELLE_32A} i. d. F. Steuerfortentwicklungsgesetz`,
  },
  2026: {
    wert: { gfb: 12348, ende2: 17799, a: 91451, ende3: 69878, b: 17310, c: 103487, linear: [{ ab: 69879, satzProzent: 42, abzug: 1113563 }, { ab: 277826, satzProzent: 45, abzug: 1947038 }] },
    status: 'ungeprueft',
    quelle: `${QUELLE_32A} i. d. F. Steuerfortentwicklungsgesetz`,
  },
  2027: {
    wert: {
      gfb: 12564, ende2: 17799, a: 95224, ende3: 70600, b: 17074, c: 99386,
      linear: [{ ab: 70601, satzProzent: 42, abzug: 1124173 }, { ab: 250000, satzProzent: 45, abzug: 1874170 }, { ab: 280000, satzProzent: 47, abzug: 2434168 }],
    },
    status: 'entwurf',
    quelle: 'Einkommensteuerreformgesetz 2027, Regierungsentwurf vom 02.09.2026, noch nicht verkündet',
  },
};

export function tarifFormel(jahr: number): Jahreswert<TarifFormel> {
  const t = TARIF[jahr];
  if (!t) throw new Error(`Für ${jahr} ist kein Tarif hinterlegt.`);
  return t;
}

const floorDiv = (a: bigint, b: bigint) => (a >= 0n ? a / b : -((-a + b - 1n) / b));

/** Tarifliche Einkommensteuer (Grundtarif) in Euro für ein zvE in Euro (wird auf volle Euro abgerundet). */
export function grundtarifEuro(jahr: number, zveEuro: number): number {
  const t = tarifFormel(jahr).wert;
  const x = Math.floor(zveEuro);
  if (x <= t.gfb) return 0;
  if (x <= t.ende2) {
    // (a/100 · d/10⁴ + 1.400) · d/10⁴ = (a·d + 1.400·10⁶) · d / 10¹⁰
    const d = BigInt(x - t.gfb);
    return Number(floorDiv((BigInt(t.a) * d + 1_400_000_000n) * d, 10_000_000_000n));
  }
  if (x <= t.ende3) {
    // (b/100 · d/10⁴ + 2.397) · d/10⁴ + c/100 = ((b·d + 2.397·10⁶) · d + c·10⁸) / 10¹⁰
    const d = BigInt(x - t.ende2);
    return Number(floorDiv((BigInt(t.b) * d + 2_397_000_000n) * d + BigInt(t.c) * 100_000_000n, 10_000_000_000n));
  }
  let zone = t.linear[0];
  for (const l of t.linear) if (x >= l.ab) zone = l;
  return Number(floorDiv(BigInt(zone.satzProzent) * BigInt(x) - BigInt(zone.abzug), 100n));
}

/** Einkommensteuer nach Grund- oder Splittingtarif (§ 32a Abs. 5) in Cent; zvE in Cent. */
export function tarifCent(jahr: number, zveCent: number, splitting: boolean): number {
  const zveEuro = Math.floor(Math.max(0, zveCent) / 100);
  if (!splitting) return grundtarifEuro(jahr, zveEuro) * 100;
  return 2 * grundtarifEuro(jahr, Math.floor(zveEuro / 2)) * 100;
}

/**
 * Grenzsteuersatz der Einkommensteuer (Ableitung der Tarifformel) in Hundertstel-Prozent.
 * Zone 2: (2a·y + 1.400) / 10⁴, Zone 3: (2b·z + 2.397) / 10⁴. Beim Splitting an der Hälfte des zvE.
 */
export function grenzsteuersatz(jahr: number, zveCent: number, splitting: boolean): number {
  const t = tarifFormel(jahr).wert;
  const x = Math.floor(Math.max(0, zveCent) / 100 / (splitting ? 2 : 1));
  if (x <= t.gfb) return 0;
  if (x <= t.ende2) return Math.round(((2 * (t.a / 100) * ((x - t.gfb) / 10000) + 1400) / 10000) * 10000);
  if (x <= t.ende3) return Math.round(((2 * (t.b / 100) * ((x - t.ende2) / 10000) + 2397) / 10000) * 10000);
  let zone = t.linear[0];
  for (const l of t.linear) if (x >= l.ab) zone = l;
  return zone.satzProzent * 100;
}

/* ---------- Solidaritätszuschlag ---------- */

export interface SoliErgebnis {
  soliCent: number;
  /** Freigrenze, die angesetzt wurde (Cent); bei Zusammenveranlagung verdoppelt */
  freigrenzeCent: number;
  milderung: boolean;
  /** true, wenn für das Jahr keine Freigrenze feststeht und die des Vorjahres verwendet wurde */
  vorlaeufig: boolean;
}

/**
 * Solidaritätszuschlag (§§ 3, 4 SolZG 1995): 5,5 % der Bemessungsgrundlage, nicht über
 * 11,9 % des Unterschieds zur Freigrenze (Milderungszone); bis zur Freigrenze 0.
 * Bruchteile eines Cents bleiben außer Ansatz (§ 4 Satz 3 SolZG).
 * Ist die Freigrenze eines Jahres noch offen (2027), wird die des Vorjahres verwendet und markiert.
 */
export function solidaritaetszuschlag(bmgCent: number, freigrenzeEinzelCent: number | null, vorjahrFreigrenzeCent: number, zusammen: boolean): SoliErgebnis {
  const fg = (freigrenzeEinzelCent ?? vorjahrFreigrenzeCent) * (zusammen ? 2 : 1);
  const vorlaeufig = freigrenzeEinzelCent === null;
  if (bmgCent <= fg) return { soliCent: 0, freigrenzeCent: fg, milderung: false, vorlaeufig };
  const voll = Math.floor((bmgCent * 55) / 1000);
  const mild = Math.floor(((bmgCent - fg) * 119) / 1000);
  return { soliCent: Math.min(voll, mild), freigrenzeCent: fg, milderung: mild < voll, vorlaeufig };
}

/* ---------- Kirchensteuer ---------- */

/** Kirchensteuersatz in Hundertstel-Prozent: 8 % in Bayern und Baden-Württemberg, sonst 9 %. */
export function kirchensteuersatz(land: Bundesland): number {
  return land === 'BY' || land === 'BW' ? 800 : 900;
}

/** Kirchensteuer auf die Bemessungsgrundlage (§ 51a EStG), auf volle Cent abgerundet. Ohne Kappung. TODO Oli prüfen */
export function kirchensteuerCent(bmgCent: number, land: Bundesland): number {
  return Math.floor((Math.max(0, bmgCent) * kirchensteuersatz(land)) / 10000);
}
