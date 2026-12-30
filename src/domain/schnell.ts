/**
 * Schnellerfassung „Beleg im Mittelpunkt“ (Olis Wunsch 23.12.2026): aus wenigen Angaben
 * (Bereich, Typ, Kategorie, Betrag, Datum, Person/Objekt) eine vollständige Buchung bauen.
 * Alles, was mehr Angaben braucht (z. B. Kind bei Kinderbetreuung), geht ins volle Formular.
 */
import { bewirtungAnteil } from './bewirtung';
import { pruefeBuchung, vuvZuordnung } from './buchungen';
import { steuerjahrAusDatum } from './datum';
import { VOLLER_ANTEIL } from './geld';
import { kategorieFinden } from './kategorien';
import type { Bewirtung, BuchungEingabe, Einkunftsart, Haushalt, Objekt, Typ, Zuordnung } from './typen';

/** Schlüssel für den zuletzt genutzten Anteil je Kategorie (Einstellung zuletztGewaehlterAnteil). */
export const anteilSchluessel = (ea: Einkunftsart, kat: string) => (ea === 'arbeitnehmer' ? kat : `${ea}:${kat}`);

/** Vorbelegung des Anteils: Einnahmen 100 %, bei Vermietung der vermietete Anteil (E-22), sonst zuletzt genutzt. */
export function standardAnteil(ea: Einkunftsart, typ: Typ, kategorie: string, objekt: Objekt | undefined, gemerkt: Record<string, number>): number {
  if (typ === 'einnahme') return VOLLER_ANTEIL;
  if (ea === 'vuv') return objekt?.vermieteterAnteilProzent ?? VOLLER_ANTEIL;
  return (kategorie && gemerkt[anteilSchluessel(ea, kategorie)]) || VOLLER_ANTEIL;
}

/**
 * Kategoriewechsel im Formular: Anteil neu vorbelegen? Neuer Eintrag: immer. Bearbeiten/Kopie: nur, wenn der
 * geladene Eintrag eine Bewirtung war (dort steht der gesetzliche Satz); sonst bleibt der eigene Anteil erhalten.
 */
export function anteilNeuVorbelegen(a: { neu: boolean; vonBewirtung: boolean; geladenBewirtung: boolean }): boolean {
  return a.neu || (a.vonBewirtung && a.geladenBewirtung);
}

export interface SchnellAngaben {
  einkunftsart: Einkunftsart;
  typ: Typ;
  kategorie: string;
  betragCent: number | null;
  /** YYYY-MM-DD oder null, wenn ungültig */
  datum: string | null;
  person: Zuordnung;
  objektId?: string;
  beschreibung: string;
  /** Nur Kategorie „Bewirtung“ */
  bewirtung?: Bewirtung;
}

export type SchnellErgebnis = { ok: true; eingabe: BuchungEingabe } | { ok: false; fehler: string[]; brauchtDetails: boolean };

export function schnellEingabe(a: SchnellAngaben, h: Haushalt, objekte: readonly Objekt[], gemerkt: Record<string, number>): SchnellErgebnis {
  const fehler: string[] = [];
  if (a.betragCent === null) fehler.push('Bitte einen Betrag eingeben, z. B. 49,90.');
  if (!a.datum) fehler.push('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).');
  const kat = kategorieFinden(a.einkunftsart, a.kategorie);
  if (kat?.mitKind) return { ok: false, fehler: ['Für diese Kategorie bitte „Mehr Details“ öffnen und das Kind wählen.'], brauchtDetails: true };
  if (fehler.length) return { ok: false, fehler, brauchtDetails: false };
  const objekt = a.einkunftsart === 'vuv' ? objekte.find((o) => o.id === a.objektId) : undefined;
  const typ = a.einkunftsart === 'arbeitnehmer' ? 'ausgabe' : a.typ;
  const steuerjahr = steuerjahrAusDatum(a.datum!);
  const bewirtung: Bewirtung | undefined = kat?.mitBewirtung
    ? { kreis: a.bewirtung?.kreis ?? 'geschaeftlich', anlass: a.bewirtung?.anlass.trim() ?? '', teilnehmer: a.bewirtung?.teilnehmer.trim() ?? '' }
    : undefined;
  const e: BuchungEingabe = {
    einkunftsart: a.einkunftsart,
    person: a.einkunftsart === 'vuv' ? (objekt ? vuvZuordnung(objekt) : 'A') : a.person,
    objektId: a.einkunftsart === 'vuv' ? a.objektId || undefined : undefined,
    typ,
    datum: a.datum!,
    steuerjahr,
    kategorie: a.kategorie,
    betragCent: a.betragCent!,
    anteilProzent: bewirtung ? bewirtungAnteil(bewirtung.kreis, steuerjahr) : standardAnteil(a.einkunftsart, typ, a.kategorie, objekt, gemerkt),
    ...(bewirtung ? { bewirtung } : {}),
    steuerfrei: false,
    beschreibung: a.beschreibung.trim(),
    belegVerweis: '',
  };
  const p = pruefeBuchung(e, h, objekte);
  const meldungen = Object.values(p).filter((x): x is string => typeof x === 'string');
  if (meldungen.length) return { ok: false, fehler: meldungen, brauchtDetails: false };
  return { ok: true, eingabe: e };
}
