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
