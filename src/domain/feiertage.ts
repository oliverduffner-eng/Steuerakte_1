/**
 * Gesetzliche Feiertage je Bundesland (für Wochenmuster und Fristverschiebung nach § 108 Abs. 3 AO).
 * Nur landesweite Feiertage. Feiertage, die nur in einzelnen Gemeinden gelten
 * (Fronleichnam in Teilen Sachsens und Thüringens, Mariä Himmelfahrt in Teilen Bayerns,
 * Augsburger Friedensfest), sind nicht enthalten. ENTSCHEIDUNGEN.md, E-43.
 */
import type { Bundesland } from './typen';

export interface Feiertag {
  datum: string;
  name: string;
}

function iso(j: number, m: number, t: number): string {
  return `${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`;
}

/** Ostersonntag (gaußsche Osterformel, Ergänzung von Lichtenberg), gregorianischer Kalender. */
export function ostersonntag(jahr: number): string {
  const k = Math.floor(jahr / 100);
  const m = 15 + Math.floor((3 * k + 3) / 4) - Math.floor((8 * k + 13) / 25);
  const s = 2 - Math.floor((3 * k + 3) / 4);
  const a = jahr % 19;
  const d = (19 * a + m) % 30;
  const r = Math.floor((d + Math.floor(a / 11)) / 29);
  const og = 21 + d - r;
  const sz = 7 - ((jahr + Math.floor(jahr / 4) + s) % 7);
  const oe = 7 - ((og - sz) % 7);
  const os = og + oe; // Tag im März (32 = 1. April)
  return os > 31 ? iso(jahr, 4, os - 31) : iso(jahr, 3, os);
}

/** Tage zu einem ISO-Datum addieren (UTC, ohne Zeitzonenfehler). */
export function plusTage(datum: string, tage: number): string {
  const [j, m, t] = datum.split('-').map(Number);
  const d = new Date(Date.UTC(j, m - 1, t + tage));
  return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Wochentag: 0 = Sonntag … 6 = Samstag. */
export function wochentag(datum: string): number {
  const [j, m, t] = datum.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, t)).getUTCDay();
}

const NUR = (...l: Bundesland[]) => l;

export function feiertage(jahr: number, land: Bundesland): Feiertag[] {
  const ostern = ostersonntag(jahr);
  const liste: { datum: string; name: string; laender?: Bundesland[] }[] = [
    { datum: iso(jahr, 1, 1), name: 'Neujahr' },
    { datum: iso(jahr, 1, 6), name: 'Heilige Drei Könige', laender: NUR('BW', 'BY', 'ST') },
    { datum: iso(jahr, 3, 8), name: 'Internationaler Frauentag', laender: jahr >= 2023 ? NUR('BE', 'MV') : NUR('BE') },
    { datum: plusTage(ostern, -2), name: 'Karfreitag' },
    { datum: plusTage(ostern, 1), name: 'Ostermontag' },
    { datum: iso(jahr, 5, 1), name: 'Tag der Arbeit' },
    { datum: plusTage(ostern, 39), name: 'Christi Himmelfahrt' },
    { datum: plusTage(ostern, 50), name: 'Pfingstmontag' },
    { datum: plusTage(ostern, 60), name: 'Fronleichnam', laender: NUR('BW', 'BY', 'HE', 'NW', 'RP', 'SL') },
    { datum: iso(jahr, 8, 15), name: 'Mariä Himmelfahrt', laender: NUR('SL') },
    { datum: iso(jahr, 9, 20), name: 'Weltkindertag', laender: NUR('TH') },
    { datum: iso(jahr, 10, 3), name: 'Tag der Deutschen Einheit' },
    { datum: iso(jahr, 10, 31), name: 'Reformationstag', laender: NUR('BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH') },
    { datum: iso(jahr, 11, 1), name: 'Allerheiligen', laender: NUR('BW', 'BY', 'NW', 'RP', 'SL') },
    // Buß- und Bettag: Mittwoch vor dem 23. November
    { datum: plusTage(iso(jahr, 11, 22), -((wochentag(iso(jahr, 11, 22)) - 3 + 7) % 7)), name: 'Buß- und Bettag', laender: NUR('SN') },
    { datum: iso(jahr, 12, 25), name: '1. Weihnachtstag' },
    { datum: iso(jahr, 12, 26), name: '2. Weihnachtstag' },
  ];
  return liste.filter((f) => !f.laender || f.laender.includes(land)).map(({ datum, name }) => ({ datum, name }));
}

export function istFeiertag(datum: string, land: Bundesland): boolean {
  return feiertage(Number(datum.slice(0, 4)), land).some((f) => f.datum === datum);
}

/** Nächster Werktag ab `datum` (Samstag, Sonntag, Feiertag → weiter), § 108 Abs. 3 AO. */
export function naechsterWerktag(datum: string, land: Bundesland): string {
  let d = datum;
  while (wochentag(d) === 0 || wochentag(d) === 6 || istFeiertag(d, land)) d = plusTage(d, 1);
  return d;
}
