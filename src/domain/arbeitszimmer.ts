/**
 * Homeoffice-Pauschale oder häusliches Arbeitszimmer? (Wunsch Oli 23.12.2026, E-79)
 *
 * Rechtslage ab 2023 (JStG 2022):
 * - Arbeitszimmer nur, wenn es den Mittelpunkt der gesamten betrieblichen und beruflichen Betätigung bildet
 *   (§ 4 Abs. 5 Satz 1 Nr. 6b Satz 2, § 9 Abs. 5 Satz 1 EStG). Dann wahlweise tatsächliche Raumkosten
 *   oder Jahrespauschale 1.260 €; diese mindert sich für jeden vollen Monat ohne Voraussetzungen um ein
 *   Zwölftel (Nr. 6b Satz 3 und 4); angebrochene Monate zählen voll mit.
 * - Arbeitszimmer im Sinne des Gesetzes: abgeschlossener Raum, (nahezu) ausschließlich beruflich genutzt;
 *   keine Arbeitsecke, kein Durchgangszimmer (BFH GrS 1/14 vom 27.07.2015, BStBl II 2016 S. 265).
 * - Mittelpunkt: qualitativer Schwerpunkt der Tätigkeit (BFH VI R 21/03 vom 23.05.2006); bei gleichwertigen
 *   Tätigkeiten innen und außen, wenn mehr als die Hälfte der Arbeitszeit im Arbeitszimmer anfällt
 *   (BFH VI R 13/11 vom 08.12.2011; BMF 15.08.2023, BStBl I 2023 S. 1551, Abschnitt I).
 * - Tagespauschale 6 € je Tag, höchstens 1.260 € (Nr. 6c) – nicht, soweit ein Abzug nach Nr. 6b vorgenommen
 *   wird (Nr. 6c Satz 3). Für denselben Zeitraum also entweder Arbeitszimmer oder Tagespauschale.
 *   Bei der Jahrespauschale zählt ein angebrochener Monat voll; Homeoffice-Tage darin werden deshalb
 *   vorsichtig abgezogen (angenommen, sie lagen dort). Bei tatsächlichen Kosten (taggenau) zählen alle
 *   Tage außerhalb des Zeitraums (E-80).
 * - Arbeitsmittel (Schreibtisch, Stuhl, Computer) sind in beiden Fällen zusätzlich absetzbar (§ 9 Abs. 1 Satz 3 Nr. 6 EStG).
 *
 * - Zeitraum (E-80): Die Jahrespauschale mindert sich je vollem Kalendermonat ohne Voraussetzungen
 *   (Nr. 6b Satz 4). Tatsächliche Kosten sind nur für den Zeitraum mit Mittelpunkt abziehbar (Nr. 6b Satz 2;
 *   BMF 15.08.2023, „nicht ganzjährige Nutzung“), deshalb taggenau nach dem Zeitraum von–bis.
 * - Ehegatten/gemeinsame Wohnung (E-80): grundstücksorientierte Kosten (Miete, AfA, Schuldzinsen, Grundsteuer,
 *   Gebäudeversicherung) nur bis zur Höhe des eigenen Anteils an diesen Kosten (Drittaufwand nicht abziehbar,
 *   BFH GrS 1/97 vom 23.08.1999; BFH VI R 41/15 vom 06.12.2017); nutzungsorientierte Kosten (Energie, Wasser,
 *   Reinigung) nach Flächenanteil in voller Höhe (BFH VI R 41/15). Gehört die Wohnung allein dem Partner
 *   und trägt er Miete bzw. Gebäudekosten, ist der eigene Anteil 0 %.
 */
import { istGueltigesIsoDatum, tageImMonat } from './datum';
import { formatEuro, formatProzent } from './geld';
import { jahreswerte } from './jahreswerte';

export type Schwerpunkt = 'zuhause' | 'gleichwertig' | 'auswaerts';

