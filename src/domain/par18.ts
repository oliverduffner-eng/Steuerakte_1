/**
 * §18 EStG (SPEC 5.3, 6.2): Gewinn nach § 4 Abs. 3 EStG mit steuerfreien
 * Einnahmen nach § 3 Nr. 26 (Übungsleiter) und Nr. 26a (Ehrenamt).
 *
 * § 3 Nr. 26 Satz 2 / Nr. 26a Satz 3 EStG: Zugehörige Ausgaben sind nur abziehbar,
 * soweit sie die steuerfreien Einnahmen übersteigen. Liegen die Einnahmen unter dem
 * Freibetrag, ist der Teil der Ausgaben abziehbar, der die Einnahmen übersteigt
 * (BFH vom 20.11.2018, VIII R 17/16). Siehe ENTSCHEIDUNGEN.md, E-23.
 */
import { wirksamerBetragCent } from './buchungen';
import { jahreswerte } from './jahreswerte';
import { kategorieFinden } from './kategorien';
import type { Buchung, PersonId } from './typen';

export interface FreibetragTeil {
  einnahmenCent: number;
  ausgabenCent: number;
  freibetragCent: number;
  steuerfreiCent: number;
  /** Beitrag zum Gewinn (kann negativ sein) */
  ergebnisCent: number;
  /** Noch freier Rest des Freibetrags */
  restFreibetragCent: number;
}

export function freibetragsErgebnis(einnahmenCent: number, ausgabenCent: number, freibetragCent: number): FreibetragTeil {
  const steuerfrei = Math.min(einnahmenCent, freibetragCent);
  const ergebnis = einnahmenCent - steuerfrei - Math.max(0, ausgabenCent - steuerfrei);
  return {
    einnahmenCent,
    ausgabenCent,
    freibetragCent,
    steuerfreiCent: steuerfrei,
    ergebnisCent: ergebnis,
    restFreibetragCent: Math.max(0, freibetragCent - einnahmenCent),
  };
}

export interface Par18Ergebnis {
  /** Übrige (voll steuerpflichtige) Einnahmen und Ausgaben */
  einnahmenCent: number;
  ausgabenCent: number;
  uebungsleiter: FreibetragTeil;
  ehrenamt: FreibetragTeil;
  gewinnCent: number;
}

export function par18Ergebnis(buchungen: readonly Buchung[], jahr: number, person: PersonId): Par18Ergebnis {
  const eigene = buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === 'par18' && b.steuerjahr === jahr && b.person === person);
  const summe = (f: (b: Buchung) => boolean) => eigene.filter(f).reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const fb = (b: Buchung) => kategorieFinden('par18', b.kategorie)?.freibetrag;
  const w = jahreswerte(jahr);
  const ul = freibetragsErgebnis(
    summe((b) => b.typ === 'einnahme' && fb(b) === 'uebungsleiter'),
    summe((b) => b.typ === 'ausgabe' && b.zuFreibetrag === 'uebungsleiter'),
    w.uebungsleiterFreibetragCent.wert,
  );
  const ea = freibetragsErgebnis(
    summe((b) => b.typ === 'einnahme' && fb(b) === 'ehrenamt'),
    summe((b) => b.typ === 'ausgabe' && b.zuFreibetrag === 'ehrenamt'),
    w.ehrenamtspauschaleCent.wert,
  );
  const einnahmen = summe((b) => b.typ === 'einnahme' && !fb(b));
  const ausgaben = summe((b) => b.typ === 'ausgabe' && !b.zuFreibetrag);
  return {
    einnahmenCent: einnahmen,
    ausgabenCent: ausgaben,
    uebungsleiter: ul,
    ehrenamt: ea,
    gewinnCent: einnahmen - ausgaben + ul.ergebnisCent + ea.ergebnisCent,
  };
}

export type Ampel = 'gruen' | 'gelb' | 'rot';

export interface KleinunternehmerStatus {
  umsatzCent: number;
  vorjahrUmsatzCent: number;
  grenzeVorjahrCent: number;
  grenzeLaufendCent: number;
  ampel: Ampel;
  text: string;
}

/**
 * Gesamtumsatz für § 19 UStG: Einnahmen aus Honoraren und sonstigen Einnahmen
 * (brutto, wie erfasst). Übungsleiter- und Ehrenamtseinnahmen bleiben außen vor
 * (ENTSCHEIDUNGEN.md, E-24). Warnung ab 80 % und 100 % einer Grenze.
 */
export function kleinunternehmerStatus(buchungen: readonly Buchung[], jahr: number, person: PersonId): KleinunternehmerStatus {
  const umsatz = (j: number) =>
    buchungen
      .filter(
        (b) =>
          !b.geloeschtAm && b.einkunftsart === 'par18' && b.typ === 'einnahme' && b.steuerjahr === j && b.person === person &&
          !kategorieFinden('par18', b.kategorie)?.freibetrag,
      )
      .reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const g = jahreswerte(jahr).kleinunternehmer.wert;
  const lfd = umsatz(jahr);
  const vj = umsatz(jahr - 1);
  let ampel: Ampel = 'gruen';
  let text = 'Umsatz unter den Grenzen.';
  if (vj > g.vorjahrCent) {
    ampel = 'rot';
    text = 'Der Vorjahresumsatz lag über der Grenze. Die Kleinunternehmerregelung gilt in diesem Jahr voraussichtlich nicht.';
  } else if (lfd > g.laufendCent) {
    ampel = 'rot';
    text = 'Der Umsatz liegt über der Grenze für das laufende Jahr.';
  } else if (lfd > g.vorjahrCent) {
    ampel = 'gelb';
    text = 'Der Umsatz liegt über der Vorjahresgrenze. Im nächsten Jahr gilt die Kleinunternehmerregelung voraussichtlich nicht mehr.';
  } else if (lfd * 10 >= g.vorjahrCent * 8) {
    ampel = 'gelb';
    text = 'Der Umsatz hat 80 % der Vorjahresgrenze erreicht.';
  }
  return { umsatzCent: lfd, vorjahrUmsatzCent: vj, grenzeVorjahrCent: g.vorjahrCent, grenzeLaufendCent: g.laufendCent, ampel, text };
}
