/**
 * Geldbeträge: immer ganze Cent (Integer). Prozente: Hundertstel-Prozent
 * (Integer, 100 % = 10000). Anzeige im deutschen Format.
 */

/** Größter erlaubter Einzelbetrag: 99.999.999,99 € (hält Rechnungen sicher im Integer-Bereich). */
export const MAX_BETRAG_CENT = 9_999_999_999;
export const VOLLER_ANTEIL = 10000;

const tausender = (ziffern: string): string => ziffern.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** 123456 → "1.234,56 €"; negative Beträge mit Minus davor. */
export function formatEuro(cent: number): string {
  if (!Number.isSafeInteger(cent)) throw new Error(`Kein ganzer Cent-Betrag: ${cent}`);
  const negativ = cent < 0;
  const abs = Math.abs(cent);
  const euro = Math.floor(abs / 100);
  const rest = abs % 100;
  return `${negativ ? '−' : ''}${tausender(String(euro))},${String(rest).padStart(2, '0')} €`;
}

/** Für Eingabefelder: 123456 → "1234,56" (ohne Tausenderpunkte und €). */
export function centZuEingabe(cent: number): string {
  const euro = Math.floor(cent / 100);
  const rest = cent % 100;
  return `${euro},${String(rest).padStart(2, '0')}`;
}

/**
 * Liest einen deutsch eingegebenen Betrag. Erlaubt: "12", "12,5", "12,50",
 * "1.234,56", "1234.56" (Punkt als Dezimaltrenner nur mit 1–2 Nachkommastellen
 * und ohne Komma), Leerzeichen und "€".
 * Gibt null zurück, wenn die Eingabe kein gültiger nicht-negativer Betrag ist.
 * Mehr als zwei Nachkommastellen werden abgelehnt, nicht gerundet.
 */
export function parseEuroEingabe(eingabe: string): number | null {
  let s = eingabe.replace(/\s|€/g, '');
  if (s === '') return null;
  if (s.includes(',')) {
    // Punkte sind Tausendertrenner und müssen an korrekten Stellen stehen.
    const [ganz, ...nachkomma] = s.split(',');
    if (nachkomma.length !== 1) return null;
    if (ganz.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(ganz)) return null;
    s = `${ganz.replace(/\./g, '')}.${nachkomma[0]}`;
  } else if (/^\d+\.\d{1,2}$/.test(s)) {
    // "12.5" oder "12.50": Punkt als Dezimaltrenner (z. B. aus der Zwischenablage).
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(s);
  if (!m) return null;
  const euro = Number(m[1]);
  const cent = Number((m[2] ?? '').padEnd(2, '0') || '0');
  const ergebnis = euro * 100 + cent;
  if (!Number.isSafeInteger(ergebnis) || ergebnis > MAX_BETRAG_CENT) return null;
  return ergebnis;
}

/** 6667 → "66,67 %", 10000 → "100 %". */
export function formatProzent(hundertstel: number): string {
  const ganz = Math.floor(hundertstel / 100);
  const rest = hundertstel % 100;
  return rest === 0 ? `${ganz} %` : `${ganz},${String(rest).padStart(2, '0').replace(/0$/, '')} %`;
}

/** "66,67" → 6667; erlaubt 0,01 bis 100. Sonst null. */
export function parseProzentEingabe(eingabe: string): number | null {
  const s = eingabe.replace(/\s|%/g, '').replace(',', '.');
  const m = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const wert = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0');
  if (wert < 1 || wert > VOLLER_ANTEIL) return null;
  return wert;
}

/**
 * Angesetzter Betrag = Betrag × Anteil. Ergebnis in ganzen Cent, kaufmännisch
 * gerundet (ab 0,5 Cent aufrunden). Siehe ENTSCHEIDUNGEN.md, E-03.
 */
export function angesetzterBetragCent(betragCent: number, anteilProzent: number): number {
  if (!Number.isSafeInteger(betragCent) || betragCent < 0) throw new Error('Ungültiger Betrag');
  if (!Number.isInteger(anteilProzent) || anteilProzent < 0 || anteilProzent > VOLLER_ANTEIL) {
    throw new Error('Ungültiger Anteil');
  }
  return Math.floor((betragCent * anteilProzent + VOLLER_ANTEIL / 2) / VOLLER_ANTEIL);
}
