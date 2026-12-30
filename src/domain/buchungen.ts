/**
 * Reine Funktionen rund um Buchungen: Prüfung, Summen, Filter, Sortierung.
 */
import { beschreibungMitBewirtung, bewirtungAnteil } from './bewirtung';
import { angesetzterBetragCent, MAX_BETRAG_CENT, VOLLER_ANTEIL } from './geld';
import { istGueltigesIsoDatum } from './datum';
import { istUnterstuetztesJahr, UNTERSTUETZTE_JAHRE } from './jahreswerte';
import { kategorieAnzeige, kategorieFinden } from './kategorien';
import type { Buchung, BuchungEingabe, Haushalt, Objekt, PersonenFilter } from './typen';

export const MAX_TEXTLAENGE = 500;

export type Feld = keyof BuchungEingabe;
export type Fehlerliste = Partial<Record<Feld, string>>;

/**
 * Prüft eine Eingabe vor dem Speichern. Leere Liste = in Ordnung.
 * Die Meldungen sind für den Nutzer formuliert.
 */
export function pruefeBuchung(e: BuchungEingabe, haushalt: Haushalt, objekte: readonly Objekt[] = []): Fehlerliste {
  const f: Fehlerliste = {};
  const personIds = haushalt.personen.map((p) => p.id);

  if (e.einkunftsart === 'vuv') {
    // V+V: Beträge gelten immer für das ganze Objekt; die Person ergibt sich aus dem Eigentum (E-21).
    const objekt = e.objektId ? objekte.find((o) => o.id === e.objektId) : undefined;
    if (!objekt) {
      f.objektId = 'Bitte ein Objekt wählen.';
    } else if (e.person !== vuvZuordnung(objekt)) {
      f.person = 'Die Zuordnung ergibt sich aus den Eigentumsanteilen des Objekts.';
    }
  } else {
    if (e.objektId !== undefined) f.objektId = 'Ein Objekt gibt es nur bei Vermietung.';
    if (e.person === 'gemeinsam') {
      if (haushalt.veranlagung !== 'zusammen') {
        f.person = '„Gemeinsam“ gibt es nur bei Zusammenveranlagung.';
      } else if (e.einkunftsart === 'arbeitnehmer') {
        // Werbungskosten gehören immer zu dem Ehegatten, der die Einkünfte erzielt (ENTSCHEIDUNGEN.md, E-04).
        f.person = 'Werbungskosten gehören immer zu einer Person.';
      } else if (e.einkunftsart === 'par18') {
        f.person = 'Eine selbständige Tätigkeit gehört immer zu einer Person.';
      }
    } else if (!personIds.includes(e.person)) {
      f.person = 'Bitte eine Person wählen.';
    }
  }

  if (e.zuFreibetrag !== undefined && (e.einkunftsart !== 'par18' || e.typ !== 'ausgabe')) {
    f.zuFreibetrag = 'Nur Ausgaben der selbständigen Tätigkeit können zu einem Freibetrag gehören.';
  } else if (e.zuFreibetrag !== undefined && e.zuFreibetrag !== 'uebungsleiter' && e.zuFreibetrag !== 'ehrenamt') {
    f.zuFreibetrag = 'Ungültige Auswahl.';
  }

  if (!istGueltigesIsoDatum(e.datum)) {
    f.datum = 'Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).';
  }

  if (!Number.isInteger(e.steuerjahr) || !istUnterstuetztesJahr(e.steuerjahr)) {
    f.steuerjahr = `Steuerjahr muss zwischen ${UNTERSTUETZTE_JAHRE[0]} und ${
      UNTERSTUETZTE_JAHRE[UNTERSTUETZTE_JAHRE.length - 1]
    } liegen.`;
  }

  const kat = kategorieFinden(e.einkunftsart, e.kategorie);
  if (!kat || kat.typ !== e.typ) {
    f.kategorie = 'Bitte eine Kategorie wählen.';
  } else if (kat.nurAutomatisch) {
    f.kategorie = 'Diese Kategorie wird automatisch erzeugt.';
  }

  if (!Number.isSafeInteger(e.betragCent) || e.betragCent <= 0) {
    f.betragCent = 'Bitte einen Betrag größer als 0 eingeben.';
  } else if (e.betragCent > MAX_BETRAG_CENT) {
    f.betragCent = 'Der Betrag ist zu groß.';
  }

  if (!Number.isInteger(e.anteilProzent) || e.anteilProzent < 1 || e.anteilProzent > VOLLER_ANTEIL) {
    f.anteilProzent = 'Der Anteil muss zwischen 0,01 % und 100 % liegen.';
  }

  if (e.arbeitskostenCent !== undefined) {
    if (!kat?.mitArbeitskosten) f.arbeitskostenCent = 'Arbeitskosten gibt es nur bei haushaltsnahen Dienstleistungen und Handwerkern.';
    else if (!Number.isSafeInteger(e.arbeitskostenCent) || e.arbeitskostenCent < 0) f.arbeitskostenCent = 'Bitte einen Betrag ab 0 € eingeben.';
    else if (Number.isSafeInteger(e.betragCent) && e.arbeitskostenCent > e.betragCent) f.arbeitskostenCent = 'Die Arbeitskosten können nicht höher sein als der Rechnungsbetrag.';
  }
  if (e.kindId !== undefined && !kat?.mitKind) f.kindId = 'Ein Kind gibt es nur bei Kinderbetreuung und Schulgeld.';

  if (kat?.mitBewirtung) {
    const w = e.bewirtung;
    if (!w || (w.kreis !== 'geschaeftlich' && w.kreis !== 'kollegen')) f.bewirtung = 'Bitte wählen, wer bewirtet wurde.';
    else if (w.anlass.length > MAX_TEXTLAENGE || w.teilnehmer.length > MAX_TEXTLAENGE) f.bewirtung = `Anlass und Teilnehmer: jeweils höchstens ${MAX_TEXTLAENGE} Zeichen.`;
    else if (!f.anteilProzent && !f.steuerjahr && e.anteilProzent !== bewirtungAnteil(w.kreis, e.steuerjahr)) {
      f.anteilProzent = 'Der abziehbare Anteil der Bewirtung ist gesetzlich festgelegt.';
    }
  } else if (e.bewirtung !== undefined) f.bewirtung = 'Angaben zur Bewirtung gibt es nur in der Kategorie Bewirtung.';

  if (e.beschreibung.length > MAX_TEXTLAENGE) f.beschreibung = `Höchstens ${MAX_TEXTLAENGE} Zeichen.`;
  if (e.belegVerweis.length > MAX_TEXTLAENGE) f.belegVerweis = `Höchstens ${MAX_TEXTLAENGE} Zeichen.`;

  return f;
}

