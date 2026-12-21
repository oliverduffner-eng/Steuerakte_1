/**
 * Vermietung und Verpachtung (SPEC 5.2, 6.2):
 * Ergebnis je Objekt = Einnahmen − Werbungskosten, verteilt nach Eigentumsanteilen.
 * Teilweise Eigennutzung: Das Formular schlägt bei Ausgaben den vermieteten
 * Anteil als Anteil vor (ENTSCHEIDUNGEN.md, E-22).
 */
import { eigentumImJahr, wirksamerBetragCent } from './buchungen';
import { istGueltigesIsoDatum } from './datum';
import { MAX_BETRAG_CENT, VOLLER_ANTEIL } from './geld';
import type { Buchung, Haushalt, Objekt, PersonId } from './typen';
import { verteileCent } from './verteilung';

export interface ObjektFehler {
  name?: string;
  eigentum?: string;
  vermieteterAnteil?: string;
  kauf?: string;
}

export function pruefeObjekt(o: Omit<Objekt, 'id'>, h: Haushalt, aktuellesJahr: number): ObjektFehler {
  const f: ObjektFehler = {};
  const name = o.name.trim();
  if (!name) f.name = 'Bitte einen Namen eingeben, z. B. „Wohnung Musterstraße“.';
  else if (name.length > 60) f.name = 'Höchstens 60 Zeichen.';
  const ids = h.personen.map((p) => p.id);
  const summe = o.eigentum.reduce((s, e) => s + e.anteilProzent, 0);
  if (o.eigentum.length === 0) f.eigentum = 'Bitte mindestens eine Eigentümerin oder einen Eigentümer angeben.';
  else if (o.eigentum.some((e) => !ids.includes(e.person))) f.eigentum = 'Eigentümer muss eine Person der Akte sein.';
  else if (new Set(o.eigentum.map((e) => e.person)).size !== o.eigentum.length) f.eigentum = 'Jede Person nur einmal.';
  else if (o.eigentum.some((e) => !Number.isInteger(e.anteilProzent) || e.anteilProzent <= 0)) f.eigentum = 'Anteile müssen größer als 0 sein.';
  else if (summe > VOLLER_ANTEIL) f.eigentum = 'Die Anteile dürfen zusammen höchstens 100 % ergeben. Weniger als 100 %: Der Rest gehört Personen außerhalb der Akte (z. B. Geschwister).';
  if (!Number.isInteger(o.vermieteterAnteilProzent) || o.vermieteterAnteilProzent < 1 || o.vermieteterAnteilProzent > VOLLER_ANTEIL) {
    f.vermieteterAnteil = 'Der vermietete Anteil muss zwischen 0,01 % und 100 % liegen.';
  }
  for (const z of o.eigentumFrueher ?? []) {
    const s = z.eigentum.reduce((x, e) => x + e.anteilProzent, 0);
    if (!Number.isInteger(z.bisJahr) || z.bisJahr < 1900 || z.bisJahr > aktuellesJahr + 5) f.eigentum = 'Frühere Eigentumsanteile: Jahr ungültig.';
    else if (z.eigentum.length === 0 || z.eigentum.some((e) => !ids.includes(e.person) || !Number.isInteger(e.anteilProzent) || e.anteilProzent <= 0) || s > VOLLER_ANTEIL) {
      f.eigentum = `Frühere Eigentumsanteile bis ${z.bisJahr} sind ungültig.`;
    }
  }
  if (new Set((o.eigentumFrueher ?? []).map((z) => z.bisJahr)).size !== (o.eigentumFrueher ?? []).length) f.eigentum = 'Frühere Eigentumsanteile: jedes Jahr nur einmal.';
  if (o.kaufdatum !== undefined && !istGueltigesIsoDatum(o.kaufdatum)) f.kauf = 'Kaufdatum ungültig.';
  if (o.verkauftAm !== undefined) {
    if (!istGueltigesIsoDatum(o.verkauftAm)) f.kauf = 'Verkaufsdatum ungültig.';
    else if (o.kaufdatum !== undefined && o.verkauftAm < o.kaufdatum) f.kauf = 'Das Verkaufsdatum liegt vor dem Kaufdatum.';
  }
  if (o.fertigstellungsjahr !== undefined && (!Number.isInteger(o.fertigstellungsjahr) || o.fertigstellungsjahr < 1800 || o.fertigstellungsjahr > aktuellesJahr + 5)) f.kauf = 'Baujahr ungültig.';
  for (const c of [o.kaufpreisCent, o.anschaffungsnebenkostenCent]) {
    if (c !== undefined && (!Number.isSafeInteger(c) || c < 0 || c > MAX_BETRAG_CENT)) f.kauf = 'Betrag ungültig.';
  }
  if (o.gebaeudeanteilProzent !== undefined && (!Number.isInteger(o.gebaeudeanteilProzent) || o.gebaeudeanteilProzent < 1 || o.gebaeudeanteilProzent > VOLLER_ANTEIL)) f.kauf = 'Gebäudeanteil muss zwischen 0,01 % und 100 % liegen.';
  return f;
}

export function objektHatFehler(f: ObjektFehler): boolean {
  return Object.keys(f).length > 0;
}

export interface ObjektErgebnis {
  objektId: string;
  einnahmenCent: number;
  ausgabenCent: number;
  ergebnisCent: number;
  /** Anteil je Person der Akte; ein Rest für Miteigentümer außerhalb der Akte ist nicht enthalten */
  jePerson: Map<PersonId, number>;
}

/** Ergebnis eines Objekts im Jahr (nur nicht gelöschte Buchungen des Jahres). */
export function objektErgebnis(o: Objekt, buchungen: readonly Buchung[], jahr: number): ObjektErgebnis {
  const eigene = buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === 'vuv' && b.objektId === o.id && b.steuerjahr === jahr);
  const einnahmen = eigene.filter((b) => b.typ === 'einnahme').reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const ausgaben = eigene.filter((b) => b.typ === 'ausgabe').reduce((s, b) => s + wirksamerBetragCent(b), 0);
  const ergebnis = einnahmen - ausgaben;
  return {
    objektId: o.id,
    einnahmenCent: einnahmen,
    ausgabenCent: ausgaben,
    ergebnisCent: ergebnis,
    jePerson: verteileAufPersonen(ergebnis, { eigentum: eigentumImJahr(o, jahr) }),
  };
}

/**
 * Beträge werden immer für das ganze Objekt erfasst; die Akte-Personen erhalten
 * ihren Anteil. Ein Rest bis 100 % gehört Miteigentümern außerhalb der Akte.
 */
export function verteileAufPersonen(betragCent: number, o: Pick<Objekt, 'eigentum'>): Map<PersonId, number> {
  const summe = o.eigentum.reduce((s, e) => s + e.anteilProzent, 0);
  const anteile: { schluessel: PersonId | 'dritte'; anteil: number }[] = o.eigentum.map((e) => ({ schluessel: e.person, anteil: e.anteilProzent }));
  if (summe < VOLLER_ANTEIL) anteile.push({ schluessel: 'dritte', anteil: VOLLER_ANTEIL - summe });
  const m = verteileCent(betragCent, anteile);
  m.delete('dritte');
  return m as Map<PersonId, number>;
}

/** Einkünfte aus V+V einer Person im Jahr (Summe über alle Objekte). */
export function einkuenfteVuv(objekte: readonly Objekt[], buchungen: readonly Buchung[], jahr: number, person: PersonId): number {
  return objekte.reduce((s, o) => s + (objektErgebnis(o, buchungen, jahr).jePerson.get(person) ?? 0), 0);
}

export { vuvZuordnung } from './buchungen';
