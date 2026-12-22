/**
 * Steuerberechnung (SPEC 6.3) als reine Funktionen. Schätzung, keine amtliche Berechnung.
 * Ablauf je Veranlagungseinheit (eine Person oder ein zusammen veranlagtes Paar):
 *  1 Summe der Einkünfte → 2 § 24b → Gesamtbetrag der Einkünfte → 3 Sonderausgaben (Vorsorge,
 *  übrige, Pauschbetrag) → 4 außergewöhnliche Belastungen → Einkommen → 5 Kinderfreibeträge
 *  (Günstigerprüfung) → zvE → 6 Tarif mit Progressionsvorbehalt und Fünftelregelung, Kapitalerträge
 *  (Abgeltungsteuer oder Günstigerprüfung) → 7 Steuerermäßigungen § 35a, § 34g → 8 Soli, KiSt →
 *  9 Anrechnung → 10 Erstattung oder Nachzahlung.
 * Alle Werte aus jahreswerte.ts; Vereinfachungen stehen in ENTSCHEIDUNGEN.md (E-54 ff.) und in `hinweise`.
 */
import { wirksamerBetragCent } from '../buchungen';
import { formatEuro } from '../geld';
import { berechnungswerte, jahreswerte, type WertStatus } from '../jahreswerte';
import { summeZeile } from '../lohnsteuer';
import type { BesondererLohnfall, Haushalt, Kapitalertrag, Kind, PersonAngaben, PersonId, Zuordnung } from '../typen';
import { LEERE_ANGABEN } from '../typen';
import { werbungskostenVergleich } from '../werbungskosten';
import { einkuenftePerson, type Datenbestand } from './einkuenfte';
import { grenzsteuersatz, kirchensteuersatz, solidaritaetszuschlag, tarifCent, tarifFormel } from './tarif';

export interface VorauszahlungDaten {
  jahr: number;
  person: Zuordnung;
  estCent: number;
  soliCent: number;
  kistCent: number;
}

export interface Steuerdaten extends Datenbestand {
  kinder: readonly Kind[];
  kapital: readonly Kapitalertrag[];
  lohnfaelle: readonly BesondererLohnfall[];
  angaben: readonly PersonAngaben[];
  vorauszahlungen: readonly VorauszahlungDaten[];
}

export interface Zeile {
  text: string;
  betragCent: number;
}

export interface Stufe {
  id: string;
  titel: string;
  betragCent: number;
  erklaerung: string;
  zeilen: Zeile[];
}

/** Auswertung der Vorsorge-Höchstbeträge und der Kinderbetreuung (Olis Wunsch 22.12.2026) */
export interface VorsorgeAuswertung {
  /** Altersvorsorge § 10 Abs. 1 Nr. 2, Abs. 3: Beiträge inkl. Arbeitgeberanteil */
  basisBeitraegeCent: number;
  basisHoechstCent: number;
  agAnteilCent: number;
  basisAbzugCent: number;
  /** Basis-Kranken- und Pflegeversicherung (nach Zuschüssen und Krankengeld-Kürzung), immer voll abziehbar */
  kvPvBasisCent: number;
  /** sonstige Vorsorge (Zusatz-KV, Haftpflicht, Unfall, BU, Arbeitslosenversicherung …) */
  sonstigeCent: number;
  /** Höchstbetrag § 10 Abs. 4 (Summe der Personen der Einheit) */
  hoechstSonstigeCent: number;
  abzugCent: number;
  /** Teil der sonstigen Vorsorge, der wegen des Höchstbetrags nicht wirkt */
  ohneWirkungCent: number;
  /** Platz bis zum Höchstbetrag (0, wenn ausgeschöpft) */
  restCent: number;
  betreuung: { kindId: string; kind: string; kostenCent: number; abziehbarCent: number; hoechstCent: number; satzProzent: number; zuAlt: boolean }[];
}

/** Günstigerprüfung § 31 je Kind: Steuerersparnis durch die Freibeträge gegen das Kindergeld */
export interface KindVergleich {
  kindId: string;
  kind: string;
  /** Kinderfreibetrag + BEA-Freibetrag dieser Einheit */
  freibetraegeCent: number;
  kindergeldCent: number;
  /** Einkommensteuer-Ersparnis durch die Freibeträge */
  ersparnisCent: number;
  freibetragGuenstiger: boolean;
}

export interface Steuerergebnis {
  personen: PersonId[];
  vorsorge: VorsorgeAuswertung;
  kinder: KindVergleich[];
  splitting: boolean;
  stufen: Stufe[];
  summeEinkuenfteCent: number;
  gesamtbetragCent: number;
  einkommenCent: number;
  zveCent: number;
  /** festzusetzende Einkommensteuer (inkl. Abgeltungsteuer, nach Ermäßigungen, inkl. Kindergeld-Hinzurechnung) */
  estCent: number;
  soliCent: number;
  kistCent: number;
  anrechnung: { estCent: number; soliCent: number; kistCent: number };
  /** positiv = Erstattung, negativ = Nachzahlung */
  ergebnis: { estCent: number; soliCent: number; kistCent: number; gesamtCent: number };
  /** Grenzsteuersatz inkl. Soli und KiSt, Hundertstel-Prozent */
  grenzsteuersatz: number;
  /** Grenzsteuersatz nur ESt (Tarif) */
  grenzsteuersatzEst: number;
  /** tarifliche ESt ÷ zvE, Hundertstel-Prozent */
  durchschnittssteuersatz: number;
  /** ESt ÷ Summe der Einkünfte, Hundertstel-Prozent */
  persoenlicherSteuersatz: number;
  hinweise: string[];
  /** schlechtester Status der verwendeten Jahreswerte */
  wertStatus: WertStatus;
}


const pz = (zaehler: number, nenner: number) => (nenner > 0 ? Math.round((zaehler / nenner) * 10000) : 0);

function angabenVon(d: Steuerdaten, p: PersonId, jahr: number): PersonAngaben {
  return d.angaben.find((a) => a.person === p && a.jahr === jahr) ?? LEERE_ANGABEN(p, jahr);
}

function alterAmJahresbeginn(geburtsdatum: string, jahr: number): number {
  return jahr - Number(geburtsdatum.slice(0, 4)) - 1;
}

/** Anteil eines Eintrags an der Einheit: eigene ganz, „gemeinsam“ ganz bei Zusammenveranlagung, sonst hälftig (§ 26a Abs. 2 EStG). */
function anteil(z: Zuordnung, personen: readonly PersonId[], splitting: boolean): number {
  if (z === 'gemeinsam') return splitting ? 1 : personen.length === 1 ? 0.5 : 1;
  return personen.includes(z) ? 1 : 0;
}

/**
 * Altersvorsorgezulage ab 2027 (Altersvorsorgereformgesetz, BGBl. 2026 I Nr. 156): Grundzulage 50 % der ersten 360 €
 * Eigenbeitrag und 25 % der weiteren bis 1.800 € (höchstens 540 €); Kinderzulage je Kind 100 % des Eigenbeitrags, höchstens
 * 300 € je Kind (voll ab 300 € Eigenbeitrag, DRV 08.05.2026). TODO Oli prüfen: Bemessung je Kind nach § 85 n. F.
 */
