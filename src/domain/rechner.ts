/**
 * Rechner (SPEC 8.3) als reine Funktionen. Alle Beträge in Cent, Prozente in Hundertstel.
 * Entscheidungen und Fundstellen: ENTSCHEIDUNGEN.md, E-45 bis E-50.
 */
import { formatEuro, formatProzent } from './geld';
import { istUnterstuetztesJahr, jahreswerte } from './jahreswerte';
import type { Buchung, Einkunftsart, Objekt, PersonId } from './typen';

/* ---------- Kontoführung, Telefon, Verpflegung ---------- */

export function kontofuehrung(jahr: number): { betragCent: number; beschreibung: string } {
  const b = jahreswerte(jahr).kontofuehrungCent.wert;
  return { betragCent: b, beschreibung: `Kontoführungsgebühren pauschal ${jahr}` };
}

/**
 * Telefon/Internet ohne Einzelnachweis: 20 % des Rechnungsbetrags, höchstens 20 € je Monat
 * (R 9.1 Abs. 5 Satz 4 LStR). TODO Oli prüfen
 */
export function telefonPauschal(jahr: number, monatsrechnungCent: number, monate: number) {
  if (!Number.isSafeInteger(monatsrechnungCent) || monatsrechnungCent < 0) throw new Error('Bitte einen gültigen Monatsbetrag eingeben.');
  if (!Number.isInteger(monate) || monate < 1 || monate > 12) throw new Error('Monate: bitte 1 bis 12.');
  const t = jahreswerte(jahr).telefonPauschal.wert;
  const anteil = Math.round((monatsrechnungCent * t.anteilProzent) / 10000);
  const jeMonat = Math.min(anteil, t.hoechstJeMonatCent);
  return {
    betragCent: jeMonat * monate,
    jeMonatCent: jeMonat,
    rechenweg: `${monate} × min(${formatProzent(t.anteilProzent)} von ${formatEuro(monatsrechnungCent)} = ${formatEuro(anteil)}; höchstens ${formatEuro(t.hoechstJeMonatCent)}) = ${formatEuro(jeMonat * monate)}`,
    beschreibung: `Telefon/Internet pauschal ${monate} Monate`,
  };
}

export interface Mahlzeiten {
  fruehstueck?: number;
  mittag?: number;
  abend?: number;
}

/**
 * Verpflegungsmehraufwand (§ 9 Abs. 4a EStG): Tage mit mehr als 8 Stunden Abwesenheit sowie
 * An- und Abreisetage mehrtägiger Reisen je kleine Pauschale, volle 24-Stunden-Tage große Pauschale.
 * Kürzung für gestellte Mahlzeiten (§ 9 Abs. 4a Satz 8): 20 % der großen Pauschale fürs Frühstück,
 * je 40 % für Mittag- und Abendessen. Die Kürzung darf die Pauschale des Tages nicht übersteigen
 * (Satz 8 a. E.). Deshalb werden Mahlzeiten je Tagesart erfasst und je Tagesart begrenzt (E-53);
 * an 24-Stunden-Tagen erreicht die Kürzung höchstens genau die Pauschale.
 * Bei doppelter Haushaltsführung nur die ersten drei Monate.
 */
