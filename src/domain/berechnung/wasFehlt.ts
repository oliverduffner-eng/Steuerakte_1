/**
 * „Was fehlt noch?“ (Wunsch Oli, 20.12.2026): Hinweise auf fehlende Unterlagen und
 * typische vergessene Abzüge. Reine Funktion, jede Regel mit Fundstelle.
 * `wichtig` = für eine vollständige Erklärung nötig; `tipp` = möglicher zusätzlicher Abzug.
 */
import { fehlendeBewirtungsangaben } from '../bewirtung';
import { hatBeleg } from '../buchungen';
import { formatDeutschesDatum } from '../datum';
import { formatEuro } from '../geld';
import { fehltFuerAfa } from '../rechner';
import type { Einkunftsart, Haushalt, PersonId } from '../typen';
import { einkuenftePerson } from './einkuenfte';
import type { Steuerdaten } from './steuer';

export type HinweisZiel = '/lohnsteuer' | '/wochenmuster' | '/vermietung' | '/kinder' | '/kapital' | '/privat' | '/arbeitnehmer' | '/belege' | '/arbeitszimmer' | `/buchung?${string}`;

export interface FehltHinweis {
  id: string;
  art: 'wichtig' | 'tipp';
  text: string;
  fundstelle: string;
  ziel?: HinweisZiel;
}

/** Grenze der Pflichtveranlagung für Einkünfte ohne Lohnsteuerabzug und Lohnersatzleistungen (§ 46 Abs. 2 Nr. 1 EStG). */
const PFLICHT_GRENZE_CENT = 41000; // TODO Oli prüfen (nicht in SPEC 8.1)

const PV_ARTEN = new Set(['steuerfrei_dba', 'elterngeld', 'krankengeld', 'alg1', 'kurzarbeitergeld', 'lohnersatz_sonstiges']);

