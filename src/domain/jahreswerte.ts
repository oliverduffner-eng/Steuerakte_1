/**
 * Steuerliche Jahreswerte (SPEC.md, Abschnitt 8).
 *
 * Jeder Wert hat einen Status:
 * - "geprueft": von Oli bestätigt (SPEC 8.1, bestätigt am 19.12.2026)
 * - "entwurf": aus einem Gesetzentwurf, noch nicht verkündet
 * - "ungeprueft": noch nicht von Oli bestätigt
 *
 * Alle Werte aus SPEC 8.1 (Phase 4). Werte, die nicht in SPEC 8.1 stehen, haben den
 * Status "ungeprueft" und sind mit TODO Oli prüfen markiert.
 */

import { formatEuro, formatProzent } from './geld';

export type WertStatus = 'ungeprueft' | 'entwurf' | 'geprueft';

export interface Jahreswert<T> {
  wert: T;
  status: WertStatus;
  quelle: string;
}

/** Steuerjahre, für die die App Werte kennt. Neue Jahre kommen per App-Update. */
export const UNTERSTUETZTE_JAHRE = [2023, 2024, 2025, 2026, 2027] as const;
export type Steuerjahr = (typeof UNTERSTUETZTE_JAHRE)[number];

export function istUnterstuetztesJahr(jahr: number): jahr is Steuerjahr {
  return (UNTERSTUETZTE_JAHRE as readonly number[]).includes(jahr);
}

/** Nächstliegendes unterstütztes Jahr (für die Vorauswahl in der Kopfzeile). */
export function naechstesUnterstuetztesJahr(jahr: number): Steuerjahr {
  const erstes = UNTERSTUETZTE_JAHRE[0];
  const letztes = UNTERSTUETZTE_JAHRE[UNTERSTUETZTE_JAHRE.length - 1];
  if (jahr <= erstes) return erstes;
  if (jahr >= letztes) return letztes;
  return jahr as Steuerjahr;
}

export interface Entfernungspauschale {
  /** Satz je vollem Entfernungskilometer und Arbeitstag für die ersten 20 km, in Cent */
  bis20KmCent: number;
  /** Satz ab dem 21. Kilometer, in Cent */
  ab21KmCent: number;
  /** Höchstbetrag im Jahr, wenn kein eigener oder überlassener Pkw genutzt wird, in Cent */
  hoechstbetragOhnePkwCent: number;
}

export interface HomeofficePauschale {
  jeTagCent: number;
  hoechstbetragCent: number;
}

export interface Kleinunternehmergrenzen {
  /** Gesamtumsatz im Vorjahr höchstens */
  vorjahrCent: number;
  /** Gesamtumsatz im laufenden Jahr höchstens (bis 2024: voraussichtlich; ab 2025: tatsächlich) */
  laufendCent: number;
}

export interface SatzMitHoechstbetrag {
  /** Hundertstel-Prozent (2000 = 20 %) */
  satzProzent: number;
  hoechstbetragCent: number;
}

export interface EinzelZusammen {
  einzelCent: number;
  zusammenCent: number;
}