export interface ArbeitszimmerAngaben {
  jahr: number;
  /** abgeschlossener Raum, (nahezu) ausschließlich beruflich genutzt */
  eigenerRaum: boolean;
  /** Wo werden die Tätigkeiten erledigt, die den Beruf prägen? */
  schwerpunkt: Schwerpunkt;
  /** mehr als die Hälfte der Arbeitszeit im Arbeitszimmer */
  mehrAlsHaelfteZuhause: boolean;
  /** Zeitraum mit Mittelpunkt im Arbeitszimmer (YYYY-MM-DD, im Jahr `jahr`) */
  von: string;
  bis: string;
  /** Fläche des Arbeitszimmers und der ganzen Wohnung einschließlich Arbeitszimmer, in m² (ganze Zahlen) */
  zimmerQm: number;
  wohnungQm: number;
  /** Grundstücksorientierte Kosten der ganzen Wohnung im Jahr: Miete bzw. AfA, Schuldzinsen, Grundsteuer, Gebäudeversicherung */
  grundkostenJahrCent: number;
  /** Eigener Anteil an den grundstücksorientierten Kosten in Hundertstel-Prozent (10000 = allein, 5000 = Ehegatten je zur Hälfte) */
  eigenerAnteilProzent: number;
  /** Nutzungsorientierte Kosten der ganzen Wohnung im Jahr: Strom, Heizung, Wasser, Reinigung, Müll */
  nutzungskostenJahrCent: number;
  /** Kosten nur für das Zimmer (z. B. Renovierung) im Zeitraum mit Mittelpunkt */
  zimmerkostenCent: number;
  /** Homeoffice-Tage im ganzen Jahr (für die Tagespauschale) */
  homeofficeTage: number;
  /** davon Tage außerhalb des Zeitraums mit Mittelpunkt (bleiben neben dem Arbeitszimmer möglich) */
  homeofficeTageUebrigeMonate: number;
}

export interface ArbeitszimmerVergleich {
  /** Ist das Arbeitszimmer überhaupt zulässig? */
  zulaessig: boolean;
  gruende: string[];
  mittelpunkt: boolean;
  homeofficeCent: number;
  pauschaleCent: number;
  tatsaechlichCent: number;
  /** Arbeitszimmer (bessere Variante) plus Tagespauschale für Tage außerhalb des Zeitraums */
  arbeitszimmerGesamtCent: number;
  arbeitszimmerArt: 'pauschale' | 'tatsaechlich';
  empfehlung: 'arbeitszimmer' | 'homeoffice';
  mehrCent: number;
  rechenweg: string[];
}

export function istMittelpunkt(schwerpunkt: Schwerpunkt, mehrAlsHaelfte: boolean): boolean {
  return schwerpunkt === 'zuhause' || (schwerpunkt === 'gleichwertig' && mehrAlsHaelfte);
}

export function pruefeArbeitszimmerAngaben(a: ArbeitszimmerAngaben): string[] {
  const f: string[] = [];
  const ganz = (x: number) => Number.isInteger(x) && x >= 0;
  const imJahr = (d: string) => istGueltigesIsoDatum(d) && d.startsWith(`${a.jahr}-`);
  if (!imJahr(a.von) || !imJahr(a.bis)) f.push(`Zeitraum: bitte Daten im Jahr ${a.jahr}.`);
  else if (a.bis < a.von) f.push('Zeitraum: „bis“ liegt vor „von“.');
  if (!ganz(a.eigenerAnteilProzent) || a.eigenerAnteilProzent > 10000) f.push('Eigener Anteil: bitte 0 bis 100 %.');
  if (!ganz(a.homeofficeTage) || a.homeofficeTage > 366) f.push('Homeoffice-Tage: bitte 0 bis 366.');
  if (!ganz(a.homeofficeTageUebrigeMonate) || a.homeofficeTageUebrigeMonate > a.homeofficeTage)
    f.push('Homeoffice-Tage außerhalb des Zeitraums: höchstens so viele wie Homeoffice-Tage insgesamt.');
  else if (f.length === 0 && a.homeofficeTageUebrigeMonate > tageAusserhalb(a.jahr, a.von, a.bis).gesamt)
    f.push('Homeoffice-Tage außerhalb des Zeitraums: mehr Tage, als außerhalb des Zeitraums liegen.');
  if (!ganz(a.zimmerQm) || !ganz(a.wohnungQm)) f.push('Flächen: bitte ganze Quadratmeter.');
  else if (a.zimmerQm > a.wohnungQm) f.push('Das Arbeitszimmer kann nicht größer sein als die Wohnung.');
  if (!ganz(a.grundkostenJahrCent) || !ganz(a.nutzungskostenJahrCent) || !ganz(a.zimmerkostenCent)) f.push('Kosten: bitte Beträge ab 0 €.');
  return f;
}