export function verpflegung(
  jahr: number,
  t: { tage8h: number; anAbreise: number; tage24h: number; mahlzeitenKurz?: Mahlzeiten; mahlzeiten24h?: Mahlzeiten },
) {
  const mk = t.mahlzeitenKurz ?? {};
  const mg = t.mahlzeiten24h ?? {};
  for (const n of [t.tage8h, t.anAbreise, t.tage24h, mk.fruehstueck ?? 0, mk.mittag ?? 0, mk.abend ?? 0, mg.fruehstueck ?? 0, mg.mittag ?? 0, mg.abend ?? 0]) {
    if (!Number.isInteger(n) || n < 0 || n > 366) throw new Error('Bitte ganze Tage zwischen 0 und 366 eingeben.');
  }
  const kurzeTage = t.tage8h + t.anAbreise;
  if (Math.max(mk.fruehstueck ?? 0, mk.mittag ?? 0, mk.abend ?? 0) > kurzeTage) {
    throw new Error('An kurzen Tagen (über 8 Std., An-/Abreise) kann es höchstens eine Mahlzeit jeder Art je Tag geben.');
  }
  if (Math.max(mg.fruehstueck ?? 0, mg.mittag ?? 0, mg.abend ?? 0) > t.tage24h) {
    throw new Error('An 24-Stunden-Tagen kann es höchstens eine Mahlzeit jeder Art je Tag geben.');
  }
  const v = jahreswerte(jahr).verpflegung.wert;
  const fr = Math.round(v.tag24hCent * 0.2);
  const ma = Math.round(v.tag24hCent * 0.4);
  const kuerz = (m: Mahlzeiten) => (m.fruehstueck ?? 0) * fr + ((m.mittag ?? 0) + (m.abend ?? 0)) * ma;
  const bruttoKurz = kurzeTage * v.ueber8hCent;
  const bruttoGross = t.tage24h * v.tag24hCent;
  const brutto = bruttoKurz + bruttoGross;
  const kuerzung = Math.min(kuerz(mk), bruttoKurz) + Math.min(kuerz(mg), bruttoGross);
  const betrag = brutto - kuerzung;
  return {
    betragCent: betrag,
    rechenweg: `${kurzeTage} × ${formatEuro(v.ueber8hCent)} + ${t.tage24h} × ${formatEuro(v.tag24hCent)} = ${formatEuro(brutto)}${kuerzung ? ` − Kürzung Mahlzeiten ${formatEuro(kuerzung)} = ${formatEuro(betrag)}` : ''}`,
    beschreibung: `Verpflegungsmehraufwand ${kurzeTage + t.tage24h} Tage`,
  };
}

/* ---------- GWG und Anlagenverzeichnis ---------- */

export interface Geraeteklasse {
  id: string;
  name: string;
  nutzungsdauerJahre: number;
  quelle: string;
}

/**
 * Nutzungsdauern (SPEC 8.3): immer nach Gesetz, amtlicher AfA-Tabelle bzw. BMF-Schreiben.
 * TODO Oli prüfen: Liste (Büromöbel, Kamera ergänzt)
 */
export const GERAETEKLASSEN: readonly Geraeteklasse[] = [
  { id: 'computer', name: 'Computer, Notebook, Tablet', nutzungsdauerJahre: 1, quelle: 'BMF-Schreiben vom 22.02.2022 (digitale Wirtschaftsgüter), Wahlrecht' },
  { id: 'peripherie', name: 'Peripherie (Monitor, Drucker, Tastatur, Dockingstation)', nutzungsdauerJahre: 1, quelle: 'BMF-Schreiben vom 22.02.2022' },
  { id: 'software', name: 'Software (Betriebs- und Anwendersoftware)', nutzungsdauerJahre: 1, quelle: 'BMF-Schreiben vom 22.02.2022' },
  { id: 'smartphone', name: 'Smartphone, Handy', nutzungsdauerJahre: 5, quelle: 'AfA-Tabelle AV, Mobilfunkendgeräte (nicht vom BMF-Schreiben erfasst)' },
  { id: 'bueromoebel', name: 'Büromöbel (Schreibtisch, Bürostuhl, Regal)', nutzungsdauerJahre: 13, quelle: 'AfA-Tabelle AV Nr. 6.15' },
  { id: 'kamera', name: 'Foto- und Videokamera', nutzungsdauerJahre: 7, quelle: 'AfA-Tabelle AV Nr. 6.12.2' },
  { id: 'sonstiges', name: 'Sonstiges (Nutzungsdauer selbst eintragen)', nutzungsdauerJahre: 5, quelle: 'Eigene Angabe mit Begründung' },
];

/** GWG-Grenze brutto: Arbeitnehmer und Kleinunternehmer tragen die Umsatzsteuer selbst. */
export function gwgGrenzeBruttoCent(jahr: number): number {
  return Math.round((jahreswerte(jahr).gwgGrenzeNettoCent.wert * 119) / 100);
}

