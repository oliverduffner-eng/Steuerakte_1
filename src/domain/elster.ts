/**
 * ELSTER-Zuordnung (SPEC 9.3): Anlage und Abschnitt je Kategorie. Die Zeilennummern ändern sich
 * jährlich und pflegt Oli (`ZEILEN`); solange eine Zeile fehlt, zeigt die App Anlage und Abschnitt.
 * Alles hier ist Status "ungeprueft" (ENTSCHEIDUNGEN.md, E-51). TODO Oli prüfen
 */
import type { BewirtungKreis, Einkunftsart } from './typen';

export interface ElsterZiel {
  anlage: string;
  bereich: string;
}

const N = (bereich: string): ElsterZiel => ({ anlage: 'Anlage N', bereich });
const V = (bereich: string): ElsterZiel => ({ anlage: 'Anlage V', bereich });
const EUER = (bereich: string): ElsterZiel => ({ anlage: 'Anlage EÜR', bereich });

const ZIELE: Record<Exclude<Einkunftsart, 'privat'>, Record<string, ElsterZiel>> = {
  arbeitnehmer: {
    fahrt: N('Wege zur ersten Tätigkeitsstätte (Entfernungspauschale)'),
    homeoffice: N('Tagespauschale für Tätigkeit in der häuslichen Wohnung'),
    arbeitsmittel: N('Weitere Werbungskosten: Arbeitsmittel'),
    afa: N('Weitere Werbungskosten: Arbeitsmittel (Abschreibung)'),
    telefon: N('Weitere Werbungskosten: sonstiges (Telefon/Internet)'),
    fortbildung: N('Weitere Werbungskosten: Fortbildungskosten'),
    reisekosten: N('Reisekosten bei beruflich veranlasster Auswärtstätigkeit'),
    bewirtung: N('Weitere Werbungskosten: sonstiges (Bewirtung)'),
    berufsverband: N('Beiträge zu Berufsverbänden'),
    bewerbung: N('Weitere Werbungskosten: sonstiges (Bewerbung)'),
    umzug: N('Weitere Werbungskosten: sonstiges (Umzug)'),
    dhh: N('Mehraufwendungen für doppelte Haushaltsführung'),
    konto: N('Weitere Werbungskosten: sonstiges (Kontoführung)'),
    arbeitgeber_erstattung: N('Steuerfreie Erstattungen des Arbeitgebers'),
    arbeitskleidung: N('Weitere Werbungskosten: Arbeitsmittel (Berufskleidung)'),
    fachliteratur: N('Weitere Werbungskosten: Arbeitsmittel (Fachliteratur)'),
    arbeitszimmer: N('Häusliches Arbeitszimmer'),
    versicherung: N('Weitere Werbungskosten: sonstiges (Versicherungen)'),
    steuerberatung: N('Weitere Werbungskosten: sonstiges (Steuerberatung)'),
    unfall: N('Weitere Werbungskosten: sonstiges (Unfallkosten)'),
    uebernachtung_lkw: N('Pauschalen für Berufskraftfahrer'),
    sonstiges: N('Weitere Werbungskosten: sonstiges'),
  },
  vuv: {
    miete: V('Mieteinnahmen für Wohnungen (ohne Umlagen)'),
    nk_vorauszahlung: V('Umlagen, verrechnet mit Erstattungen'),
    nk_nachzahlung: V('Umlagen, verrechnet mit Erstattungen'),
    nk_erstattung: V('Umlagen, verrechnet mit Erstattungen'),
    sonstige_einnahme: V('Sonstige Einnahmen'),
    afa: V('Absetzung für Abnutzung (AfA) Gebäude'),
    erhaltung: V('Erhaltungsaufwendungen'),
    herstellung: V('Herstellungskosten (über die AfA)'),
    schuldzinsen: V('Schuldzinsen'),
    geldbeschaffung: V('Geldbeschaffungskosten'),
    grundsteuer: V('Grundsteuer, Straßenreinigung, Müllabfuhr …'),
    versicherung: V('Versicherungen'),
    verwaltung: V('Verwaltungskosten'),
    nk_ausgabe: V('Sonstige Werbungskosten (Nebenkosten)'),
    fahrt: V('Sonstige Werbungskosten (Fahrtkosten)'),
    sonstige_ausgabe: V('Sonstige Werbungskosten'),
  },
  par18: {
    honorar: EUER('Betriebseinnahmen (Kleinunternehmer)'),
    uebungsleiter: { anlage: 'Anlage S', bereich: 'Steuerfreie Einnahmen nach § 3 Nr. 26/26a (Übungsleiter, Ehrenamt)' },
    ehrenamt: { anlage: 'Anlage S', bereich: 'Steuerfreie Einnahmen nach § 3 Nr. 26/26a (Übungsleiter, Ehrenamt)' },
    sonstige_einnahme: EUER('Sonstige Betriebseinnahmen'),
    arbeitsmittel: EUER('Geringwertige Wirtschaftsgüter / Aufwendungen für Wirtschaftsgüter'),
    afa: EUER('AfA auf bewegliche Wirtschaftsgüter'),
    software: EUER('Aufwendungen für Software / digitale Wirtschaftsgüter'),
    telefon: EUER('Telekommunikationskosten'),
    fahrt: EUER('Fahrtkosten'),
    reisekosten: EUER('Reisekosten, Übernachtung, Verpflegung'),
    bewirtung: EUER('Beschränkt abziehbare Betriebsausgaben: Bewirtungsaufwendungen'),
    fortbildung: EUER('Fortbildungskosten'),
    fachliteratur: EUER('Übrige Betriebsausgaben (Fachliteratur)'),
    werbung: EUER('Werbekosten'),
    versicherung: EUER('Übrige Betriebsausgaben (Versicherungen)'),
    beitraege: EUER('Übrige Betriebsausgaben (Beiträge)'),
    homeoffice_anteil: EUER('Häusliches Arbeitszimmer / Tagespauschale'),
    sonstige_ausgabe: EUER('Übrige unbeschränkt abziehbare Betriebsausgaben'),
  },
};

/**
 * Zeilennummern je Jahr, Schlüssel `einkunftsart:kategorie`. Leer, bis Oli sie aus den
 * amtlichen Vordrucken eingetragen hat (sie ändern sich jährlich).
 */
const ZEILEN: Partial<Record<number, Record<string, string>>> = {};

export function elsterZiel(einkunftsart: Einkunftsart, kategorie: string): ElsterZiel | null {
  if (einkunftsart === 'privat') return null;
  return ZIELE[einkunftsart][kategorie] ?? null;
}

/** Anzeige, z. B. „Anlage N · Reisekosten …“ oder mit Zeile „Anlage N, Zeile 41“. */
export function elsterText(einkunftsart: Einkunftsart, kategorie: string, jahr: number, kreis?: BewirtungKreis): string {
  // Nur eigene Mitarbeiter bewirtet: voll abziehbar, gehört nicht zu den beschränkt abziehbaren Ausgaben (E-82)
  if (einkunftsart === 'par18' && kategorie === 'bewirtung' && kreis === 'kollegen') return elsterText('par18', 'sonstige_ausgabe', jahr);
  const z = elsterZiel(einkunftsart, kategorie);
  if (!z) return '';
  const zeile = ZEILEN[jahr]?.[`${einkunftsart}:${kategorie}`];
  return zeile ? `${z.anlage}, Zeile ${zeile} (${z.bereich})` : `${z.anlage} · ${z.bereich}`;
}