function tagespauschale(jahr: number, tage: number): number {
  const ho = jahreswerte(jahr).homeofficePauschale.wert;
  return Math.min(tage * ho.jeTagCent, ho.hoechstbetragCent);
}

/** Volle Kalendermonate des Jahres, die ganz außerhalb des Zeitraums liegen (Nr. 6b Satz 4). */
export function monateOhneMittelpunkt(jahr: number, von: string, bis: string): number {
  let n = 0;
  for (let m = 1; m <= 12; m++) {
    const anfang = `${jahr}-${String(m).padStart(2, '0')}-01`;
    const ende = `${jahr}-${String(m).padStart(2, '0')}-${String(tageImMonat(jahr, m)).padStart(2, '0')}`;
    if (ende < von || anfang > bis) n++;
  }
  return n;
}

function tagNummer(iso: string): number {
  const [j, m, d] = iso.split('-').map(Number);
  return Date.UTC(j, m - 1, d) / 86_400_000;
}

/** Kalendertage außerhalb des Zeitraums: insgesamt und davon in angebrochenen Monaten. */
export function tageAusserhalb(jahr: number, von: string, bis: string): { gesamt: number; angebrochen: number } {
  const tageJahr = tagNummer(`${jahr}-12-31`) - tagNummer(`${jahr}-01-01`) + 1;
  const gesamt = tageJahr - (tagNummer(bis) - tagNummer(von) + 1);
  let volleMonate = 0;
  for (let m = 1; m <= 12; m++) {
    const anfang = `${jahr}-${String(m).padStart(2, '0')}-01`;
    const ende = `${jahr}-${String(m).padStart(2, '0')}-${String(tageImMonat(jahr, m)).padStart(2, '0')}`;
    if (ende < von || anfang > bis) volleMonate += tageImMonat(jahr, m);
  }
  return { gesamt, angebrochen: gesamt - volleMonate };
}