export function altersvorsorgezulage2027(
  beitragCent: number,
  kinder: number,
  w: { stufe1BisCent: number; stufe1Prozent: number; stufe2BisCent: number; stufe2Prozent: number; kindHoechstCent: number },
): number {
  const b = Math.max(0, beitragCent);
  const grund = Math.floor((Math.min(b, w.stufe1BisCent) * w.stufe1Prozent) / 10000) + Math.floor((Math.max(0, Math.min(b, w.stufe2BisCent) - w.stufe1BisCent) * w.stufe2Prozent) / 10000);
  return grund + kinder * Math.min(b, w.kindHoechstCent);
}

/** Zumutbare Belastung, stufenweise (§ 33 Abs. 3 EStG; BFH VI R 75/14). */
export function zumutbareBelastung(jahr: number, gdeCent: number, zusammen: boolean, kinder: number): number {
  const z = berechnungswerte(jahr).zumutbar.wert;
  const s = kinder >= 3 ? z.saetze.dreiKinder : kinder >= 1 ? z.saetze.einZweiKinder : zusammen ? z.saetze.ohneKindZusammen : z.saetze.ohneKindEinzel;
  const g = Math.max(0, gdeCent);
  const t1 = Math.min(g, z.stufe1BisCent);
  const t2 = Math.min(Math.max(0, g - z.stufe1BisCent), z.stufe2BisCent - z.stufe1BisCent);
  const t3 = Math.max(0, g - z.stufe2BisCent);
  return Math.floor((t1 * s[0] + t2 * s[1] + t3 * s[2]) / 10000);
}

/** Behinderten-Pauschbetrag (§ 33b Abs. 3): GdB auf Zehner abgerundet, ab 20. */
export function behindertenPauschbetrag(jahr: number, a: Pick<PersonAngaben, 'gdb' | 'merkzeichenHBl'>): number {
  const b = berechnungswerte(jahr).behinderung.wert;
  if (a.merkzeichenHBl) return b.hilflosBlindCent;
  const g = Math.min(100, Math.floor(a.gdb / 10) * 10);
  return g >= 20 ? b.jeGdb[g] ?? 0 : 0;
}

/** Pflege-Pauschbetrag (§ 33b Abs. 6). */
export function pflegePauschbetrag(jahr: number, pflegegrad: number): number {
  const p = berechnungswerte(jahr).pflegePauschbetrag.wert;
  return pflegegrad >= 4 ? p.pg45Cent : pflegegrad === 3 ? p.pg3Cent : pflegegrad === 2 ? p.pg2Cent : 0;
}

/** Behinderungsbedingte Fahrtkosten-Pauschale (§ 33 Abs. 2a). */
export function fahrtkostenPauschale(jahr: number, a: PersonAngaben): number {
  const f = berechnungswerte(jahr).fahrtkostenBehinderung.wert;
  if (a.merkzeichenAG || a.merkzeichenHBl) return f.agBlHCent;
  if (a.gdb >= 80 || (a.gdb >= 70 && a.merkzeichenG)) return f.gdb80Cent;
  return 0;
}

interface TarifKontext {
  jahr: number;
  splitting: boolean;
  /** Einkünfte für den Progressionsvorbehalt (Cent) */
  pvCent: number;
  /** außerordentliche Einkünfte (Fünftelregelung), im zvE enthalten (Cent) */
  fuenftelCent: number;
}

/** Steuer auf ein zvE mit Progressionsvorbehalt (§ 32b) und Fünftelregelung (§ 34), in Cent (volle Euro). */
export function einkommensteuerTarif(zveCent: number, k: TarifKontext): number {
  const t = (x: number) => tarifCent(k.jahr, x, k.splitting);
  // § 32b Abs. 2: besonderer Steuersatz aus zvE + PV-Einkünften, angewandt auf das zvE
  const f = (x: number) => {
    if (x <= 0) return 0;
    if (k.pvCent === 0) return t(x);
    const basis = Math.floor(x / 100) * 100;
    const erweitert = basis + k.pvCent;
    if (erweitert <= 0) return 0;
    const satz = t(erweitert) / erweitert;
    return Math.floor((basis * satz) / 100) * 100;
  };
  const a = Math.min(Math.max(0, k.fuenftelCent), Math.max(0, zveCent));
  if (a === 0) return f(zveCent);
  const rest = zveCent - a;
  // § 34 Abs. 1 Satz 2; bei negativem verbleibendem zvE: Satz 3 (fünffache Steuer auf ein Fünftel des zvE)
  if (rest < 0) return 5 * f(Math.floor(zveCent / 5));
  return f(rest) + 5 * (f(rest + Math.floor(a / 5)) - f(rest));
}

interface Einheit {
  personen: PersonId[];
  splitting: boolean;
}

interface Rohwerte {
  summeEinkuenfte: number;
  zeilenEinkuenfte: Zeile[];
  fuenftel: number;
  pv: number;
  kinderZahl: number;
  kinderMonate: { kind: Kind; monate: number; anteilFaktor: number }[];
}

function rohwerte(d: Steuerdaten, e: Einheit, jahr: number, name: (p: PersonId) => string): Rohwerte {
  const zeilen: Zeile[] = [];
  let summe = 0;
  let fuenftel = 0;
  let pv = 0;
  const anpb = jahreswerte(jahr).arbeitnehmerPauschbetragCent.wert;
  for (const p of e.personen) {
    const ein = einkuenftePerson(d, jahr, p);
    const lf = d.lohnfaelle.filter((l) => l.person === p && l.jahr === jahr);
    const lfSumme = (arten: string[]) => lf.filter((l) => arten.includes(l.art)).reduce((s, l) => s + l.betragCent, 0);
    const z10 = summeZeile(d.lstb, p, jahr, '10');
    const ausserordentlich = z10 + lfSumme(['abfindung', 'mehrjaehrig']);
    const ohneLstb = lfSumme(['ohne_lstb']);
    const weitere = angabenVon(d, p, jahr).weitereEinkuenfteCent;
    // Lohn ohne Steuerabzug gehört zum Arbeitslohn: Pauschbetragsvergleich über den gesamten Lohn (§ 9a Satz 1 Nr. 1)
    const an = ein.arbeitnehmer;
    const lohnGesamt = an.arbeitslohnCent + ohneLstb;
    const vergl = ohneLstb ? werbungskostenVergleich(an.werbungskostenErfasstCent - an.anrechnung.summeCent, jahr, lohnGesamt) : an.vergleich;
    const anCent = ein.hatArbeitnehmer || ohneLstb ? lohnGesamt - vergl.abzugCent : 0;
    const s = ein.summeCent - (ein.hatArbeitnehmer ? an.einkuenfteCent : 0) + anCent + ausserordentlich + weitere;
    summe += s;
    fuenftel += ausserordentlich;
    const pre = e.personen.length > 1 ? `${name(p)}: ` : '';
    if (ein.hatArbeitnehmer || ohneLstb) zeilen.push({ text: `${pre}Arbeitnehmer`, betragCent: anCent });
    if (ausserordentlich) zeilen.push({ text: `${pre}Abfindung / mehrjähriger Arbeitslohn (Fünftelregelung)`, betragCent: ausserordentlich });
    if (ein.vuvCent) zeilen.push({ text: `${pre}Vermietung`, betragCent: ein.vuvCent });
    if (ein.par18.gewinnCent) zeilen.push({ text: `${pre}§ 18 (Gewinn)`, betragCent: ein.par18.gewinnCent });
    if (weitere) zeilen.push({ text: `${pre}weitere Einkünfte (geschätzt)`, betragCent: weitere });
    // Progressionsvorbehalt: Lohnersatz (Zeile 15 + Maske) abzüglich nicht verbrauchtem AN-Pauschbetrag; steuerfreier Lohn (DBA)
    const lohnersatz = summeZeile(d.lstb, p, jahr, '15') + lfSumme(['elterngeld', 'krankengeld', 'alg1', 'kurzarbeitergeld', 'lohnersatz_sonstiges']);
    const dba = summeZeile(d.lstb, p, jahr, '16a') + summeZeile(d.lstb, p, jahr, '16b') + lfSumme(['steuerfrei_dba']);
    const pbRest = vergl.einzelnachweisLohnt ? 0 : Math.max(0, anpb - lohnGesamt);
    pv += Math.max(0, lohnersatz - pbRest) + dba;
  }
  const kinderMonate = d.kinder
    .map((kind) => ({ kind, monate: Math.min(12, Math.max(0, kind.kindergeldMonate[jahr] ?? 0)), anteilFaktor: anteil(kind.zuordnung, e.personen, e.splitting) }))
    .filter((k) => k.monate > 0 && k.anteilFaktor > 0);
  return { summeEinkuenfte: summe, zeilenEinkuenfte: zeilen, fuenftel, pv, kinderZahl: kinderMonate.length, kinderMonate };
}