/** Zuordnung einer V+V-Buchung: alleiniger Eigentümer oder „gemeinsam“ (ENTSCHEIDUNGEN.md, E-21). */
/** Zuordnung der Buchungen eines Objekts: eine Person nur, wenn sie in allen Zeiträumen Alleineigentümer war. */
export function vuvZuordnung(o: Pick<Objekt, 'eigentum' | 'eigentumFrueher'>): Buchung['person'] {
  const zeitraeume = [o.eigentum, ...(o.eigentumFrueher ?? []).map((z) => z.eigentum)];
  const personen = new Set(zeitraeume.flatMap((e) => e.map((x) => x.person)));
  return zeitraeume.every((e) => e.length === 1) && personen.size === 1 ? o.eigentum[0].person : 'gemeinsam';
}

/** Eigentumsanteile, die im Jahr gelten (E-32). */
export function eigentumImJahr(o: Pick<Objekt, 'eigentum' | 'eigentumFrueher'>, jahr: number): Objekt['eigentum'] {
  const z = [...(o.eigentumFrueher ?? [])].sort((a, b) => a.bisJahr - b.bisJahr).find((x) => jahr <= x.bisJahr);
  return z ? z.eigentum : o.eigentum;
}

/**
 * Neue Anteile ab einem Jahr: Die bisher in `abJahr − 1` geltenden Anteile werden als früherer Zeitraum festgehalten.
 * `abJahr` null: die neuen Anteile gelten für alle Jahre (frühere Zeiträume entfallen).
 */