/** Muss ein Arbeitsmittel ins Anlagenverzeichnis? (Kosten brutto über 952 €). Für Jahre ohne Werte: nein. */
export function istUeberGwgGrenze(jahr: number, kostenBruttoCent: number): boolean {
  if (!istUnterstuetztesJahr(jahr)) return false;
  return kostenBruttoCent > gwgGrenzeBruttoCent(jahr);
}

export interface Wirtschaftsgut {
  id: string;
  einkunftsart: Extract<Einkunftsart, 'arbeitnehmer' | 'par18'>;
  person: PersonId;
  bezeichnung: string;
  art: string;
  anschaffungsdatum: string;
  kostenCent: number;
  anteilProzent: number;
  nutzungsdauerJahre: number;
  begruendung: string;
  ausgeschiedenAm?: string;
}

function monat(iso: string): number {
  return Number(iso.slice(5, 7));
}

/** Klassen, für die das BMF-Wahlrecht „Nutzungsdauer 1 Jahr“ gilt (digitale Wirtschaftsgüter). */
export const DIGITALE_KLASSEN: readonly string[] = ['computer', 'peripherie', 'software'];

/**
 * Lineare AfA eines Jahres für ein Wirtschaftsgut (§ 7 Abs. 1 EStG), auf die vollen Kosten
 * (der berufliche Anteil wird über `anteilProzent` der Buchung angewandt).
 * Erstes Jahr monatsgenau (Satz 4). Nutzungsdauer 1 Jahr bei digitalen Wirtschaftsgütern: ganz im
 * Anschaffungsjahr (BMF 22.02.2022); sonst auch bei 1 Jahr monatsgenau (E-53).
 * Jahr des Ausscheidens: monatsgenau bis einschließlich Abgangsmonat. Cent-Rundung je Jahr,
 * im letzten Jahr der Rest, damit die Summe genau die Kosten ergibt.
 */
export function afaAnlage(
  w: Pick<Wirtschaftsgut, 'kostenCent' | 'nutzungsdauerJahre' | 'anschaffungsdatum' | 'ausgeschiedenAm'> & { art?: string },
  jahr: number,
): number {
  const startJahr = Number(w.anschaffungsdatum.slice(0, 4));
  if (jahr < startJahr) return 0;
  if (w.ausgeschiedenAm && jahr > Number(w.ausgeschiedenAm.slice(0, 4))) return 0;
  if (w.nutzungsdauerJahre === 1 && (w.art === undefined || DIGITALE_KLASSEN.includes(w.art))) return jahr === startJahr ? w.kostenCent : 0;
  const monateGesamt = w.nutzungsdauerJahre * 12;
  // Monate der Nutzung bis Ende des Vorjahres bzw. bis Ende dieses Jahres (gedeckelt auf Nutzungsdauer)
  const monateBis = (j: number) => {
    if (j < startJahr) return 0;
    let m = (j - startJahr) * 12 + (13 - monat(w.anschaffungsdatum));
    if (w.ausgeschiedenAm && j >= Number(w.ausgeschiedenAm.slice(0, 4))) {
      const ende = (Number(w.ausgeschiedenAm.slice(0, 4)) - startJahr) * 12 + (monat(w.ausgeschiedenAm) - monat(w.anschaffungsdatum) + 1);
      m = Math.min(m, Math.max(0, ende));
    }
    return Math.min(m, monateGesamt);
  };
  const kumuliert = (m: number) => (m >= monateGesamt ? w.kostenCent : Math.round((w.kostenCent * m) / monateGesamt));
  return kumuliert(monateBis(jahr)) - kumuliert(monateBis(jahr - 1));
}

/* ---------- AfA Gebäude ---------- */

/** AfA-Satz nach Fertigstellung (§ 7 Abs. 4 Satz 1 Nr. 2 EStG), Hundertstel-Prozent. */
export function afaSatzGebaeude(fertigstellungsjahr: number): number {
  if (fertigstellungsjahr < 1925) return 250;
  if (fertigstellungsjahr <= 2022) return 200;
  return 300;
}