export interface WerteJeJahr {
  arbeitnehmerPauschbetragCent: Jahreswert<number>;
  uebungsleiterFreibetragCent: Jahreswert<number>;
  ehrenamtspauschaleCent: Jahreswert<number>;
  kleinunternehmer: Jahreswert<Kleinunternehmergrenzen>;
  entfernungspauschale: Jahreswert<Entfernungspauschale>;
  homeofficePauschale: Jahreswert<HomeofficePauschale>;
  /** Jahrespauschale häusliches Arbeitszimmer (nur bei Mittelpunkt), je vollem Monat ohne Voraussetzungen 1/12 weniger */
  arbeitszimmerJahrespauschaleCent: Jahreswert<number>;
  kontofuehrungCent: Jahreswert<number>;
  /** GWG-Grenze netto; brutto = netto × 1,19 für Arbeitnehmer und Kleinunternehmer */
  gwgGrenzeNettoCent: Jahreswert<number>;
  verpflegung: Jahreswert<{ ueber8hCent: number; tag24hCent: number }>;
  /** Telefon/Internet ohne Einzelnachweis: Anteil und Monatshöchstbetrag */
  telefonPauschal: Jahreswert<{ anteilProzent: number; hoechstJeMonatCent: number }>;
  /** Bewirtung aus geschäftlichem Anlass: abziehbarer Anteil; Betragsgrenze für die vereinfachte Rechnung (Kleinbetrag) */
  bewirtung: Jahreswert<{ abzugProzent: number; kleinbetragCent: number }>;
  grundfreibetragCent: Jahreswert<number>;
  /** Soli-Freigrenze (Einzelveranlagung, auf die Einkommensteuer bezogen); null = noch offen */
  soliFreigrenzeCent: Jahreswert<number | null>;
  sonderausgabenPauschbetrag: Jahreswert<EinzelZusammen>;
  handwerker35a: Jahreswert<SatzMitHoechstbetrag>;
  haushaltsnah35a: Jahreswert<SatzMitHoechstbetrag>;
  kinderbetreuung: Jahreswert<SatzMitHoechstbetrag>;
  sparerPauschbetrag: Jahreswert<EinzelZusammen>;
  altersvorsorgeHoechstbetrag10aCent: Jahreswert<number>;
  /** Altersvorsorgedepot (ab 2027): null = gibt es in dem Jahr nicht */
  altersvorsorgedepot: Jahreswert<{ text: string } | null>;
}

const ANPB_QUELLE = '§ 9a Satz 1 Nr. 1 Buchst. a EStG';
const EP_QUELLE = '§ 9 Abs. 1 Satz 3 Nr. 4 EStG; SPEC 8.1 (von Oli bestätigt)';
const HO_QUELLE = '§ 4 Abs. 5 Satz 1 Nr. 6c EStG; SPEC 8.1 (von Oli bestätigt)';

const EP_STAFFEL: Jahreswert<Entfernungspauschale> = {
  wert: { bis20KmCent: 30, ab21KmCent: 38, hoechstbetragOhnePkwCent: 450000 },
  status: 'geprueft',
  quelle: EP_QUELLE,
};
const EP_EINHEITLICH: Jahreswert<Entfernungspauschale> = {
  wert: { bis20KmCent: 38, ab21KmCent: 38, hoechstbetragOhnePkwCent: 450000 },
  status: 'geprueft',
  quelle: EP_QUELLE,
};
const HO: Jahreswert<HomeofficePauschale> = {
  wert: { jeTagCent: 600, hoechstbetragCent: 126000 },
  status: 'geprueft',
  quelle: HO_QUELLE,
};

const UL_QUELLE = '§ 3 Nr. 26 EStG; SPEC 8.1 (von Oli bestätigt)';
const EA_QUELLE = '§ 3 Nr. 26a EStG; SPEC 8.1 (von Oli bestätigt)';
const KU_QUELLE = '§ 19 Abs. 1 UStG; SPEC 8.1 (von Oli bestätigt)';
const g = <T>(wert: T, quelle: string): Jahreswert<T> => ({ wert, status: 'geprueft', quelle });
const KU_ALT = g({ vorjahrCent: 2200000, laufendCent: 5000000 }, KU_QUELLE);
const KU_NEU = g({ vorjahrCent: 2500000, laufendCent: 10000000 }, KU_QUELLE);

const ENTWURF_2027 = 'Einkommensteuerreformgesetz 2027, Regierungsentwurf (1. Lesung 08.10.2026), noch nicht verkündet';
const e = <T>(wert: T): Jahreswert<T> => ({ wert, status: 'entwurf', quelle: ENTWURF_2027 });