export function wasFehltNoch(d: Steuerdaten, h: Haushalt, jahr: number, aktiveModule: readonly Einkunftsart[]): FehltHinweis[] {
  const l: FehltHinweis[] = [];
  const zwei = h.personen.length > 1;
  const name = (p: PersonId) => h.personen.find((x) => x.id === p)?.name ?? p;
  const fuer = (p: PersonId) => (zwei ? ` (${name(p)})` : '');
  const jahrBuchungen = d.buchungen.filter((b) => !b.geloeschtAm && b.steuerjahr === jahr);

  for (const p of h.personen.map((x) => x.id)) {
    const e = einkuenftePerson(d, jahr, p);
    const anBuchungen = jahrBuchungen.filter((b) => b.einkunftsart === 'arbeitnehmer' && b.person === p);
    const hatLstb = d.lstb.some((x) => x.person === p && x.jahr === jahr);

    // 1 Lohnsteuerbescheinigung
    if (aktiveModule.includes('arbeitnehmer') && !hatLstb) {
      l.push({
        id: `lstb-${p}`,
        // Optional (Olis Entscheidung 22.12.2026): Hauptziel ist das Sammeln der Belege; die Bescheinigung macht nur die Schätzung genauer.
        art: 'tipp',
        text: `Optional: Lohnsteuerbescheinigung ${jahr}${fuer(p)} erfassen, dann wird die Steuerschätzung genauer. Zum Sammeln der Belege brauchst du sie nicht.`,
        fundstelle: '§ 41b EStG',
        ziel: '/lohnsteuer',
      });
    }

    // 2 Werbungskosten unter dem Pauschbetrag
    if (e.hatArbeitnehmer && e.arbeitnehmer.vergleich.bisPauschbetragCent > 0) {
      l.push({
        id: `pb-${p}`,
        art: 'tipp',
        text: `Werbungskosten${fuer(p)}: noch ${formatEuro(e.arbeitnehmer.vergleich.bisPauschbetragCent)} bis zum Arbeitnehmer-Pauschbetrag von ${formatEuro(e.arbeitnehmer.vergleich.pauschbetragCent)}. Erst darüber wirkt jeder weitere Euro.`,
        fundstelle: '§ 9a Satz 1 Nr. 1 Buchst. a EStG',
        ziel: '/arbeitnehmer',
      });
    }

    // 3 Weder Fahrten noch Homeoffice
    if (hatLstb && !anBuchungen.some((b) => b.kategorie === 'fahrt' || b.kategorie === 'homeoffice' || b.kategorie === 'arbeitszimmer')) {
      l.push({
        id: `wege-${p}`,
        art: 'tipp',
        text: `Noch keine Fahrten zur Arbeit und keine Homeoffice-Tage erfasst${fuer(p)}. Das Wochenmuster rechnet beides fürs ganze Jahr aus.`,
        fundstelle: '§ 9 Abs. 1 Satz 3 Nr. 4 und Abs. 5 i. V. m. § 4 Abs. 5 Satz 1 Nr. 6c EStG',
        ziel: '/wochenmuster',
      });
    }

    // 3b Arbeitszimmer und Homeoffice-Pauschale zugleich (E-79)
    if (anBuchungen.some((b) => b.kategorie === 'arbeitszimmer') && anBuchungen.some((b) => b.kategorie === 'homeoffice')) {
      l.push({
        id: `az-ho-${p}`,
        art: 'tipp',
        text: `Arbeitszimmer und Homeoffice-Pauschale${fuer(p)} sind beide erfasst. Das geht nur für verschiedene Monate; für dieselben Monate nur eins von beiden.`,
        fundstelle: '§ 4 Abs. 5 Satz 1 Nr. 6c Satz 3 EStG',
        ziel: '/arbeitszimmer',
      });
    }

    // 4 Pflichtveranlagung
    const pv = d.lohnfaelle.filter((x) => x.person === p && x.jahr === jahr && PV_ARTEN.has(x.art)).reduce((s, x) => s + x.betragCent, 0);
    const nebenCent =
      e.vuvCent + e.par18.gewinnCent + d.lohnfaelle.filter((x) => x.person === p && x.jahr === jahr && x.art === 'ohne_lstb').reduce((s, x) => s + x.betragCent, 0);
    if (hatLstb && (pv > PFLICHT_GRENZE_CENT || nebenCent > PFLICHT_GRENZE_CENT)) {
      l.push({
        id: `pflicht-${p}`,
        art: 'wichtig',
        text: `Abgabepflicht${fuer(p)}: ${pv > PFLICHT_GRENZE_CENT ? 'Lohnersatzleistungen' : 'Einkünfte ohne Lohnsteuerabzug'} über ${formatEuro(PFLICHT_GRENZE_CENT)}. Die Erklärung muss bis zur Frist abgegeben werden.`,
        fundstelle: '§ 46 Abs. 2 Nr. 1 EStG',
      });
    }
  }

  // 5 Vermietung: Daten für die AfA oder AfA-Eintrag fehlt
  if (aktiveModule.includes('vuv')) {
    for (const o of d.objekte.filter((x) => !x.archiviert)) {
      if (o.kaufdatum && Number(o.kaufdatum.slice(0, 4)) > jahr) continue;
      if (o.verkauftAm && Number(o.verkauftAm.slice(0, 4)) < jahr) continue;
      if (fehltFuerAfa(o)) {
        l.push({ id: `afa-daten-${o.id}`, art: 'wichtig', text: `${o.name}: ${fehltFuerAfa(o)}`, fundstelle: '§ 7 Abs. 4 EStG', ziel: '/vermietung' });
      } else if (!jahrBuchungen.some((b) => b.einkunftsart === 'vuv' && b.objektId === o.id && b.kategorie === 'afa')) {
        l.push({ id: `afa-${o.id}`, art: 'wichtig', text: `${o.name}: Die AfA für ${jahr} ist noch nicht erzeugt (im Objekt antippen).`, fundstelle: '§ 7 Abs. 4 EStG', ziel: '/vermietung' });
      }
    }
  }

  // 6a Kinder ohne Monatsangabe im Jahr
  for (const k of d.kinder.filter((x) => Number(x.geburtsdatum.slice(0, 4)) <= jahr && x.kindergeldMonate[jahr] === undefined)) {
    l.push({
      id: `kind-${k.id}`,
      art: 'wichtig',
      text: `${k.name}: Monate mit Kindergeld für ${jahr} fehlen. Ohne sie rechnet die App für ${jahr} ohne dieses Kind.`,
      fundstelle: '§ 31, § 32 Abs. 3 und 6 EStG',
      ziel: '/kinder',
    });
  }

  // 6 Kinderbetreuung
  const betreuung = jahrBuchungen.some((b) => b.kategorie === 'kinderbetreuung');
  // gleiche Altersgrenze wie in der Berechnung: unter 14 zu Jahresbeginn
  const unter14 = d.kinder.filter((k) => jahr - Number(k.geburtsdatum.slice(0, 4)) - 1 < 14 && (k.kindergeldMonate[jahr] ?? 0) > 0);
  if (unter14.length > 0 && !betreuung) {
    l.push({
      id: 'betreuung',
      art: 'tipp',
      text: `Kinder unter 14: Kosten für Kita, Hort oder Tagesmutter? ${jahr >= 2025 ? '80 %' : 'Zwei Drittel'} davon sind als Sonderausgaben absetzbar (ohne Verpflegung).`,
      fundstelle: '§ 10 Abs. 1 Nr. 5 EStG',
      ziel: '/privat',
    });
  }

  // 7 Haushaltsnahe Dienstleistungen / Handwerker
  if (!jahrBuchungen.some((b) => b.kategorie === 'haushaltsnahe_dl' || b.kategorie === 'handwerker' || b.kategorie === 'minijob_haushalt')) {
    l.push({
      id: '35a',
      art: 'tipp',
      text: 'Nebenkosten- oder Hausgeldabrechnung prüfen: Hausmeister, Treppenreinigung, Gartenpflege, Schornsteinfeger und Handwerker mindern die Steuer direkt (Arbeitskosten, nicht bar bezahlt).',
      fundstelle: '§ 35a EStG',
      ziel: '/privat',
    });
  }

  // 8 Kapitalerträge
  if (d.kapital.filter((k) => k.jahr === jahr).length === 0) {
    l.push({
      id: 'kap',
      art: 'tipp',
      text: `Kapitalerträge: Jahressteuerbescheinigung eintragen, wenn Kapitalertragsteuer einbehalten wurde (Freistellungsauftrag zu klein) oder dein Steuersatz unter 25 % liegt.`,
      fundstelle: '§ 32d Abs. 4 und 6 EStG',
      ziel: '/kapital',
    });
  }

  // 8b Bewirtung aus geschäftlichem Anlass: ohne Anlass, Teilnehmer und Rechnung kein Abzug (E-82)
  for (const b of jahrBuchungen.filter((x) => x.bewirtung?.kreis === 'geschaeftlich')) {
    const fehlt = [...fehlendeBewirtungsangaben(b.bewirtung), ...(hatBeleg(b) ? [] : ['Beleg'])];
    if (fehlt.length === 0) continue;
    l.push({
      id: `bewirtung-${b.id}`,
      art: 'wichtig',
      text: `Bewirtung vom ${formatDeutschesDatum(b.datum)} (${formatEuro(b.betragCent)}): Es fehlt noch: ${fehlt.join(', ')}. Ohne vollständigen Bewirtungsbeleg wird nichts anerkannt.`,
      fundstelle: '§ 4 Abs. 5 Satz 1 Nr. 2 EStG',
      ziel: `/buchung?einkunftsart=${b.einkunftsart}&id=${b.id}`,
    });
  }

  // 9 Einträge ohne Beleg (Rechner-Einträge brauchen keinen)
  const ohneBeleg = jahrBuchungen.filter((b) => !b.rechner && !hatBeleg(b)).length;
  if (ohneBeleg > 0) {
    l.push({
      id: 'belege',
      art: 'tipp',
      text: `${ohneBeleg} ${ohneBeleg === 1 ? 'Eintrag hat' : 'Einträge haben'} noch keinen Beleg. Das Finanzamt kann Belege anfordern.`,
      fundstelle: '§ 97 AO',
    });
  }

  return l.sort((a, b) => (a.art === b.art ? 0 : a.art === 'wichtig' ? -1 : 1));
}