export interface GebaeudeAfa {
  bemessungsgrundlageCent: number;
  satzProzent: number;
  jahresAfaCent: number;
  /** AfA des gewählten Jahres (ganzes Gebäude); der vermietete Anteil wirkt über die Buchung */
  afaJahrCent: number;
  rechenweg: string;
  beschreibung: string;
}

/** Fehlt etwas für die Gebäude-AfA? Dann ein Text, was fehlt. */
export function fehltFuerAfa(o: Objekt): string | null {
  const f: string[] = [];
  if (!o.kaufdatum) f.push('Kaufdatum');
  if (!o.fertigstellungsjahr) f.push('Baujahr');
  if (!o.kaufpreisCent) f.push('Kaufpreis');
  if (!o.gebaeudeanteilProzent) f.push('Gebäudeanteil');
  return f.length ? `Für die AfA fehlt: ${f.join(', ')}.` : null;
}

/**
 * Bemessungsgrundlage = (Kaufpreis + Anschaffungsnebenkosten) × Gebäudeanteil.
 * Jahres-AfA = Bemessungsgrundlage × Satz; erstes Jahr monatsgenau ab Übergang (§ 7 Abs. 1 Satz 4 i. V. m. Abs. 4 Satz 1);
 * die Summe aller Jahre übersteigt die Bemessungsgrundlage nicht.
 */
export function afaGebaeude(o: Objekt, jahr: number): GebaeudeAfa | null {
  if (fehltFuerAfa(o)) return null;
  const ak = (o.kaufpreisCent ?? 0) + (o.anschaffungsnebenkostenCent ?? 0);
  const bmg = Math.round((ak * (o.gebaeudeanteilProzent ?? 0)) / 10000);
  const satz = afaSatzGebaeude(o.fertigstellungsjahr!);
  const jahres = Math.round((bmg * satz) / 10000);
  const start = Number(o.kaufdatum!.slice(0, 4));
  const ersteMonate = 13 - monat(o.kaufdatum!);
  const ohneVerkauf = (j: number) => {
    if (j < start) return 0;
    const summe = Math.round((jahres * ersteMonate) / 12) + (j - start) * jahres;
    return Math.min(summe, bmg);
  };
  // Verkauf: im Verkaufsjahr zeitanteilig bis einschließlich Verkaufsmonat, danach nichts mehr (R 7.4 Abs. 8 EStR)
  const vj = o.verkauftAm ? Number(o.verkauftAm.slice(0, 4)) : undefined;
  const letzteMonate = o.verkauftAm ? (vj === start ? monat(o.verkauftAm) - monat(o.kaufdatum!) + 1 : monat(o.verkauftAm)) : 12;
  const bisJahr = (j: number) => {
    if (vj === undefined || j < vj) return ohneVerkauf(j);
    const vorher = vj === start ? 0 : ohneVerkauf(vj - 1);
    return Math.min(vorher + Math.round((jahres * letzteMonate) / 12), bmg);
  };
  const afa = vj !== undefined && jahr > vj ? 0 : bisJahr(jahr) - bisJahr(jahr - 1);
  const erstes = jahr === start && ersteMonate < 12 && jahr !== vj;
  const verkaufsjahr = jahr === vj;
  return {
    bemessungsgrundlageCent: bmg,
    satzProzent: satz,
    jahresAfaCent: jahres,
    afaJahrCent: afa,
    rechenweg: `(${formatEuro(o.kaufpreisCent ?? 0)} + ${formatEuro(o.anschaffungsnebenkostenCent ?? 0)}) × Gebäudeanteil ${formatProzent(o.gebaeudeanteilProzent ?? 0)} = ${formatEuro(bmg)}; × ${formatProzent(satz)} = ${formatEuro(jahres)} im Jahr${erstes ? `; ${jahr}: ${ersteMonate}/12 = ${formatEuro(afa)}` : ''}${verkaufsjahr ? `; ${jahr} (Verkauf): ${letzteMonate}/12 = ${formatEuro(afa)}` : ''}${vj !== undefined && jahr > vj ? `; nach dem Verkauf ${vj} keine AfA` : ''}`,
    beschreibung: `AfA Gebäude ${formatProzent(satz)}${erstes ? ` (${ersteMonate} Monate)` : ''}${verkaufsjahr ? ` (${letzteMonate} Monate, Verkauf)` : ''}`,
  };
}