/** Weitere Werte aus SPEC 8.1 (von Oli bestätigt am 19.12.2026). */
function weitere(jahr: Steuerjahr): Omit<WerteJeJahr, 'arbeitnehmerPauschbetragCent' | 'uebungsleiterFreibetragCent' | 'ehrenamtspauschaleCent' | 'kleinunternehmer' | 'entfernungspauschale' | 'homeofficePauschale'> {
  const sp = '§ 10c EStG';
  return {
    // TODO Oli prüfen: steht in SPEC nur als Kategorie („[Oli prüfen]“); Wert aus dem Gesetz (JStG 2022, ab 2023)
    arbeitszimmerJahrespauschaleCent: { wert: 126000, status: 'ungeprueft', quelle: '§ 4 Abs. 5 Satz 1 Nr. 6b Satz 3 und 4 EStG i. d. F. JStG 2022; § 9 Abs. 5 Satz 1 EStG' },
    kontofuehrungCent: g(1600, 'Verwaltungspraxis (pauschal ohne Nachweis); SPEC 8.1'),
    gwgGrenzeNettoCent: g(80000, '§ 6 Abs. 2 Satz 1 EStG; SPEC 8.1'),
    verpflegung: g({ ueber8hCent: 1400, tag24hCent: 2800 }, '§ 9 Abs. 4a Satz 3 EStG; SPEC 8.1'),
    // TODO Oli prüfen: steht nicht in SPEC 8.1 (dort nur im Rechner 8.3 als [Oli prüfen])
    telefonPauschal: { wert: { anteilProzent: 2000, hoechstJeMonatCent: 2000 }, status: 'ungeprueft', quelle: 'R 9.1 Abs. 5 Satz 4 LStR (Verwaltungspraxis)' },
    // TODO Oli prüfen: steht nicht in SPEC 8.1; Werte aus dem Gesetz
    bewirtung: { wert: { abzugProzent: 7000, kleinbetragCent: 25000 }, status: 'ungeprueft', quelle: '§ 4 Abs. 5 Satz 1 Nr. 2 EStG; § 33 UStDV; BMF vom 19.11.2025' },
    grundfreibetragCent:
      jahr === 2027 ? e(1256400) : g({ 2023: 1090800, 2024: 1178400, 2025: 1209600, 2026: 1234800 }[jahr], '§ 32a Abs. 1 Satz 2 Nr. 1 EStG; SPEC 8.1'),
    soliFreigrenzeCent:
      jahr === 2027
        ? { wert: null, status: 'ungeprueft', quelle: 'Noch offen, wird eingetragen, sobald sie feststeht (Oli, 19.12.2026)' }
        : g({ 2023: 1754300, 2024: 1813000, 2025: 1995000, 2026: 2035000 }[jahr], '§ 3 Abs. 3 SolZG 1995; SPEC 8.1'),
    sonderausgabenPauschbetrag: g({ einzelCent: 3600, zusammenCent: 7200 }, `${sp}; SPEC 8.1`),
    handwerker35a: jahr === 2027 ? e({ satzProzent: 1500, hoechstbetragCent: 90000 }) : g({ satzProzent: 2000, hoechstbetragCent: 120000 }, '§ 35a Abs. 3 EStG; SPEC 8.1'),
    haushaltsnah35a:
      jahr === 2027
        ? { wert: { satzProzent: 2000, hoechstbetragCent: 400000 }, status: 'ungeprueft', quelle: '§ 35a Abs. 2 EStG; für 2027 laut SPEC 8.1 offen, vorläufig Wert 2026' }
        : g({ satzProzent: 2000, hoechstbetragCent: 400000 }, '§ 35a Abs. 2 EStG; SPEC 8.1'),
    kinderbetreuung:
      jahr <= 2024 ? g({ satzProzent: 6667, hoechstbetragCent: 400000 }, '§ 10 Abs. 1 Nr. 5 EStG a. F.; SPEC 8.1') : g({ satzProzent: 8000, hoechstbetragCent: 480000 }, '§ 10 Abs. 1 Nr. 5 EStG i. d. F. JStG 2024; SPEC 8.1'),
    sparerPauschbetrag: g({ einzelCent: 100000, zusammenCent: 200000 }, '§ 20 Abs. 9 EStG; SPEC 8.1'),
    // 2027: Altersvorsorgereformgesetz verkündet (BGBl. 2026 I Nr. 156): 1.800 € Eigenbeitrag zuzüglich der zustehenden Zulage.
    // TODO Oli prüfen: SPEC 8.1 nannte 2.340 € (= 1.800 € + 540 € Grundzulage); die Kinderzulage erhöht den Betrag zusätzlich.
    altersvorsorgeHoechstbetrag10aCent:
      jahr === 2027
        ? { wert: 180000, status: 'ungeprueft', quelle: '§ 10a Abs. 1 EStG i. d. F. Altersvorsorgereformgesetz (BGBl. 2026 I Nr. 156): 1.800 € zuzüglich Zulage' }
        : g(210000, '§ 10a Abs. 1 EStG; SPEC 8.1'),
    altersvorsorgedepot:
      jahr === 2027
        ? g({ text: 'Zulage 50 % auf die ersten 360 €, 25 % auf weitere 1.440 €, höchstens 540 €; Kinderzulage bis 300 €' }, 'Altersvorsorgereformgesetz, BGBl. 2026 I Nr. 156 (verkündet); SPEC 8.1')
        : g(null, 'Altersvorsorgedepot erst ab 2027'),
  };
}