interface Abzuege {
  sonderausgaben: number;
  zeilenSA: Zeile[];
  /** Erstattungsüberhang Kirchensteuer, wird dem GdE hinzugerechnet (§ 10 Abs. 4b Satz 3) */
  kistUeberhang: number;
  parteispendeErmaessigung: number;
  agb: number;
  zeilenAgb: Zeile[];
  ermaessigung35a: number;
  zeilen35a: Zeile[];
  altersvorsorgeSA: number;
  altersvorsorgeZulage: number;
  vorsorge: VorsorgeAuswertung;
}

function abzuege(d: Steuerdaten, h: Haushalt, e: Einheit, jahr: number, gdeVorSA: number, kinderZahl: number, hinweise: string[]): Abzuege {
  const bw = berechnungswerte(jahr);
  const w = jahreswerte(jahr);
  const f = e.splitting ? 2 : 1;
  const privat = d.buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === 'privat' && b.steuerjahr === jahr);
  const summe = (kat: string, filter: (b: (typeof privat)[number]) => boolean = () => true) =>
    Math.round(privat.filter((b) => b.kategorie === kat && filter(b)).reduce((s, b) => s + wirksamerBetragCent(b) * anteil(b.person, e.personen, e.splitting), 0));
  const zeile = (z: string, p: PersonId) => (e.personen.includes(p) ? summeZeile(d.lstb, p, jahr, z) : 0);
  const zs = (z: string) => e.personen.reduce((s, p) => s + zeile(z, p), 0);

  /* Vorsorge (§ 10 Abs. 1 Nr. 2, 3, 3a; Abs. 3, 4) */
  const agAnteil = zs('22a') + zs('22b');
  const basis = zs('23a') + zs('23b') + agAnteil + summe('basisrente');
  const basisAbzug = Math.max(0, Math.min(basis, bw.basisvorsorgeHoechstCent.wert * f) - agAnteil);
  let basisKvPv = 0;
  let sonstige = 0;
  let hoechstSonstige = 0;
  for (const p of e.personen) {
    const a = angabenVon(d, p, jahr);
    // Steuerfreie Zuschüsse (Zeile 24a KV, 24c PV) mindern die Beiträge (§ 10 Abs. 2 Satz 1 Nr. 1 EStG)
    const kv = Math.max(0, zeile('25', p) - zeile('24a', p));
    const kvGekuerzt = a.krankengeldAnspruch ? kv - Math.round((kv * bw.kvKrankengeldKuerzungProzent.wert) / 10000) : kv;
    basisKvPv += kvGekuerzt + Math.max(0, zeile('26', p) - zeile('24c', p));
    sonstige += zeile('27', p) + (kv - kvGekuerzt);
    const zuschuss = zeile('24a', p) + zeile('24b', p) + zeile('24c', p) > 0 || kv > 0;
    hoechstSonstige += zuschuss ? bw.sonstigeVorsorge.wert.mitZuschussCent : bw.sonstigeVorsorge.wert.ohneZuschussCent;
  }
  const kvPrivat = Math.max(0, summe('kv_pv_privat') - (zs('24b')));
  basisKvPv += kvPrivat;
  sonstige += summe('sonstige_vorsorge');
  const vorsorgeSonstig = Math.max(basisKvPv, Math.min(basisKvPv + sonstige, hoechstSonstige));
  if (summe('kv_pv_privat') > 0) hinweise.push('Private Kranken- und Pflegeversicherung wird ganz als Basisabsicherung angesetzt. Wahlleistungen gehören zu den sonstigen Vorsorgeaufwendungen.');

  /* Altersvorsorge § 10a (Riester, Altersvorsorgedepot ab 2027) mit Zulage */
  // Je Person mit eigenem Vertrag (§ 10a Abs. 1, 3; § 84): Höchstbetrag und Grundzulage je Person.
  // Kinderzulage (§ 85) je Kind nur einmal: bei der ersten Person des Haushalts mit Vertrag (gesetzlich: Mutter, § 85 Abs. 2).
  const az = bw.altersvorsorgeZulage.wert;
  const avKats = (b: (typeof privat)[number]) => b.kategorie === 'riester' || (jahr >= 2027 && b.kategorie === 'altersvorsorgedepot');
  const avBeitragVon = (p: PersonId) =>
    Math.round(privat.filter((b) => avKats(b) && (b.person === p || b.person === 'gemeinsam')).reduce((s, b) => s + wirksamerBetragCent(b) * (b.person === 'gemeinsam' ? 0.5 : 1), 0));
  const mitVertrag = h.personen.map((x) => x.id).filter((p) => avBeitragVon(p) > 0);
  let avSA = 0;
  let avZulage = 0;
  // Jedes Kind gehört zur ersten Person mit Vertrag, deren Kind es ist (gemeinsam oder nur diese Person).
  const zulageEmpfaenger = (k: Kind) => mitVertrag.find((p) => k.zuordnung === 'gemeinsam' || k.zuordnung === p);
  const neu = bw.altersvorsorgeZulage2027.wert;
  for (const p of e.personen.filter((x) => mitVertrag.includes(x))) {
    const kinder = d.kinder.filter((k) => (k.kindergeldMonate[jahr] ?? 0) > 0 && zulageEmpfaenger(k) === p);
    const beitrag = avBeitragVon(p);
    if (neu) {
      // ab 2027: Zulage nach Beitrag; Abzug höchstens 1.800 € zuzüglich Zulage (§ 10a Abs. 1 n. F.)
      const zulage = altersvorsorgezulage2027(beitrag, kinder.length, neu);
      avZulage += zulage;
      avSA += Math.min(beitrag, w.altersvorsorgeHoechstbetrag10aCent.wert) + zulage;
    } else {
      const zulage = az.grundCent + kinder.reduce((s, k) => s + (Number(k.geburtsdatum.slice(0, 4)) >= 2008 ? az.kindAb2008Cent : az.kindVor2008Cent), 0);
      avZulage += zulage;
      avSA += Math.min(beitrag + zulage, w.altersvorsorgeHoechstbetrag10aCent.wert);
    }
  }
  if (mitVertrag.length && neu) {
    hinweise.push(`Altersvorsorge ab 2027: Zulagen nach der Höhe des Eigenbeitrags berechnet (Grundzulage höchstens ${formatEuro(altersvorsorgezulage2027(neu.stufe2BisCent, 0, neu))}, je Kind höchstens ${formatEuro(neu.kindHoechstCent)}); Kinderzulagen bei einer Person.`);
  } else if (mitVertrag.length) {
    hinweise.push('Riester/Altersvorsorge: angenommen, der Mindesteigenbeitrag ist erreicht und Grund- sowie Kinderzulagen stehen voll zu; Kinderzulagen bei einer Person.');
  }

  /* Übrige Sonderausgaben */
  const kistLohn = zs('6') + zs('7') + zs('13') + zs('14');
  // Kirchensteuer-Vorauszahlungen des Jahres sind gezahlte Kirchensteuer (§ 10 Abs. 1 Nr. 4)
  const kistVz = Math.round(d.vorauszahlungen.filter((v) => v.jahr === jahr).reduce((s, v) => s + v.kistCent * anteil(v.person, e.personen, e.splitting), 0));
  const kist = kistLohn + kistVz + summe('kirchensteuer_gezahlt') + summe('kirchensteuer_erstattet'); // erstattet ist negativ (Wirkung „minderung“)
  const kistAbzug = Math.max(0, kist);
  const kistUeberhang = Math.max(0, -kist);
  const spendenRoh = summe('spende');
  const spenden = Math.min(spendenRoh, Math.floor((Math.max(0, gdeVorSA) * bw.spendenProzent.wert) / 10000));
  const partei = summe('spende_partei');
  const parteiGrenze = bw.parteispendenCent.wert * f;
  const parteiErm = Math.floor(Math.min(partei, parteiGrenze) / 2);
  const parteiSA = Math.min(Math.max(0, partei - parteiGrenze), parteiGrenze);
  const kb = w.kinderbetreuung.wert;
  let betreuung = 0;
  let schulgeld = 0;
  const betreuungListe: VorsorgeAuswertung['betreuung'] = [];
  for (const kind of d.kinder) {
    const b = summe('kinderbetreuung', (x) => x.kindId === kind.id);
    // Einzelveranlagung von Ehegatten, gemeinsames Kind: Höchstbetrag je Elternteil zur Hälfte (§ 26a Abs. 2 Satz 1 EStG)
    const hoechst = kind.zuordnung === 'gemeinsam' && !e.splitting && h.personen.length > 1 ? Math.floor(kb.hoechstbetragCent / 2) : kb.hoechstbetragCent;
    const zuAlt = alterAmJahresbeginn(kind.geburtsdatum, jahr) >= 14;
    if (b > 0 && !zuAlt) {
      const abziehbar = Math.min(Math.floor((b * kb.satzProzent) / 10000), hoechst);
      betreuung += abziehbar;
      betreuungListe.push({ kindId: kind.id, kind: kind.name, kostenCent: b, abziehbarCent: abziehbar, hoechstCent: hoechst, satzProzent: kb.satzProzent, zuAlt });
    } else if (b > 0) {
      betreuungListe.push({ kindId: kind.id, kind: kind.name, kostenCent: b, abziehbarCent: 0, hoechstCent: hoechst, satzProzent: kb.satzProzent, zuAlt });
    }
    const sg = summe('schulgeld', (x) => x.kindId === kind.id);
    if (sg > 0) schulgeld += Math.min(Math.floor((sg * bw.schulgeld.wert.satzProzent) / 10000), bw.schulgeld.wert.hoechstCent);
  }
  const ohneKind = summe('kinderbetreuung', (x) => !x.kindId) + summe('schulgeld', (x) => !x.kindId);
  if (ohneKind > 0) hinweise.push('Kinderbetreuung oder Schulgeld ohne zugeordnetes Kind zählt nicht. Bitte das Kind im Eintrag wählen.');
  const ausbildung = Math.min(summe('erstausbildung'), bw.erstausbildungCent.wert * Math.min(e.personen.length, f));
  const realsplitting = Math.min(summe('unterhalt_realsplitting'), bw.realsplittingHoechstCent.wert * Math.min(e.personen.length, f));
  const uebrige = kistAbzug + spenden + parteiSA + betreuung + schulgeld + ausbildung + realsplitting;
  const pausch = e.splitting ? w.sonderausgabenPauschbetrag.wert.zusammenCent : w.sonderausgabenPauschbetrag.wert.einzelCent;
  // § 10c: Pauschbetrag für Nr. 1a, 4, 5, 7, 9 und § 10b – mindestens 36 / 72 €
  const uebrigeAngesetzt = Math.max(uebrige, pausch);
  const zeilenSA: Zeile[] = [
    { text: 'Altersvorsorge (Basis, nach Höchstbetrag, ohne Arbeitgeberanteil)', betragCent: basisAbzug },
    { text: 'Kranken-, Pflege- und sonstige Vorsorge', betragCent: vorsorgeSonstig },
  ];
  if (kistAbzug) zeilenSA.push({ text: 'Kirchensteuer', betragCent: kistAbzug });
  if (spenden) zeilenSA.push({ text: spenden < spendenRoh ? 'Spenden (auf 20 % begrenzt)' : 'Spenden', betragCent: spenden });
  if (parteiSA) zeilenSA.push({ text: 'Parteispenden über dem Ermäßigungsbetrag', betragCent: parteiSA });
  if (betreuung) zeilenSA.push({ text: 'Kinderbetreuung', betragCent: betreuung });
  if (schulgeld) zeilenSA.push({ text: 'Schulgeld', betragCent: schulgeld });
  if (ausbildung) zeilenSA.push({ text: 'Erste Ausbildung', betragCent: ausbildung });
  if (realsplitting) zeilenSA.push({ text: 'Unterhalt (Realsplitting)', betragCent: realsplitting });
  if (uebrige < pausch) zeilenSA.push({ text: 'Sonderausgaben-Pauschbetrag statt der übrigen Sonderausgaben', betragCent: pausch - uebrige });

  /* Außergewöhnliche Belastungen */
  let pauschbetraege = 0;
  let fahrtPausch = 0;
  for (const p of e.personen) {
    const a = angabenVon(d, p, jahr);
    pauschbetraege += behindertenPauschbetrag(jahr, a) + pflegePauschbetrag(jahr, a.pflegtPflegegrad);
    fahrtPausch += fahrtkostenPauschale(jahr, a);
  }
  const agb33 = summe('krankheit') + summe('pflege') + summe('agb_sonstige') + fahrtPausch;
  const zumutbar = zumutbareBelastung(jahr, gdeVorSA, e.splitting, kinderZahl);
  const agb33Abzug = Math.max(0, agb33 - zumutbar);
  const u33a = summe('unterhalt_33a');
  let u33aAbzug = 0;
  if (u33a > 0) {
    const ua = bw.unterhalt33a.wert;
    // Eine unterstützte Person: Einkünfte nur einmal (höchster eingetragener Wert), auch wenn beide sie angeben
    const eigene = Math.max(0, ...e.personen.map((p) => angabenVon(d, p, jahr).unterhaltEmpfaengerEinkuenfteCent));
    u33aAbzug = Math.min(u33a, Math.max(0, ua.hoechstCent - Math.max(0, eigene - ua.anrechnungsfreiCent)));
    hinweise.push('Unterhalt § 33a: gerechnet für eine unterstützte Person über das ganze Jahr.');
  }
  const zeilenAgb: Zeile[] = [];
  if (agb33) zeilenAgb.push({ text: `Krankheit, Pflege u. a. ${formatEuro(agb33)} − zumutbare Belastung ${formatEuro(Math.min(agb33, zumutbar))}`, betragCent: agb33Abzug });
  if (u33aAbzug) zeilenAgb.push({ text: 'Unterhalt an bedürftige Angehörige (§ 33a)', betragCent: u33aAbzug });
  if (pauschbetraege) zeilenAgb.push({ text: 'Behinderten- und Pflege-Pauschbeträge (§ 33b)', betragCent: pauschbetraege });

  /* § 35a: auf die Arbeitskosten */
  const arbeitskosten = (kat: string) =>
    Math.round(
      privat
        .filter((b) => b.kategorie === kat)
        .reduce((s, b) => s + Math.min(b.arbeitskostenCent ?? b.betragCent, b.betragCent) * anteil(b.person, e.personen, e.splitting), 0),
    );
  // Einzelveranlagung von Ehegatten: Höchstbeträge je Haushalt, jedem zur Hälfte (§ 26a Abs. 2 Satz 1 EStG; BMF-Schreiben zu § 35a)
  const teiler = !e.splitting && h.personen.length > 1 ? 2 : 1;
  const erm = (betrag: number, sh: { satzProzent: number; hoechstbetragCent: number }) => Math.min(Math.floor((betrag * sh.satzProzent) / 10000), Math.floor(sh.hoechstbetragCent / teiler));
  const hn = erm(arbeitskosten('haushaltsnahe_dl'), w.haushaltsnah35a.wert);
  const hw = erm(arbeitskosten('handwerker'), w.handwerker35a.wert);
  const mj = erm(summe('minijob_haushalt'), bw.minijob35a.wert);
  const zeilen35a: Zeile[] = [];
  if (mj) zeilen35a.push({ text: 'Minijob im Haushalt (20 %)', betragCent: mj });
  if (hn) zeilen35a.push({ text: 'Haushaltsnahe Dienstleistungen (20 % der Arbeitskosten)', betragCent: hn });
  if (hw) zeilen35a.push({ text: 'Handwerkerleistungen (Anteil der Arbeitskosten)', betragCent: hw });
  if (privat.some((b) => (b.kategorie === 'handwerker' || b.kategorie === 'haushaltsnahe_dl') && b.arbeitskostenCent == null)) {
    hinweise.push('Bei § 35a fehlt in mindestens einem Eintrag der Arbeitskostenanteil; die App rechnet dort mit dem ganzen Betrag.');
  }
  if (parteiErm) zeilen35a.push({ text: 'Parteispenden (50 %, § 34g)', betragCent: parteiErm });

  return {
    sonderausgaben: basisAbzug + vorsorgeSonstig + uebrigeAngesetzt,
    zeilenSA,
    kistUeberhang,
    parteispendeErmaessigung: parteiErm,
    agb: agb33Abzug + u33aAbzug + pauschbetraege,
    zeilenAgb,
    ermaessigung35a: mj + hn + hw,
    zeilen35a,
    altersvorsorgeSA: avSA,
    altersvorsorgeZulage: avZulage,
    vorsorge: {
      basisBeitraegeCent: basis,
      basisHoechstCent: bw.basisvorsorgeHoechstCent.wert * f,
      agAnteilCent: agAnteil,
      basisAbzugCent: basisAbzug,
      kvPvBasisCent: basisKvPv,
      sonstigeCent: sonstige,
      hoechstSonstigeCent: hoechstSonstige,
      abzugCent: vorsorgeSonstig,
      ohneWirkungCent: basisKvPv + sonstige - vorsorgeSonstig,
      restCent: Math.max(0, hoechstSonstige - basisKvPv - sonstige),
      betreuung: betreuungListe,
    },
  };
}