export function eigentumAbJahr(alt: Pick<Objekt, 'eigentum' | 'eigentumFrueher'>, abJahr: number | null): Objekt['eigentumFrueher'] {
  if (abJahr === null) return [];
  const bis = abJahr - 1;
  const frueher = (alt.eigentumFrueher ?? []).filter((z) => z.bisJahr < bis);
  return [...frueher, { bisJahr: bis, eigentum: eigentumImJahr(alt, bis) }].sort((a, b) => a.bisJahr - b.bisJahr);
}

/** Beleg vorhanden: verknüpftes Foto/PDF oder Angabe, wo das Original liegt. */
export function hatBeleg(b: Pick<Buchung, 'belegAnzahl' | 'belegVerweis'>): boolean {
  return (b.belegAnzahl ?? 0) > 0 || b.belegVerweis.trim() !== '';
}

export function hatFehler(f: Fehlerliste): boolean {
  return Object.keys(f).length > 0;
}

/** Angesetzter Betrag mit Vorzeichen: Minderungen (z. B. Arbeitgeber-Erstattung) zählen negativ. */
export function wirksamerBetragCent(b: Pick<Buchung, 'einkunftsart' | 'kategorie' | 'betragCent' | 'anteilProzent'>): number {
  const angesetzt = angesetzterBetragCent(b.betragCent, b.anteilProzent);
  const kat = kategorieFinden(b.einkunftsart, b.kategorie);
  if (kat?.wirkung === 'neutral') return 0;
  return kat?.wirkung === 'minderung' ? -angesetzt : angesetzt;
}

export interface Filter {
  steuerjahr: number;
  einkunftsart: Buchung['einkunftsart'];
  person: PersonenFilter;
  text?: string;
  kategorie?: string;
}

const normal = (s: string) => s.toLocaleLowerCase('de-DE').normalize('NFC').trim();

/** Wählt die sichtbaren (nicht gelöschten) Buchungen nach Filter aus. */
export function filtereBuchungen(alle: readonly Buchung[], filter: Filter): Buchung[] {
  const suche = filter.text ? normal(filter.text) : '';
  return alle.filter((b) => {
    if (b.geloeschtAm) return false;
    if (b.steuerjahr !== filter.steuerjahr) return false;
    if (b.einkunftsart !== filter.einkunftsart) return false;
    if (filter.person !== 'beide' && b.person !== filter.person && b.person !== 'gemeinsam') return false;
    if (filter.kategorie && b.kategorie !== filter.kategorie) return false;
    if (suche) {
      const heuhaufen = normal(
        `${beschreibungMitBewirtung(b)} ${b.belegVerweis} ${kategorieAnzeige(b.einkunftsart, b.kategorie)}`,
      );
      if (!heuhaufen.includes(suche)) return false;
    }
    return true;
  });
}

/** Neueste zuerst; bei gleichem Datum die zuletzt angelegte zuerst. */
export function sortiereBuchungen(liste: readonly Buchung[]): Buchung[] {
  return [...liste].sort((a, b) =>
    a.datum !== b.datum ? (a.datum < b.datum ? 1 : -1) : a.erstelltAm < b.erstelltAm ? 1 : a.erstelltAm > b.erstelltAm ? -1 : 0,
  );
}

/** Summe der wirksamen Beträge (Minderungen abgezogen). Kann negativ sein. */
export function summeWirksam(liste: readonly Buchung[]): number {
  return liste.reduce((s, b) => s + wirksamerBetragCent(b), 0);
}

/** Summe je Kategorie, absteigend nach Betrag (für die Übersicht). */
export function summenJeKategorie(liste: readonly Buchung[]): { kategorie: string; summeCent: number }[] {
  const m = new Map<string, number>();
  for (const b of liste) m.set(b.kategorie, (m.get(b.kategorie) ?? 0) + wirksamerBetragCent(b));
  return [...m.entries()]
    .map(([kategorie, summeCent]) => ({ kategorie, summeCent }))
    .filter((x) => x.summeCent !== 0)
    .sort((a, b) => b.summeCent - a.summeCent);
}
