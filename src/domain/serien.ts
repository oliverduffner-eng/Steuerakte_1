/**
 * Wiederkehrende Buchungen (SPEC 4 „Serie“): Termine einer Serie bis zu einem Stichtag.
 * Tag im Monat > Monatslänge → letzter Tag des Monats (z. B. 31. → 28./29. Februar).
 */
import { istGueltigesIsoDatum, tageImMonat } from './datum';
import type { Rhythmus, Serie } from './typen';

export const MONATE_JE_RHYTHMUS: Record<Rhythmus, number> = {
  monatlich: 1,
  vierteljaehrlich: 3,
  halbjaehrlich: 6,
  jaehrlich: 12,
};

export const RHYTHMUS_TEXT: Record<Rhythmus, string> = {
  monatlich: 'monatlich',
  vierteljaehrlich: 'vierteljährlich',
  halbjaehrlich: 'halbjährlich',
  jaehrlich: 'jährlich',
};

/** Höchstzahl Termine je Aufruf, damit ein Tippfehler im Jahr keine Tausende Buchungen erzeugt. */
export const MAX_TERMINE = 120;

export function pruefeSerie(s: Pick<Serie, 'rhythmus' | 'tagImMonat' | 'beginn' | 'ende'>): string | null {
  if (!(s.rhythmus in MONATE_JE_RHYTHMUS)) return 'Bitte einen Rhythmus wählen.';
  if (!Number.isInteger(s.tagImMonat) || s.tagImMonat < 1 || s.tagImMonat > 31) return 'Tag im Monat muss zwischen 1 und 31 liegen.';
  if (!istGueltigesIsoDatum(s.beginn)) return 'Beginn ist kein gültiges Datum.';
  if (s.ende !== undefined && (!istGueltigesIsoDatum(s.ende) || s.ende < s.beginn)) return 'Das Ende muss nach dem Beginn liegen.';
  return null;
}

/**
 * Alle Termine der Serie von `beginn` bis einschließlich min(ende, bis), höchstens MAX_TERMINE.
 * Mit `nach` nur Termine nach diesem Datum (bereits erzeugte werden übersprungen).
 * Der erste Termin liegt im Monat des Beginns (am Tag im Monat), wenn dieser Tag
 * nicht vor dem Beginn liegt; sonst im nächsten Rhythmus-Monat.
 */
export function termine(s: Pick<Serie, 'rhythmus' | 'tagImMonat' | 'beginn' | 'ende'>, bis: string, nach?: string): string[] {
  const fehler = pruefeSerie(s);
  if (fehler) throw new Error(fehler);
  if (!istGueltigesIsoDatum(bis)) throw new Error('Stichtag ungültig');
  const grenze = s.ende && s.ende < bis ? s.ende : bis;
  const schritt = MONATE_JE_RHYTHMUS[s.rhythmus];
  let jahr = Number(s.beginn.slice(0, 4));
  let monat = Number(s.beginn.slice(5, 7));
  const ergebnis: string[] = [];
  for (let i = 0; i < 10000 && ergebnis.length < MAX_TERMINE; i++) {
    const tag = Math.min(s.tagImMonat, tageImMonat(jahr, monat));
    const datum = `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
    if (datum > grenze) break;
    if (datum >= s.beginn && (nach === undefined || datum > nach)) ergebnis.push(datum);
    monat += schritt;
    while (monat > 12) {
      monat -= 12;
      jahr += 1;
    }
  }
  return ergebnis;
}