interface Kapital {
  einkuenfteCent: number;
  /** anrechenbare ausländische Quellensteuer */
  quellensteuerCent: number;
  abgeltungCent: number;
  soliCent: number;
  kistCent: number;
  anrechnung: { estCent: number; soliCent: number; kistCent: number };
  zeilen: Zeile[];
}

/** Kapitalerträge (§ 20, § 32d): Einkünfte nach Verlustverrechnung und Sparer-Pauschbetrag, Abgeltungsteuer. */
function kapital(d: Steuerdaten, e: Einheit, jahr: number, h: Haushalt): Kapital {
  const bw = berechnungswerte(jahr);
  const w = jahreswerte(jahr);
  const eigene = d.kapital.filter((k) => k.jahr === jahr).map((k) => ({ k, f: anteil(k.person, e.personen, e.splitting) })).filter((x) => x.f > 0);
  const sum = (sel: (k: Kapitalertrag) => number) => Math.round(eigene.reduce((s, x) => s + sel(x.k) * x.f, 0));
  const aktien = Math.max(0, sum((k) => k.aktiengewinneCent) - sum((k) => k.aktienverlusteCent));
  const uebrige = sum((k) => k.ertraegeCent - k.aktiengewinneCent) - sum((k) => k.sonstigeVerlusteCent);
  const roh = Math.max(0, aktien + uebrige);
  const sparer = e.splitting ? w.sparerPauschbetrag.wert.zusammenCent : w.sparerPauschbetrag.wert.einzelCent * e.personen.length;
  const einkuenfte = Math.max(0, roh - sparer);
  // Kirchensteuer: Anteil der positiven Erträge, die kirchensteuerpflichtigen Personen gehören (Gemeinschaftskonto je zur Hälfte)
  const pflichtig = (p: PersonId) => (h.personen.find((x) => x.id === p)?.kirchensteuerpflichtig ? 1 : 0);
  const pflichtAnteilKonto = (z: Zuordnung) => (z === 'gemeinsam' ? (pflichtig('A') + pflichtig('B')) / 2 : pflichtig(z));
  const positiv = eigene.reduce((s, x) => s + Math.max(0, x.k.ertraegeCent) * x.f, 0);
  const pflichtAnteil = positiv > 0 ? eigene.reduce((s, x) => s + Math.max(0, x.k.ertraegeCent) * x.f * pflichtAnteilKonto(x.k.person), 0) / positiv : 0;
  const kSatz = Math.round(kirchensteuersatz(h.bundesland) * pflichtAnteil);
  const qst = sum((k) => k.quellensteuerCent);
  // § 32d Abs. 1 Satz 3–5: (e − 4q) / (4 + k)
  const satzA = bw.abgeltungsteuerProzent.wert / 10000;
  const abgeltung = einkuenfte > 0 ? Math.max(0, Math.floor((einkuenfte * satzA - qst) / (1 + satzA * (kSatz / 10000)))) : 0;
  const zeilen: Zeile[] = [];
  if (roh) zeilen.push({ text: 'Kapitalerträge nach Verlustverrechnung', betragCent: roh });
  if (roh) zeilen.push({ text: 'Sparer-Pauschbetrag', betragCent: -Math.min(roh, sparer) });
  return {
    einkuenfteCent: einkuenfte,
    quellensteuerCent: qst,
    abgeltungCent: abgeltung,
    soliCent: Math.floor((abgeltung * 55) / 1000),
    kistCent: Math.floor((abgeltung * kSatz) / 10000),
    anrechnung: { estCent: sum((k) => k.kapestCent), soliCent: sum((k) => k.soliCent), kistCent: sum((k) => k.kistCent) },
    zeilen,
  };
}

