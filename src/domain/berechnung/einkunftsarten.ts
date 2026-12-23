/**
 * Einkünfte je Einkunftsart auf einen Blick (Wunsch Oli 23.12.2026, E-79): Einnahmen, Abzüge und
 * Einkünfte je Art (§ 19, § 21, § 18 EStG), für eine Person oder beide zusammen.
 * Die Einkünfte kommen unverändert aus den bestehenden Berechnungen; die Abzüge sind die Differenz,
 * damit Einnahmen − Abzüge immer genau die Einkünfte ergeben.
 */
import { eigentumImJahr } from '../buchungen';
import type { Haushalt, PersonenFilter, PersonId } from '../typen';
import { objektErgebnis, verteileAufPersonen } from '../vuv';
import { einkuenftePerson, type Datenbestand } from './einkuenfte';

export type Einkunftsart3 = 'arbeitnehmer' | 'vuv' | 'par18';

export interface EinkunftsartZeile {
  art: Einkunftsart3;
  roemisch: string;
  titel: string;
  paragraf: string;
  einnahmenTitel: string;
  abzugTitel: string;
  einnahmenCent: number;
  abzugCent: number;
  einkuenfteCent: number;
  /** z. B. „Arbeitnehmer-Pauschbetrag angesetzt, weil höher“ */
  hinweis?: string;
}

export const EINKUNFTSART_INFO: Record<Einkunftsart3, Pick<EinkunftsartZeile, 'roemisch' | 'titel' | 'paragraf' | 'einnahmenTitel' | 'abzugTitel'>> = {
  arbeitnehmer: { roemisch: 'II', titel: 'Arbeitnehmer', paragraf: '§ 19 EStG', einnahmenTitel: 'Arbeitslohn', abzugTitel: 'Werbungskosten' },
  vuv: { roemisch: 'III', titel: 'Vermietung', paragraf: '§ 21 EStG', einnahmenTitel: 'Mieteinnahmen', abzugTitel: 'Werbungskosten' },
  par18: { roemisch: 'IV', titel: 'Selbständige Nebentätigkeit', paragraf: '§ 18 EStG', einnahmenTitel: 'Einnahmen', abzugTitel: 'Betriebsausgaben und steuerfreie Beträge' },
};

export function einkunftsartenUebersicht(d: Datenbestand, h: Haushalt, jahr: number, filter: PersonenFilter, arten: readonly Einkunftsart3[]): EinkunftsartZeile[] {
  const personen: PersonId[] = h.personen.map((p) => p.id).filter((id) => filter === 'beide' || id === filter);
  const je = personen.map((p) => einkuenftePerson(d, jahr, p));
  const zeile = (art: Einkunftsart3, einnahmenCent: number, einkuenfteCent: number, hinweis?: string): EinkunftsartZeile => ({
    art,
    ...EINKUNFTSART_INFO[art],
    einnahmenCent,
    abzugCent: einnahmenCent - einkuenfteCent,
    einkuenfteCent,
    ...(hinweis ? { hinweis } : {}),
  });
  return arten.map((art) => {
    if (art === 'arbeitnehmer') {
      const mit = je.filter((e) => e.hatArbeitnehmer);
      const pausch = mit.some((e) => !e.arbeitnehmer.vergleich.einzelnachweisLohnt);
      return zeile(
        art,
        mit.reduce((s, e) => s + e.arbeitnehmer.arbeitslohnCent, 0),
        mit.reduce((s, e) => s + e.arbeitnehmer.einkuenfteCent, 0),
        pausch ? 'Arbeitnehmer-Pauschbetrag angesetzt, weil er höher ist als die erfassten Werbungskosten.' : undefined,
      );
    }
    if (art === 'vuv') {
      let einnahmen = 0;
      for (const o of d.objekte) {
        const verteilt = verteileAufPersonen(objektErgebnis(o, d.buchungen, jahr).einnahmenCent, { eigentum: eigentumImJahr(o, jahr) });
        for (const p of personen) einnahmen += verteilt.get(p) ?? 0;
      }
      return zeile(art, einnahmen, je.reduce((s, e) => s + e.vuvCent, 0));
    }
    const einnahmen = je.reduce((s, e) => s + e.par18.einnahmenCent + e.par18.uebungsleiter.einnahmenCent + e.par18.ehrenamt.einnahmenCent, 0);
    return zeile(art, einnahmen, je.reduce((s, e) => s + e.par18.gewinnCent, 0));
  });
}