/* ---------- 15-%-Prüfung ---------- */

export type Ampel = 'gruen' | 'gelb' | 'rot';

export interface Pruefung15 {
  grenzeCent: number;
  /** Erhaltungsaufwand ohne Umsatzsteuer (geschätzt: brutto / 1,19) */
  aufwandNettoCent: number;
  bis: string;
  ampel: Ampel;
  text: string;
}

/** Ende des Dreijahreszeitraums: drei Jahre nach Anschaffung (Vortag des Jahrestags). */
function dreiJahreNach(iso: string): string {
  const [j, m, t] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(j + 3, m - 1, t - 1));
  return d.toISOString().slice(0, 10);
}

/**
 * Anschaffungsnaher Herstellungsaufwand (§ 6 Abs. 1 Nr. 1a EStG): Instandsetzungs- und
 * Modernisierungsaufwand in den ersten drei Jahren nach Anschaffung über 15 % der
 * Gebäude-Anschaffungskosten (ohne Umsatzsteuer). Jährlich übliche Erhaltungsarbeiten zählen nicht.
 * Gelb ab 80 %, rot ab Überschreiten. Umsatzsteuer: Beträge werden mit 19 % herausgerechnet. TODO Oli prüfen
 */
export function pruefung15(o: Objekt, buchungen: readonly Buchung[]): Pruefung15 | null {
  if (!o.kaufdatum || !o.kaufpreisCent || !o.gebaeudeanteilProzent) return null;
  const ak = Math.round(((o.kaufpreisCent + (o.anschaffungsnebenkostenCent ?? 0)) * o.gebaeudeanteilProzent) / 10000);
  const grenze = Math.round((ak * 15) / 100);
  const bis = dreiJahreNach(o.kaufdatum);
  const brutto = buchungen
    .filter((b) => !b.geloeschtAm && b.objektId === o.id && b.kategorie === 'erhaltung' && !b.jaehrlichUeblich && b.datum >= o.kaufdatum! && b.datum <= bis)
    .reduce((s, b) => s + b.betragCent, 0);
  const netto = Math.round((brutto * 100) / 119);
  const ampel: Ampel = netto > grenze ? 'rot' : netto * 100 >= grenze * 80 ? 'gelb' : 'gruen';
  const text =
    ampel === 'rot'
      ? `15-%-Grenze überschritten: ${formatEuro(netto)} netto von ${formatEuro(grenze)}. Der Aufwand wird voraussichtlich zu Herstellungskosten und wirkt nur über die AfA.`
      : ampel === 'gelb'
        ? `15-%-Grenze bald erreicht: ${formatEuro(netto)} netto von ${formatEuro(grenze)} (bis ${bis.split('-').reverse().join('.')}).`
        : `15-%-Grenze: ${formatEuro(netto)} netto von ${formatEuro(grenze)} (bis ${bis.split('-').reverse().join('.')}).`;
  return { grenzeCent: grenze, aufwandNettoCent: netto, bis, ampel, text };
}

/** Gesetzliche Grundlage des Gebäude-AfA-Satzes (Wohngebäude im Privatvermögen). TODO Oli prüfen (Texte nicht aus SPEC). */
export function afaGrundlage(fertigstellungsjahr: number): string {
  if (fertigstellungsjahr < 1925) return '§ 7 Abs. 4 Satz 1 Nr. 2 Buchst. c EStG (fertiggestellt vor 1925): 2,5 % im Jahr, 40 Jahre';
  if (fertigstellungsjahr <= 2022) return '§ 7 Abs. 4 Satz 1 Nr. 2 Buchst. b EStG (fertiggestellt 1925 bis 2022): 2 % im Jahr, 50 Jahre';
  return '§ 7 Abs. 4 Satz 1 Nr. 2 Buchst. a EStG (fertiggestellt ab 2023): 3 % im Jahr, 33⅓ Jahre';
}

