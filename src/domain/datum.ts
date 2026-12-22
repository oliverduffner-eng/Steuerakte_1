/** Datumsfunktionen. Gespeichert wird immer `YYYY-MM-DD`. */

export function istGueltigesIsoDatum(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const j = Number(m[1]);
  const mo = Number(m[2]);
  const t = Number(m[3]);
  if (j < 1900 || j > 2100 || mo < 1 || mo > 12 || t < 1) return false;
  return t <= tageImMonat(j, mo);
}

export function tageImMonat(jahr: number, monat: number): number {
  return new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
}

/** "2026-03-05" → 2026 */
export function steuerjahrAusDatum(iso: string): number {
  if (!istGueltigesIsoDatum(iso)) throw new Error(`Ungültiges Datum: ${iso}`);
  return Number(iso.slice(0, 4));
}

/** "2026-03-05" → "05.03.2026" */
export function formatDeutschesDatum(iso: string): string {
  if (!istGueltigesIsoDatum(iso)) return iso;
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}

/**
 * "5.3.2026", "05.03.2026", "05.03.26" → "2026-03-05". Zweistellige Jahre
 * werden als 20xx gelesen. Ungültige Eingaben → null.
 */
export function parseDeutschesDatum(eingabe: string): string | null {
  const m = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})\s*$/.exec(eingabe);
  if (!m) return null;
  const jahr = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const iso = `${jahr}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return istGueltigesIsoDatum(iso) ? iso : null;
}

/** Heutiges Datum in der Ortszeit des Geräts als `YYYY-MM-DD`. */
export function heuteIso(jetzt: Date = new Date()): string {
  const j = jetzt.getFullYear();
  const m = String(jetzt.getMonth() + 1).padStart(2, '0');
  const t = String(jetzt.getDate()).padStart(2, '0');
  return `${j}-${m}-${t}`;
}

/** Der Tag vor `iso`. */
export function vortag(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Raster eines Monats für den Kalender (Wochen ab Montag). Leere Felder vor dem 1. und nach dem
 * Monatsende sind null. Beispiel Dezember 2026: der 1. ist ein Dienstag → [null, 1, 2, …].
 */
export function monatsRaster(jahr: number, monat: number): (number | null)[][] {
  const ersterWochentag = (new Date(Date.UTC(jahr, monat - 1, 1)).getUTCDay() + 6) % 7; // 0 = Montag
  const tage = tageImMonat(jahr, monat);
  const zellen: (number | null)[] = [...Array(ersterWochentag).fill(null), ...Array.from({ length: tage }, (_, i) => i + 1)];
  while (zellen.length % 7 !== 0) zellen.push(null);
  const wochen: (number | null)[][] = [];
  for (let i = 0; i < zellen.length; i += 7) wochen.push(zellen.slice(i, i + 7));
  return wochen;
}

/** Monat davor/danach: naechsterMonat(2026, 12, 1) = { jahr: 2027, monat: 1 } */
export function naechsterMonat(jahr: number, monat: number, schritt: 1 | -1): { jahr: number; monat: number } {
  const m = monat - 1 + schritt;
  return { jahr: jahr + Math.floor(m / 12), monat: ((m % 12) + 12) % 12 + 1 };
}

export const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'] as const;