const WERTE: Record<Steuerjahr, WerteJeJahr> = {
  2023: {
    ...weitere(2023),
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: `${ANPB_QUELLE} i. d. F. JStG 2022` },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_ALT,
  },
  2024: {
    ...weitere(2024),
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_ALT,
  },
  2025: {
    ...weitere(2025),
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_STAFFEL,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(300000, UL_QUELLE),
    ehrenamtspauschaleCent: g(84000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
  2026: {
    ...weitere(2026),
    arbeitnehmerPauschbetragCent: { wert: 123000, status: 'geprueft', quelle: ANPB_QUELLE },
    entfernungspauschale: EP_EINHEITLICH,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(330000, UL_QUELLE),
    ehrenamtspauschaleCent: g(96000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
  2027: {
    ...weitere(2027),
    arbeitnehmerPauschbetragCent: {
      wert: 143000,
      status: 'entwurf',
      quelle: ENTWURF_2027,
    },
    entfernungspauschale: EP_EINHEITLICH,
    homeofficePauschale: HO,
    uebungsleiterFreibetragCent: g(330000, UL_QUELLE),
    ehrenamtspauschaleCent: g(96000, EA_QUELLE),
    kleinunternehmer: KU_NEU,
  },
};

export function jahreswerte(jahr: number): WerteJeJahr {
  if (!istUnterstuetztesJahr(jahr)) {
    throw new Error(`Für ${jahr} liegen keine Jahreswerte vor.`);
  }
  return WERTE[jahr];
}

/* ---------- Werte für die Steuerberechnung (Phase 5, SPEC 6.3) ---------- */
// TODO Oli prüfen: Alle Werte dieses Abschnitts stehen nicht in SPEC 8.1 (dort „liefert Oli“).
// Recherche Claude 21.12.2026 nach Gesetzestext; Status „ungeprueft“, Entwurfswerte 2027 „entwurf“.

export interface Berechnungswerte {
  /** Höchstbetrag Basisvorsorge (§ 10 Abs. 3 Satz 1 EStG = Höchstbeitrag knappschaftliche RV), einzeln */
  basisvorsorgeHoechstCent: Jahreswert<number>;
  /** Höchstbetrag sonstige Vorsorge (§ 10 Abs. 4 EStG): mit steuerfreien Zuschüssen / ohne */
  sonstigeVorsorge: Jahreswert<{ mitZuschussCent: number; ohneZuschussCent: number }>;
  /** Übliche Annahme Arbeitstage (5-Tage-Woche) für die Pendler-Rechenhilfe; nicht gesetzlich, TODO Oli prüfen */
  pendlerTagePauschal: Jahreswert<number>;
  /** Kinderfreibetrag je Elternteil (§ 32 Abs. 6 Satz 1): sächliches Existenzminimum und BEA-Freibetrag */
  kinderfreibetrag: Jahreswert<{ saechlichCent: number; beaCent: number }>;
  kindergeldJeMonatCent: Jahreswert<number>;
  /** § 24b: Grundbetrag und Erhöhung je weiterem Kind */
  alleinerziehend: Jahreswert<{ grundCent: number; jeWeiteresKindCent: number }>;
  /** § 33a Abs. 1: Höchstbetrag (= Grundfreibetrag) und anrechnungsfreie eigene Einkünfte/Bezüge */
  unterhalt33a: Jahreswert<{ hoechstCent: number; anrechnungsfreiCent: number }>;
  /** § 10 Abs. 1a Nr. 1: Realsplitting-Höchstbetrag (zzgl. Basis-KV/PV des Empfängers) */
  realsplittingHoechstCent: Jahreswert<number>;
  /** § 33b Abs. 3: Behinderten-Pauschbetrag je GdB (20–100) und für hilflose/blinde Menschen */
  behinderung: Jahreswert<{ jeGdb: Record<number, number>; hilflosBlindCent: number }>;
  /** § 33b Abs. 6: Pflege-Pauschbetrag Pflegegrad 2, 3, 4/5 */
  pflegePauschbetrag: Jahreswert<{ pg2Cent: number; pg3Cent: number; pg45Cent: number }>;
  /** § 33 Abs. 2a: behinderungsbedingte Fahrtkosten-Pauschale */
  fahrtkostenBehinderung: Jahreswert<{ gdb80Cent: number; agBlHCent: number }>;
  /** § 33 Abs. 3: zumutbare Belastung (Stufen und Prozentsätze in Hundertstel-Prozent) */
  zumutbar: Jahreswert<{ stufe1BisCent: number; stufe2BisCent: number; saetze: { ohneKindEinzel: number[]; ohneKindZusammen: number[]; einZweiKinder: number[]; dreiKinder: number[] } }>;
  /** § 10b Abs. 1: Spenden höchstens 20 % des Gesamtbetrags der Einkünfte */
  spendenProzent: Jahreswert<number>;
  /** § 34g / § 10b Abs. 2: Parteispenden-Höchstbetrag je Stufe (einzeln, verdoppelt bei Zusammenveranlagung) */
  parteispendenCent: Jahreswert<number>;
  /** § 10 Abs. 1 Nr. 9: Schulgeld 30 %, höchstens je Kind */
  schulgeld: Jahreswert<{ satzProzent: number; hoechstCent: number }>;
  /** § 10 Abs. 1 Nr. 7: erste Berufsausbildung höchstens */
  erstausbildungCent: Jahreswert<number>;
  /** § 35a Abs. 1: Minijob im Haushalt */
  minijob35a: Jahreswert<{ satzProzent: number; hoechstbetragCent: number }>;
  /** § 32d Abs. 1: Abgeltungsteuersatz (Hundertstel-Prozent) */
  abgeltungsteuerProzent: Jahreswert<number>;
  /** § 10 Abs. 1 Nr. 3 Satz 4: Kürzung KV-Beiträge mit Krankengeldanspruch */
  kvKrankengeldKuerzungProzent: Jahreswert<number>;
  /** § 84, § 85 EStG: Grundzulage, Kinderzulage (Geburt ab 2008 / vorher) */
  altersvorsorgeZulage: Jahreswert<{ grundCent: number; kindAb2008Cent: number; kindVor2008Cent: number }>;
  /** Ab 2027 (Altersvorsorgereformgesetz): beitragsabhängige Grundzulage in zwei Stufen, Kinderzulage bis zum Eigenbeitrag */
  altersvorsorgeZulage2027: Jahreswert<{ stufe1BisCent: number; stufe1Prozent: number; stufe2BisCent: number; stufe2Prozent: number; kindHoechstCent: number } | null>;
}

const BW_Q = 'Recherche nach Gesetzestext (Claude, 21.12.2026), nicht in SPEC 8.1';
const u = <T>(wert: T, quelle: string): Jahreswert<T> => ({ wert, status: 'ungeprueft', quelle: `${quelle}; ${BW_Q}` });

export function berechnungswerte(jahr: number): Berechnungswerte {
  if (!istUnterstuetztesJahr(jahr)) throw new Error(`Für ${jahr} liegen keine Jahreswerte vor.`);
  const gfb = jahreswerte(jahr).grundfreibetragCent;
  return {
    basisvorsorgeHoechstCent:
      jahr === 2027
        ? { wert: 3082600, status: 'ungeprueft', quelle: '§ 10 Abs. 3 EStG; Wert 2027 noch nicht bekannt, vorläufig 2026' }
        : u({ 2023: 2652800, 2024: 2756600, 2025: 2934400, 2026: 3082600 }[jahr], '§ 10 Abs. 3 Satz 1 EStG'),
    sonstigeVorsorge: u({ mitZuschussCent: 190000, ohneZuschussCent: 280000 }, '§ 10 Abs. 4 Satz 1 und 2 EStG'),
    pendlerTagePauschal: u(230, 'keine gesetzliche Zahl; übliche Annahme für eine 5-Tage-Woche (Oli 22.12.2026: „jeder weiß, dass man 230 Tage ansetzen kann“)'),
    kinderfreibetrag:
      jahr === 2027
        ? { wert: { saechlichCent: 356400, beaCent: 146400 }, status: 'entwurf', quelle: ENTWURF_2027 }
        : u({ saechlichCent: { 2023: 301200, 2024: 330600, 2025: 333600, 2026: 341400 }[jahr], beaCent: 146400 }, '§ 32 Abs. 6 Satz 1 EStG'),
    kindergeldJeMonatCent:
      jahr === 2027
        ? { wert: 25900, status: 'ungeprueft', quelle: '§ 66 Abs. 1 EStG; Wert 2027 noch nicht bekannt, vorläufig 2026' }
        : u({ 2023: 25000, 2024: 25000, 2025: 25500, 2026: 25900 }[jahr], '§ 66 Abs. 1 EStG'),
    alleinerziehend: u({ grundCent: 426000, jeWeiteresKindCent: 24000 }, '§ 24b Abs. 2 EStG'),
    unterhalt33a: { wert: { hoechstCent: gfb.wert, anrechnungsfreiCent: 62400 }, status: gfb.status === 'entwurf' ? 'entwurf' : 'ungeprueft', quelle: `§ 33a Abs. 1 Satz 1 und 5 EStG (Höchstbetrag = Grundfreibetrag); ${BW_Q}` },
    realsplittingHoechstCent: u(1380500, '§ 10 Abs. 1a Nr. 1 EStG'),
    behinderung: u(
      { jeGdb: { 20: 38400, 30: 62000, 40: 86000, 50: 114000, 60: 144000, 70: 178000, 80: 212000, 90: 246000, 100: 284000 }, hilflosBlindCent: 740000 },
      '§ 33b Abs. 3 EStG',
    ),
    pflegePauschbetrag: u({ pg2Cent: 60000, pg3Cent: 110000, pg45Cent: 180000 }, '§ 33b Abs. 6 EStG'),
    fahrtkostenBehinderung: u({ gdb80Cent: 90000, agBlHCent: 450000 }, '§ 33 Abs. 2a EStG'),
    zumutbar: u(
      {
        stufe1BisCent: 1534000,
        stufe2BisCent: 5113000,
        saetze: { ohneKindEinzel: [500, 600, 700], ohneKindZusammen: [400, 500, 600], einZweiKinder: [200, 300, 400], dreiKinder: [100, 100, 200] },
      },
      '§ 33 Abs. 3 EStG; stufenweise Berechnung nach BFH vom 19.01.2017, VI R 75/14',
    ),
    spendenProzent: u(2000, '§ 10b Abs. 1 Satz 1 Nr. 1 EStG'),
    parteispendenCent: u(165000, '§ 34g Satz 2, § 10b Abs. 2 EStG'),
    schulgeld: u({ satzProzent: 3000, hoechstCent: 500000 }, '§ 10 Abs. 1 Nr. 9 EStG'),
    erstausbildungCent: u(600000, '§ 10 Abs. 1 Nr. 7 EStG'),
    minijob35a: u({ satzProzent: 2000, hoechstbetragCent: 51000 }, '§ 35a Abs. 1 EStG'),
    abgeltungsteuerProzent: u(2500, '§ 32d Abs. 1 EStG'),
    kvKrankengeldKuerzungProzent: u(400, '§ 10 Abs. 1 Nr. 3 Buchst. a Satz 4 EStG'),
    altersvorsorgeZulage:
      jahr === 2027
        ? { wert: { grundCent: 17500, kindAb2008Cent: 30000, kindVor2008Cent: 18500 }, status: 'ungeprueft', quelle: `§ 84, § 85 EStG a. F.; ab 2027 gilt altersvorsorgeZulage2027; ${BW_Q}` }
        : u({ grundCent: 17500, kindAb2008Cent: 30000, kindVor2008Cent: 18500 }, '§ 84, § 85 Abs. 1 EStG'),
    altersvorsorgeZulage2027:
      jahr >= 2027
        ? u({ stufe1BisCent: 36000, stufe1Prozent: 5000, stufe2BisCent: 180000, stufe2Prozent: 2500, kindHoechstCent: 30000 }, '§ 84, § 85 EStG i. d. F. Altersvorsorgereformgesetz, BGBl. 2026 I Nr. 156')
        : { wert: null, status: 'geprueft', quelle: 'erst ab 2027' },
  };
}

export function statusText(status: WertStatus): string | null {
  switch (status) {
    case 'geprueft':
      return null;
    case 'entwurf':
      return 'Gesetzentwurf, noch nicht beschlossen';
    case 'ungeprueft':
      return 'Wert noch nicht geprüft';
  }
}

export interface WertZeile {
  titel: string;
  text: string;
  status: WertStatus;
  quelle: string;
}

/** Alle Jahreswerte eines Jahres als lesbare Zeilen (Ansicht „Jahreswerte“, SPEC 8). */
export function jahreswerteAnzeige(jahr: number): WertZeile[] {
  const w = jahreswerte(jahr);
  // Ganze Euro ohne ",00" (lesbarer), sonst mit Cent
  const eur = (cent: number) => (cent % 100 === 0 ? formatEuro(cent).replace(',00 €', ' €') : formatEuro(cent));
  const pz = formatProzent;
  const z = <T>(titel: string, j: Jahreswert<T>, f: (x: T) => string): WertZeile => ({ titel, text: f(j.wert), status: j.status, quelle: j.quelle });
  return [
    z('Arbeitnehmer-Pauschbetrag', w.arbeitnehmerPauschbetragCent, eur),
    z('Entfernungspauschale', w.entfernungspauschale, (x) =>
      x.bis20KmCent === x.ab21KmCent
        ? `${eur(x.bis20KmCent)} je km ab dem 1. km; ohne eigenen Pkw höchstens ${eur(x.hoechstbetragOhnePkwCent)}`
        : `${eur(x.bis20KmCent)} bis 20 km, ${eur(x.ab21KmCent)} ab dem 21. km; ohne eigenen Pkw höchstens ${eur(x.hoechstbetragOhnePkwCent)}`,
    ),
    z('Homeoffice-Pauschale', w.homeofficePauschale, (x) => `${eur(x.jeTagCent)} je Tag, höchstens ${eur(x.hoechstbetragCent)}`),
    z('Arbeitszimmer-Jahrespauschale', w.arbeitszimmerJahrespauschaleCent, (x) => `${eur(x)} im Jahr, je vollem Monat ohne Mittelpunkt ein Zwölftel weniger`),
    z('Kontoführung (pauschal)', w.kontofuehrungCent, eur),
    z('GWG-Grenze', w.gwgGrenzeNettoCent, (x) => `${eur(x)} netto (${eur(Math.round((x * 119) / 100))} brutto)`),
    z('Verpflegung', w.verpflegung, (x) => `über 8 Stunden und An-/Abreisetag ${eur(x.ueber8hCent)}, 24 Stunden ${eur(x.tag24hCent)}`),
    z('Telefon/Internet ohne Nachweis', w.telefonPauschal, (x) => `${pz(x.anteilProzent)} der Rechnung, höchstens ${eur(x.hoechstJeMonatCent)} je Monat`),
    z('Bewirtung (geschäftlich)', w.bewirtung, (x) => `${pz(x.abzugProzent)} abziehbar; über ${eur(x.kleinbetragCent)} strengere Rechnungsangaben`),
    z('Übungsleiterfreibetrag', w.uebungsleiterFreibetragCent, eur),
    z('Ehrenamtspauschale', w.ehrenamtspauschaleCent, eur),
    z('Kleinunternehmergrenzen', w.kleinunternehmer, (x) => `Vorjahr ${eur(x.vorjahrCent)}, laufendes Jahr ${eur(x.laufendCent)}`),
    z('Grundfreibetrag', w.grundfreibetragCent, eur),
    z('Soli-Freigrenze (Einzel)', w.soliFreigrenzeCent, (x) => (x === null ? 'noch offen' : `${eur(x)} Einkommensteuer`)),
    z('Sonderausgaben-Pauschbetrag', w.sonderausgabenPauschbetrag, (x) => `${eur(x.einzelCent)} / ${eur(x.zusammenCent)} (zusammen)`),
    z('§ 35a Handwerker', w.handwerker35a, (x) => `${pz(x.satzProzent)}, höchstens ${eur(x.hoechstbetragCent)}`),
    z('§ 35a haushaltsnahe Dienstleistungen', w.haushaltsnah35a, (x) => `${pz(x.satzProzent)}, höchstens ${eur(x.hoechstbetragCent)}`),
    z('Kinderbetreuung', w.kinderbetreuung, (x) => `${pz(x.satzProzent)} der Kosten, höchstens ${eur(x.hoechstbetragCent)} je Kind`),
    z('Sparer-Pauschbetrag', w.sparerPauschbetrag, (x) => `${eur(x.einzelCent)} / ${eur(x.zusammenCent)} (zusammen)`),
    z('Altersvorsorge § 10a Höchstbetrag', w.altersvorsorgeHoechstbetrag10aCent, eur),
    z('Altersvorsorgedepot', w.altersvorsorgedepot, (x) => (x === null ? 'gibt es erst ab 2027' : x.text)),
    ...berechnungAnzeige(jahr, eur),
  ];
}

function berechnungAnzeige(jahr: number, eur: (c: number) => string): WertZeile[] {
  const b = berechnungswerte(jahr);
  const pz = formatProzent;
  const z = <T>(titel: string, j: Jahreswert<T>, f: (x: T) => string): WertZeile => ({ titel, text: f(j.wert), status: j.status, quelle: j.quelle });
  return [
    z('Basisvorsorge Höchstbetrag', b.basisvorsorgeHoechstCent, (x) => `${eur(x)} (zusammen ${eur(2 * x)})`),
    z('Pendler-Rechenhilfe: Tage pauschal', b.pendlerTagePauschal, (x) => `${x} Arbeitstage`),
    z('Sonstige Vorsorge Höchstbetrag', b.sonstigeVorsorge, (x) => `${eur(x.mitZuschussCent)} mit steuerfreien Zuschüssen, sonst ${eur(x.ohneZuschussCent)}`),
    z('Kinderfreibetrag je Elternteil', b.kinderfreibetrag, (x) => `${eur(x.saechlichCent)} + ${eur(x.beaCent)} (BEA) = ${eur(x.saechlichCent + x.beaCent)}`),
    z('Kindergeld je Monat', b.kindergeldJeMonatCent, eur),
    z('Entlastungsbetrag Alleinerziehende', b.alleinerziehend, (x) => `${eur(x.grundCent)} + ${eur(x.jeWeiteresKindCent)} je weiterem Kind`),
    z('Unterhalt § 33a', b.unterhalt33a, (x) => `höchstens ${eur(x.hoechstCent)}; eigene Einkünfte über ${eur(x.anrechnungsfreiCent)} mindern`),
    z('Realsplitting Höchstbetrag', b.realsplittingHoechstCent, eur),
    z('Behinderten-Pauschbetrag', b.behinderung, (x) => `GdB 50: ${eur(x.jeGdb[50])}, GdB 100: ${eur(x.jeGdb[100])}, hilflos/blind ${eur(x.hilflosBlindCent)}`),
    z('Pflege-Pauschbetrag', b.pflegePauschbetrag, (x) => `PG 2: ${eur(x.pg2Cent)}, PG 3: ${eur(x.pg3Cent)}, PG 4/5: ${eur(x.pg45Cent)}`),
    z('Abgeltungsteuer', b.abgeltungsteuerProzent, pz),
    z('Altersvorsorgezulage', b.altersvorsorgeZulage, (x) => `Grundzulage ${eur(x.grundCent)}, je Kind ${eur(x.kindAb2008Cent)} (vor 2008 geboren: ${eur(x.kindVor2008Cent)})`),
  ];
}