export interface AfaPlanZeile {
  jahr: number;
  afaCent: number;
  /** Restbuchwert am Jahresende */
  restwertCent: number;
}

/**
 * AfA-Plan des Gebäudes vom Kaufjahr bis zur vollen Abschreibung (oder bis zum Verkauf):
 * je Jahr AfA und Restbuchwert. Grundlage ist afaGebaeude, die Summe ergibt genau die Bemessungsgrundlage.
 */
export function afaPlan(o: Objekt): AfaPlanZeile[] {
  const erstes = afaGebaeude(o, Number(o.kaufdatum?.slice(0, 4) ?? 0));
  if (!erstes || !o.kaufdatum) return [];
  const start = Number(o.kaufdatum.slice(0, 4));
  const ende = o.verkauftAm ? Number(o.verkauftAm.slice(0, 4)) : start + 60;
  const zeilen: AfaPlanZeile[] = [];
  let rest = erstes.bemessungsgrundlageCent;
  for (let j = start; j <= ende && rest > 0; j++) {
    const a = afaGebaeude(o, j);
    const afa = a ? a.afaJahrCent : 0;
    rest -= afa;
    zeilen.push({ jahr: j, afaCent: afa, restwertCent: rest });
  }
  return zeilen;
}

/** Gebäudeanteil aus der Aufteilung im Kaufvertrag: Kaufpreis Gebäude / Gesamtkaufpreis, in Hundertstel-Prozent. */
export function gebaeudeanteilAusVertrag(gesamtCent: number, gebaeudeCent: number): number {
  if (!(gesamtCent > 0) || !(gebaeudeCent > 0) || gebaeudeCent > gesamtCent) throw new Error('Bitte Gesamtkaufpreis und Gebäudeanteil (höchstens der Gesamtpreis) eingeben.');
  return Math.round((gebaeudeCent * 10000) / gesamtCent);
}

/**
 * Überschlag zur Plausibilisierung (keine Kaufpreisaufteilung nach BMF-Arbeitshilfe): Bodenwert =
 * Bodenrichtwert × anteilige Grundstücksfläche; Gebäudeanteil = (Kaufpreis − Bodenwert) / Kaufpreis.
 * Diese Restwertmethode ist steuerlich nicht maßgeblich (BFH vom 10.10.2000, IX R 86/97: Aufteilung im
 * Verhältnis der Verkehrswerte); sie zeigt nur, ob ein Wert grob passt. TODO Oli prüfen.
 */
export function gebaeudeanteilUeberschlag(kaufpreisCent: number, bodenrichtwertCentProQm: number, flaecheQm: number): { anteil: number; bodenwertCent: number; rechenweg: string } {
  if (!(kaufpreisCent > 0) || !(bodenrichtwertCentProQm > 0) || !(flaecheQm > 0)) throw new Error('Bitte Kaufpreis, Bodenrichtwert und Fläche eingeben.');
  const boden = Math.round(bodenrichtwertCentProQm * flaecheQm);
  if (boden >= kaufpreisCent) throw new Error('Der Bodenwert ist so hoch wie der Kaufpreis oder höher; ein Überschlag ist so nicht möglich.');
  const anteil = Math.round(((kaufpreisCent - boden) * 10000) / kaufpreisCent);
  return {
    anteil,
    bodenwertCent: boden,
    rechenweg: `Bodenwert ${formatEuro(bodenrichtwertCentProQm)}/m² × ${String(flaecheQm).replace('.', ',')} m² = ${formatEuro(boden)}; Gebäude ${formatEuro(kaufpreisCent)} − ${formatEuro(boden)} = ${formatEuro(kaufpreisCent - boden)} = ${formatProzent(anteil)} des Kaufpreises`,
  };
}