/** Festsetzung für ein zvE: ESt (Tarif), Soli und KiSt; BMG für Soli/KiSt mit Kinderfreibeträgen (§ 3 Abs. 2 SolZG, § 51a Abs. 2 EStG). */
function zuschlaege(jahr: number, h: Haushalt, e: Einheit, estBmg: number) {
  const w = jahreswerte(jahr);
  const vorjahrFg = jahr > 2023 ? (jahreswerte(jahr - 1).soliFreigrenzeCent.wert ?? 0) : 0;
  const soli = solidaritaetszuschlag(estBmg, w.soliFreigrenzeCent.wert, vorjahrFg, e.splitting);
  const pflichtig = e.personen.filter((p) => h.personen.find((x) => x.id === p)?.kirchensteuerpflichtig).length;
  // Nur einer von zwei zusammen Veranlagten kirchensteuerpflichtig: vereinfacht die Hälfte (E-54)
  const anteilKist = e.personen.length === 0 ? 0 : pflichtig / e.personen.length;
  const kist = Math.floor((Math.max(0, estBmg) * kirchensteuersatz(h.bundesland) * anteilKist) / 10000);
  return { soli, kist };
}

export function berechneEinheit(d: Steuerdaten, h: Haushalt, jahr: number, e: Einheit): Steuerergebnis {
  const bw = berechnungswerte(jahr);
  const hinweise: string[] = [];
  const name = (p: PersonId) => h.personen.find((x) => x.id === p)?.name ?? p;
  const r = rohwerte(d, e, jahr, name);

  // 2 Entlastungsbetrag Alleinerziehende (§ 24b): nur ohne Splitting, mit Kind im Haushalt
  let entlastung = 0;
  if (!e.splitting && e.personen.length === 1 && r.kinderZahl > 0) {
    const monate = Math.min(12, angabenVon(d, e.personen[0], jahr).alleinerziehendMonate);
    const a = bw.alleinerziehend.wert;
    entlastung = Math.floor(((a.grundCent + a.jeWeiteresKindCent * (r.kinderZahl - 1)) * monate) / 12);
  }

  // GdE vorläufig (für Spendengrenze und zumutbare Belastung); KiSt-Erstattungsüberhang wird hinzugerechnet
  const gdeOhne = r.summeEinkuenfte - entlastung;
  const ab = abzuege(d, h, e, jahr, gdeOhne, r.kinderZahl, hinweise);
  const gde = gdeOhne + ab.kistUeberhang;

  // 5 Kinderfreibeträge: je Kind und Elternteil; Zusammenveranlagung/gemeinsames Kind: beide Hälften
  const kfbW = bw.kinderfreibetrag.wert;
  // je Kind, das älteste zuerst (Reihenfolge der Günstigerprüfung, R 31 Abs. 1 EStR)
  const jeKind = [...r.kinderMonate]
    .sort((a, b) => a.kind.geburtsdatum.localeCompare(b.kind.geburtsdatum))
    .map((k) => {
      const haelften = k.kind.zuordnung === 'gemeinsam' ? (e.splitting ? 2 : 1) : 1;
      return {
        id: k.kind.id,
        name: k.kind.name,
        kfb: Math.floor(((kfbW.saechlichCent + kfbW.beaCent) * haelften * k.monate) / 12),
        kindergeld: Math.floor((bw.kindergeldJeMonatCent.wert * k.monate * haelften) / 2),
      };
    });
  const kfb = jeKind.reduce((s, k) => s + k.kfb, 0);
  const kindergeld = jeKind.reduce((s, k) => s + k.kindergeld, 0);
  if (r.kinderMonate.some((k) => k.kind.zuordnung !== 'gemeinsam')) {
    hinweise.push('Kind nur einer Person: Die App rechnet mit dem halben Kinderfreibetrag und dem halben Kindergeld (keine Übertragung).');
  }

  const tk: TarifKontext = { jahr, splitting: e.splitting, pvCent: r.pv, fuenftelCent: r.fuenftel };
  const einkommenOhneAV = gde - ab.sonderausgaben - ab.agb;

  // Altersvorsorge § 10a: Günstigerprüfung Zulage gegen Sonderausgabenabzug
  const estFuer = (einkommen: number, mitKfb: boolean) => einkommensteuerTarif(Math.max(0, einkommen - (mitKfb ? kfb : 0)), tk);
  let avAbzug = 0;
  let avHinzu = 0;
  if (ab.altersvorsorgeSA > 0) {
    const ohne = estFuer(einkommenOhneAV, false);
    const mit = estFuer(einkommenOhneAV - ab.altersvorsorgeSA, false);
    if (ohne - mit > ab.altersvorsorgeZulage) {
      avAbzug = ab.altersvorsorgeSA;
      avHinzu = ab.altersvorsorgeZulage;
    }
  }
  const einkommen = einkommenOhneAV - avAbzug;

  // Günstigerprüfung Kinder (§ 31) je Kind, beginnend mit dem ältesten (R 31 Abs. 1 EStR):
  // Freibetrag nur, wenn die zusätzliche Steuerersparnis höher ist als das Kindergeld für dieses Kind.
  let kfbAbzug = 0;
  let kindergeldHinzu = 0;
  const kinderZeilen: Zeile[] = [];
  const kinderVergleich: KindVergleich[] = [];
  for (const k of jeKind) {
    const ersparnis = estFuer(einkommen - kfbAbzug, false) - estFuer(einkommen - kfbAbzug - k.kfb, false);
    const guenstiger = ersparnis > k.kindergeld;
    if (guenstiger) {
      kfbAbzug += k.kfb;
      kindergeldHinzu += k.kindergeld;
    }
    kinderVergleich.push({ kindId: k.id, kind: k.name, freibetraegeCent: k.kfb, kindergeldCent: k.kindergeld, ersparnisCent: ersparnis, freibetragGuenstiger: guenstiger });
    kinderZeilen.push({ text: `${k.name}: Freibeträge ${formatEuro(k.kfb)}, Kindergeld ${formatEuro(k.kindergeld)} → ${guenstiger ? 'Freibeträge günstiger' : 'Kindergeld günstiger'}`, betragCent: guenstiger ? -k.kfb : 0 });
  }
  const kfbGuenstiger = kfbAbzug > 0;
  const zve = Math.max(0, einkommen - kfbAbzug);

  // 6 Tarif, Kapitalerträge mit Günstigerprüfung (§ 32d Abs. 6)
  const kap = kapital(d, e, jahr, h);
  let estTarif = einkommensteuerTarif(zve, tk);
  let abgeltung = kap.abgeltungCent;
  let kapImTarif = false;
  let qstAnrechnung = 0;
  if (kap.einkuenfteCent > 0) {
    // § 32d Abs. 6: Vergleich einschließlich Zuschlagsteuern; Quellensteuer wird im Tarif angerechnet (§ 32d Abs. 6 Satz 2 i. V. m. § 34c)
    const bmgOhneKfb = Math.max(0, einkommen - kfb);
    const last = (mitKap: boolean) => {
      const k = mitKap ? kap.einkuenfteCent : 0;
      const t = einkommensteuerTarif(zve + k, tk);
      // höchstens die Tarifsteuer, die auf die Kapitalerträge entfällt (§ 32d Abs. 6 Satz 2)
      const q = mitKap ? Math.min(kap.quellensteuerCent, t - einkommensteuerTarif(zve, tk)) : 0;
      const zz = zuschlaege(jahr, h, e, Math.max(0, einkommensteuerTarif(bmgOhneKfb + k, tk) - q));
      return t - q + zz.soli.soliCent + zz.kist + (mitKap ? 0 : kap.abgeltungCent + kap.soliCent + kap.kistCent);
    };
    if (last(true) < last(false)) {
      const ohneKap = estTarif;
      estTarif = einkommensteuerTarif(zve + kap.einkuenfteCent, tk);
      abgeltung = 0;
      kapImTarif = true;
      qstAnrechnung = Math.min(kap.quellensteuerCent, estTarif - ohneKap);
    }
  }

  // 7 Steuerermäßigungen (§ 35a, § 34g) höchstens bis zur tariflichen Steuer
  const ermaessigung = Math.min(ab.ermaessigung35a + ab.parteispendeErmaessigung + qstAnrechnung, estTarif);
  if (qstAnrechnung) ab.zeilen35a.push({ text: 'Ausländische Quellensteuer (§ 34c)', betragCent: qstAnrechnung });
  const estNachErm = estTarif - ermaessigung;
  const hinzurechnung = kindergeldHinzu + avHinzu;
  const est = estNachErm + hinzurechnung + abgeltung;

  // 8 Soli und KiSt: Bemessungsgrundlage immer mit Kinderfreibeträgen, ohne Kindergeld-Hinzurechnung
  const zveBmg = Math.max(0, einkommen - kfb) + (kapImTarif ? kap.einkuenfteCent : 0);
  const bmg = Math.max(0, einkommensteuerTarif(zveBmg, tk) - ermaessigung + avHinzu);
  const z = zuschlaege(jahr, h, e, bmg);
  const soli = z.soli.soliCent + (abgeltung ? kap.soliCent : 0);
  const kist = z.kist + (abgeltung ? kap.kistCent : 0);
  if (z.soli.vorlaeufig) hinweise.push(`Die Soli-Freigrenze ${jahr} steht noch nicht fest; gerechnet mit der des Vorjahres.`);

  // 9 Anrechnung
  const zs = (zz: string) => e.personen.reduce((s, p) => s + summeZeile(d.lstb, p, jahr, zz), 0);
  const vz = d.vorauszahlungen.filter((v) => v.jahr === jahr).map((v) => ({ v, f: anteil(v.person, e.personen, e.splitting) })).filter((x) => x.f > 0);
  const vzSum = (sel: (v: VorauszahlungDaten) => number) => Math.round(vz.reduce((s, x) => s + sel(x.v) * x.f, 0));
  const anrechnung = {
    estCent: zs('4') + zs('11') + vzSum((v) => v.estCent) + kap.anrechnung.estCent,
    soliCent: zs('5') + zs('12') + vzSum((v) => v.soliCent) + kap.anrechnung.soliCent,
    kistCent: zs('6') + zs('7') + zs('13') + zs('14') + vzSum((v) => v.kistCent) + kap.anrechnung.kistCent,
  };
  const ergebnis = {
    estCent: anrechnung.estCent - est,
    soliCent: anrechnung.soliCent - soli,
    kistCent: anrechnung.kistCent - kist,
    gesamtCent: 0,
  };
  ergebnis.gesamtCent = ergebnis.estCent + ergebnis.soliCent + ergebnis.kistCent;

  // Sätze: Wirkung von 1.000 € mehr zvE. ESt auf das tatsächliche zvE (mit PV, Fünftelregelung), Soli/KiSt auf ihre Bemessungsgrundlage.
  const zveTarif = zve + (kapImTarif ? kap.einkuenfteCent : 0);
  // 1.000 € Schritt: Die Steuer wird auf volle Euro abgerundet; bei 100 € wäre der Rundungsfehler bis zu 1 Prozentpunkt.
  const schritt = 100000;
  const estDelta = einkommensteuerTarif(zveTarif + schritt, tk) - einkommensteuerTarif(zveTarif, tk);
  const zuschlagAuf = (x: number) => {
    const zz = zuschlaege(jahr, h, e, einkommensteuerTarif(x, tk));
    return zz.soli.soliCent + zz.kist;
  };
  const zDelta = zuschlagAuf(zveBmg + schritt) - zuschlagAuf(zveBmg);
  const grenz = zve > 0 ? Math.round(((estDelta + zDelta) / schritt) * 10000) : 0;
  const grenzEst = zveTarif <= 0 ? 0 : r.pv || r.fuenftel ? Math.round((estDelta / schritt) * 10000) : grenzsteuersatz(jahr, zveTarif, e.splitting);

  const wertStatus = schlechtesterStatus([tarifFormel(jahr).status, bw.kinderfreibetrag.status, bw.basisvorsorgeHoechstCent.status, jahreswerte(jahr).soliFreigrenzeCent.status]);
  if (wertStatus === 'entwurf') hinweise.push(`Für ${jahr} gelten teilweise Werte aus einem Gesetzentwurf.`);
  if (e.personen.some((p) => summeZeile(d.lstb, p, jahr, '8') > 0)) {
    hinweise.push('Versorgungsbezüge (Zeile 8): Versorgungsfreibetrag und Zuschlag zum Versorgungsfreibetrag (§ 19 Abs. 2 EStG) rechnet die App noch nicht ab; die Steuer ist dadurch etwas zu hoch geschätzt.');
  }
  if (jahr === 2027) hinweise.push('Basisvorsorge-Höchstbetrag und Kindergeld 2027 stehen noch nicht fest; gerechnet mit den Werten 2026.');
  if (r.fuenftel) hinweise.push('Abfindung/mehrjähriger Lohn: Fünftelregelung angewandt (§ 34 EStG).');
  if (r.pv) hinweise.push(`Progressionsvorbehalt mit ${formatEuro(r.pv)} steuerfreien Leistungen (§ 32b EStG).`);

  const stufen: Stufe[] = [
    { id: 'einkuenfte', titel: 'Summe der Einkünfte', betragCent: r.summeEinkuenfte, erklaerung: 'Alle Einkünfte nach Werbungskosten bzw. Ausgaben. Verluste werden mit Gewinnen verrechnet.', zeilen: r.zeilenEinkuenfte },
    {
      id: 'gde', titel: 'Gesamtbetrag der Einkünfte', betragCent: gde,
      erklaerung: 'Summe der Einkünfte, abzüglich Entlastungsbetrag für Alleinerziehende. Eine erstattete Kirchensteuer, die höher ist als die gezahlte, wird hinzugerechnet.',
      zeilen: [...(entlastung ? [{ text: 'Entlastungsbetrag Alleinerziehende', betragCent: -entlastung }] : []), ...(ab.kistUeberhang ? [{ text: 'Erstattungsüberhang Kirchensteuer', betragCent: ab.kistUeberhang }] : [])],
    },
    { id: 'sonderausgaben', titel: 'Sonderausgaben', betragCent: -(ab.sonderausgaben + avAbzug), erklaerung: 'Vorsorge (Rente, Kranken- und Pflegeversicherung) mit Höchstbeträgen, Kirchensteuer, Spenden, Kinderbetreuung u. a.; mindestens der Pauschbetrag.', zeilen: [...ab.zeilenSA, ...(avAbzug ? [{ text: 'Riester / Altersvorsorge (§ 10a, günstiger als die Zulage)', betragCent: avAbzug }] : [])] },
    { id: 'agb', titel: 'Außergewöhnliche Belastungen', betragCent: -ab.agb, erklaerung: 'Krankheits- und Pflegekosten wirken erst über der zumutbaren Belastung (abhängig von Einkommen, Familienstand und Kindern). Pauschbeträge wirken ganz.', zeilen: ab.zeilenAgb },
    { id: 'einkommen', titel: 'Einkommen', betragCent: einkommen, erklaerung: 'Gesamtbetrag der Einkünfte minus Sonderausgaben und außergewöhnliche Belastungen.', zeilen: [] },
    {
      id: 'zve', titel: 'Zu versteuerndes Einkommen', betragCent: zve,
      erklaerung: kfb
        ? 'Für jedes Kind wird geprüft, ob die Kinderfreibeträge mehr Steuer sparen als das Kindergeld. Wenn ja, werden sie abgezogen und das Kindergeld der Steuer hinzugerechnet.'
        : 'Ohne Kinder entspricht es dem Einkommen.',
      zeilen: kinderZeilen,
    },
    {
      id: 'tarif', titel: e.splitting ? 'Einkommensteuer (Splittingtarif)' : 'Einkommensteuer (Grundtarif)', betragCent: estTarif,
      erklaerung: `Steuer nach der Tarifformel § 32a EStG${r.pv ? ' mit Progressionsvorbehalt' : ''}${r.fuenftel ? ' und Fünftelregelung' : ''}${kapImTarif ? '; Kapitalerträge sind hier günstiger als mit 25 % Abgeltungsteuer' : ''}.`,
      zeilen: kap.zeilen,
    },
    { id: 'ermaessigung', titel: 'Steuerermäßigungen', betragCent: -ermaessigung, erklaerung: 'Haushaltsnahe Dienstleistungen und Handwerker mindern direkt die Steuer, ebenso die Hälfte von Parteispenden.', zeilen: ab.zeilen35a },
    {
      id: 'festsetzung', titel: 'Festzusetzende Einkommensteuer', betragCent: est,
      erklaerung: 'Tarifliche Steuer minus Ermäßigungen, plus Kindergeld bzw. Altersvorsorgezulage, wenn der Freibetrag günstiger war, plus Abgeltungsteuer.',
      zeilen: [
        ...(kfbGuenstiger ? [{ text: 'Hinzurechnung Kindergeld', betragCent: kindergeldHinzu }] : []),
        ...(avHinzu ? [{ text: 'Hinzurechnung Altersvorsorgezulage', betragCent: avHinzu }] : []),
        ...(abgeltung ? [{ text: 'Abgeltungsteuer auf Kapitalerträge', betragCent: abgeltung }] : []),
      ],
    },
    { id: 'zuschlaege', titel: 'Solidaritätszuschlag und Kirchensteuer', betragCent: soli + kist, erklaerung: 'Der Soli fällt erst über einer Freigrenze an. Kirchensteuer 8 % (Bayern, Baden-Württemberg) oder 9 %. Grundlage ist die Steuer mit Kinderfreibeträgen.', zeilen: [{ text: 'Solidaritätszuschlag', betragCent: soli }, { text: 'Kirchensteuer', betragCent: kist }] },
    {
      id: 'anrechnung', titel: 'Schon gezahlt', betragCent: anrechnung.estCent + anrechnung.soliCent + anrechnung.kistCent,
      erklaerung: 'Lohnsteuer, Soli und Kirchensteuer laut Lohnsteuerbescheinigungen, Vorauszahlungen und Kapitalertragsteuer der Banken.',
      zeilen: [{ text: 'Einkommen- und Lohnsteuer', betragCent: anrechnung.estCent }, { text: 'Solidaritätszuschlag', betragCent: anrechnung.soliCent }, { text: 'Kirchensteuer', betragCent: anrechnung.kistCent }],
    },
  ];

  return {
    personen: e.personen,
    vorsorge: ab.vorsorge,
    kinder: kinderVergleich,
    splitting: e.splitting,
    stufen,
    summeEinkuenfteCent: r.summeEinkuenfte,
    gesamtbetragCent: gde,
    einkommenCent: einkommen,
    zveCent: zve,
    estCent: est,
    soliCent: soli,
    kistCent: kist,
    anrechnung,
    ergebnis,
    grenzsteuersatz: grenz,
    grenzsteuersatzEst: grenzEst,
    durchschnittssteuersatz: pz(estTarif, zve),
    persoenlicherSteuersatz: pz(estTarif - ermaessigung, r.summeEinkuenfte),
    hinweise,
    wertStatus,
  };
}