export function vergleicheArbeitszimmer(a: ArbeitszimmerAngaben): ArbeitszimmerVergleich {
  const fehler = pruefeArbeitszimmerAngaben(a);
  if (fehler.length) throw new Error(fehler.join(' '));
  const mittelpunkt = istMittelpunkt(a.schwerpunkt, a.mehrAlsHaelfteZuhause);
  const monate = 12 - monateOhneMittelpunkt(a.jahr, a.von, a.bis);
  const tage = tagNummer(a.bis) - tagNummer(a.von) + 1;
  const tageJahr = tagNummer(`${a.jahr}-12-31`) - tagNummer(`${a.jahr}-01-01`) + 1;
  const gruende: string[] = [];
  if (!a.eigenerRaum) gruende.push('Kein abgeschlossener, fast nur beruflich genutzter Raum: Arbeitsecke oder gemischt genutztes Zimmer zählt nicht (BFH GrS 1/14).');
  if (!mittelpunkt) gruende.push('Das Arbeitszimmer ist nicht der Mittelpunkt deiner gesamten beruflichen Tätigkeit (§ 4 Abs. 5 Satz 1 Nr. 6b EStG).');

  const zulaessig = gruende.length === 0;

  const homeofficeCent = tagespauschale(a.jahr, a.homeofficeTage);
  const jp = jahreswerte(a.jahr).arbeitszimmerJahrespauschaleCent.wert;
  const pauschaleCent = zulaessig ? Math.round((jp * monate) / 12) : 0;
  const anteil = a.wohnungQm > 0 ? a.zimmerQm / a.wohnungQm : 0;
  // Grundstücksorientiert: Flächenanteil, höchstens der eigene Anteil an diesen Kosten
  const grundCent = Math.min(a.grundkostenJahrCent * anteil, (a.grundkostenJahrCent * a.eigenerAnteilProzent) / 10000);
  const nutzCent = a.nutzungskostenJahrCent * anteil;
  const tatsaechlichCent = zulaessig ? Math.round(((grundCent + nutzCent) * tage) / tageJahr) + a.zimmerkostenCent : 0;
  // Tagespauschale außerhalb des Zeitraums: bei tatsächlichen Kosten alle Tage außerhalb; bei der Jahrespauschale
  // nicht für angebrochene Monate (zählen dort voll), vorsichtig: so, als lägen die Tage zuerst dort
  const aussen = tageAusserhalb(a.jahr, a.von, a.bis);
  const restTageTats = zulaessig ? a.homeofficeTageUebrigeMonate : 0;
  const restTagePausch = zulaessig ? Math.max(0, a.homeofficeTageUebrigeMonate - aussen.angebrochen) : 0;
  const mitPauschale = pauschaleCent + tagespauschale(a.jahr, restTagePausch);
  const mitTatsaechlich = tatsaechlichCent + tagespauschale(a.jahr, restTageTats);
  const arbeitszimmerArt = mitTatsaechlich > mitPauschale ? 'tatsaechlich' : 'pauschale';
  const restTage = arbeitszimmerArt === 'tatsaechlich' ? restTageTats : restTagePausch;
  const restHo = tagespauschale(a.jahr, restTage);
  const arbeitszimmerGesamtCent = zulaessig ? Math.max(mitPauschale, mitTatsaechlich) : 0;
  const empfehlung = zulaessig && arbeitszimmerGesamtCent > homeofficeCent ? 'arbeitszimmer' : 'homeoffice';
  const mehrCent = Math.abs(arbeitszimmerGesamtCent - homeofficeCent);

  const ho = jahreswerte(a.jahr).homeofficePauschale.wert;
  const rechenweg = [
    `Homeoffice-Pauschale: ${a.homeofficeTage} Tage × ${formatEuro(ho.jeTagCent)} = ${formatEuro(a.homeofficeTage * ho.jeTagCent)}${
      a.homeofficeTage * ho.jeTagCent > ho.hoechstbetragCent ? `, höchstens ${formatEuro(ho.hoechstbetragCent)}` : ''
    }`,
  ];
  if (zulaessig) {
    rechenweg.push(`Jahrespauschale: ${formatEuro(jp)} × ${monate}/12 = ${formatEuro(pauschaleCent)}`);
    const begrenzt = grundCent < a.grundkostenJahrCent * anteil;
    rechenweg.push(
      `Miete/AfA: ${formatEuro(a.grundkostenJahrCent)} × ${a.zimmerQm}/${a.wohnungQm} m²${begrenzt ? `, höchstens dein Anteil ${formatProzent(a.eigenerAnteilProzent)}` : ''} = ${formatEuro(Math.round(grundCent))} im Jahr`,
    );
    rechenweg.push(`Nebenkosten: ${formatEuro(a.nutzungskostenJahrCent)} × ${a.zimmerQm}/${a.wohnungQm} m² = ${formatEuro(Math.round(nutzCent))} im Jahr`);
    rechenweg.push(
      `Tatsächliche Kosten: (Miete/AfA + Nebenkosten) × ${tage}/${tageJahr} Tage${a.zimmerkostenCent ? ` + ${formatEuro(a.zimmerkostenCent)} Zimmer` : ''} = ${formatEuro(tatsaechlichCent)}`,
    );
    if (restHo)
      rechenweg.push(
        `Dazu Homeoffice-Pauschale für Tage außerhalb: ${restTage} Tage = ${formatEuro(restHo)}${
          restTage < a.homeofficeTageUebrigeMonate ? ` (ohne ${a.homeofficeTageUebrigeMonate - restTage} Tage im angebrochenen Monat, der für die Jahrespauschale voll zählt)` : ''
        }`,
      );
    rechenweg.push(`Arbeitszimmer insgesamt: ${formatEuro(arbeitszimmerGesamtCent)}`);
  }
  return { zulaessig, gruende, mittelpunkt, homeofficeCent, pauschaleCent, tatsaechlichCent, arbeitszimmerGesamtCent, arbeitszimmerArt, empfehlung, mehrCent, rechenweg };
}