function schlechtesterStatus(l: WertStatus[]): WertStatus {
  return l.includes('entwurf') ? 'entwurf' : l.includes('ungeprueft') ? 'ungeprueft' : 'geprueft';
}

/** Berechnung nach der gewählten (oder angegebenen) Veranlagungsform: eine Einheit bei Zusammenveranlagung, sonst je Person. */
export function berechneSteuer(d: Steuerdaten, h: Haushalt, jahr: number, veranlagung = h.veranlagung): Steuerergebnis[] {
  const ids = h.personen.map((p) => p.id);
  if (veranlagung === 'zusammen' && ids.length > 1) return [berechneEinheit(d, h, jahr, { personen: ids, splitting: true })];
  return ids.map((p) => berechneEinheit(d, h, jahr, { personen: [p], splitting: false }));
}

export interface Vergleich {
  zusammenCent: number;
  einzelCent: number;
  /** positiv: Zusammenveranlagung günstiger um diesen Betrag */
  vorteilZusammenCent: number;
}

/** Gegenüberstellung der Veranlagungsformen (Summe ESt + Soli + KiSt). */
export function vergleicheVeranlagung(d: Steuerdaten, h: Haushalt, jahr: number): Vergleich | null {
  if (h.personen.length < 2) return null;
  const last = (l: Steuerergebnis[]) => l.reduce((s, r) => s + r.estCent + r.soliCent + r.kistCent, 0);
  const zusammen = last(berechneSteuer(d, h, jahr, 'zusammen'));
  const einzel = last(berechneSteuer(d, h, jahr, 'einzel'));
  return { zusammenCent: zusammen, einzelCent: einzel, vorteilZusammenCent: einzel - zusammen };
}
