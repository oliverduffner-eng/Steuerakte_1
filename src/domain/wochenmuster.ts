/**
 * Wochenmuster für Pendler- und Homeoffice-Pauschale (SPEC 8.3, ENTSCHEIDUNGEN.md E-46).
 * Aus Wochenmuster, Abwesenheiten, Feiertagen des Bundeslandes und einzeln umgestellten Tagen
 * zählt die App Bürotage und Homeoffice-Tage je Person und Jahr.
 * Grundsatz: je Tag entweder Pendler- oder Homeoffice-Pauschale. Ausnahme: Steht dauerhaft
 * kein anderer Arbeitsplatz zur Verfügung, gibt es die HO-Pauschale auch an Tagen mit Fahrt
 * (§ 4 Abs. 5 Satz 1 Nr. 6c Satz 2 EStG).
 */
import { feiertage, plusTage, wochentag } from './feiertage';
import { formatEuro } from './geld';
import { jahreswerte } from './jahreswerte';
import type { Bundesland, PersonId } from './typen';

/** B = Büro (Fahrt zur ersten Tätigkeitsstätte), H = Homeoffice, F = frei */
export type TagArt = 'B' | 'H' | 'F';

export interface Wochenmuster {
  id: string;
  person: PersonId;
  gueltigAb: string;
  gueltigBis?: string;
  /** sieben Zeichen Montag bis Sonntag, z. B. "BBBHHFF" */
  tage: string;
  /** volle Kilometer der einfachen Entfernung */
  entfernungKm: number;
  keinAndererArbeitsplatz: boolean;
  eigenerPkw: boolean;
}

export type AbwesenheitArt = 'urlaub' | 'krank' | 'sonstiges';
export interface Abwesenheit {
  id: string;
  person: PersonId;
  von: string;
  bis: string;
  art: AbwesenheitArt;
}

export interface TagAusnahme {
  person: PersonId;
  datum: string;
  art: TagArt;
}

export interface TagInfo {
  datum: string;
  art: TagArt;
  /** Warum der Tag so zählt */
  grund: 'muster' | 'feiertag' | 'abwesend' | 'ausnahme' | 'kein_muster';
  feiertag?: string;
  muster?: Wochenmuster;
}

export const MUSTER_VORLAGE = 'BBBHHFF'; // Klassiker: 3 Tage Büro, 2 Tage Homeoffice (SPEC §0)

export function pruefeWochenmuster(m: Omit<Wochenmuster, 'id'>): string | null {
  if (!/^[BHF]{7}$/.test(m.tage)) return 'Bitte für jeden Wochentag Büro, Homeoffice oder frei wählen.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(m.gueltigAb)) return 'Bitte ein gültiges Startdatum eingeben.';
  if (m.gueltigBis && m.gueltigBis < m.gueltigAb) return 'Das Ende liegt vor dem Beginn.';
  if (!Number.isInteger(m.entfernungKm) || m.entfernungKm < 0 || m.entfernungKm > 1000) return 'Entfernung: bitte volle Kilometer zwischen 0 und 1000.';
  if (m.tage.includes('B') && m.entfernungKm < 1) return 'Für Bürotage bitte die Entfernung eintragen.';
  return null;
}

/** Montag = 0 … Sonntag = 6 (Position im Muster). */
function musterIndex(datum: string): number {
  return (wochentag(datum) + 6) % 7;
}

/** Gültiges Muster an einem Tag: das zuletzt begonnene, dessen Zeitraum den Tag umfasst. */
export function musterAm(datum: string, muster: readonly Wochenmuster[]): Wochenmuster | undefined {
  return muster
    .filter((m) => m.gueltigAb <= datum && (!m.gueltigBis || datum <= m.gueltigBis))
    .sort((a, b) => (a.gueltigAb < b.gueltigAb ? 1 : -1))[0];
}

export function tageDesJahres(
  jahr: number,
  person: PersonId,
  land: Bundesland,
  muster: readonly Wochenmuster[],
  abwesenheiten: readonly Abwesenheit[],
  ausnahmen: readonly TagAusnahme[],
): TagInfo[] {
  const ft = new Map(feiertage(jahr, land).map((f) => [f.datum, f.name]));
  const eigeneMuster = muster.filter((m) => m.person === person);
  const abw = abwesenheiten.filter((a) => a.person === person);
  const aus = new Map(ausnahmen.filter((a) => a.person === person).map((a) => [a.datum, a.art]));
  const ergebnis: TagInfo[] = [];
  for (let d = `${jahr}-01-01`; d.startsWith(String(jahr)); d = plusTage(d, 1)) {
    const m = musterAm(d, eigeneMuster);
    const a = aus.get(d);
    if (a) {
      ergebnis.push({ datum: d, art: a, grund: 'ausnahme', feiertag: ft.get(d), muster: m });
    } else if (ft.has(d)) {
      ergebnis.push({ datum: d, art: 'F', grund: 'feiertag', feiertag: ft.get(d), muster: m });
    } else if (abw.some((x) => x.von <= d && d <= x.bis)) {
      ergebnis.push({ datum: d, art: 'F', grund: 'abwesend', muster: m });
    } else if (m) {
      ergebnis.push({ datum: d, art: m.tage[musterIndex(d)] as TagArt, grund: 'muster', muster: m });
    } else {
      ergebnis.push({ datum: d, art: 'F', grund: 'kein_muster' });
    }
  }
  return ergebnis;
}

export interface WochenmusterErgebnis {
  buerotage: number;
  homeofficeTage: number;
  /** Bürotage ohne gültiges Muster (im Kalender umgestellt): zählen mit 0 km */
  buerotageOhneMuster: number;
  /** Bürotage, an denen zusätzlich die HO-Pauschale gilt (kein anderer Arbeitsplatz) */
  hoAnBuerotagen: number;
  fahrtCent: number;
  fahrtUngekapptCent: number;
  fahrtGekappt: boolean;
  homeofficeCent: number;
  homeofficeGekappt: boolean;
  beschreibungFahrt: string;
  beschreibungHomeoffice: string;
  rechenwegFahrt: string;
  rechenwegHomeoffice: string;
}

/**
 * Pauschalen aus den gezählten Tagen. Entfernungspauschale je Bürotag nach der Entfernung des
 * an diesem Tag gültigen Musters. Höchstbetrag 4.500 € gilt nicht, soweit ein eigener oder
 * überlassener Pkw genutzt wird: angesetzt wird höchstens der größere Wert aus 4.500 € und
 * dem Pkw-Anteil (§ 9 Abs. 1 Satz 3 Nr. 4 Satz 2 EStG). TODO Oli prüfen (gemischte Muster).
 */
export function berechneWochenmuster(jahr: number, tage: readonly TagInfo[]): WochenmusterErgebnis {
  const w = jahreswerte(jahr);
  const ep = w.entfernungspauschale.wert;
  const ho = w.homeofficePauschale.wert;
  let buero = 0;
  let hoTage = 0;
  let hoAnBuero = 0;
  let ohneMuster = 0;
  let mitPkw = 0;
  let ohnePkw = 0;
  const kmZaehler = new Map<number, number>();
  for (const t of tage) {
    if (t.art === 'B') {
      buero += 1;
      if (!t.muster) ohneMuster += 1;
      const km = t.muster?.entfernungKm ?? 0;
      const satz = Math.min(km, 20) * ep.bis20KmCent + Math.max(0, km - 20) * ep.ab21KmCent;
      if (t.muster?.eigenerPkw === false) ohnePkw += satz;
      else mitPkw += satz;
      kmZaehler.set(km, (kmZaehler.get(km) ?? 0) + 1);
      if (t.muster?.keinAndererArbeitsplatz) hoAnBuero += 1;
    } else if (t.art === 'H') {
      hoTage += 1;
    }
  }
  const ungekappt = mitPkw + ohnePkw;
  const grenze = Math.max(ep.hoechstbetragOhnePkwCent, mitPkw);
  const fahrt = Math.min(ungekappt, grenze);
  const hoAlle = hoTage + hoAnBuero;
  const hoUngekappt = hoAlle * ho.jeTagCent;
  const hoBetrag = Math.min(hoUngekappt, ho.hoechstbetragCent);
  const kmText = [...kmZaehler.entries()].map(([km, n]) => `${km} km × ${n} Tage`).join(', ');
  return {
    buerotage: buero,
    homeofficeTage: hoTage,
    buerotageOhneMuster: ohneMuster,
    hoAnBuerotagen: hoAnBuero,
    fahrtCent: fahrt,
    fahrtUngekapptCent: ungekappt,
    fahrtGekappt: fahrt < ungekappt,
    homeofficeCent: hoBetrag,
    homeofficeGekappt: hoBetrag < hoUngekappt,
    beschreibungFahrt: `Pendlerpauschale ${kmText || '0 Tage'} (Wochenmuster)`,
    beschreibungHomeoffice: `Homeoffice-Pauschale ${hoAlle} Tage (Wochenmuster)`,
    rechenwegFahrt: `${buero} Bürotage (${kmText || '–'}) = ${formatEuro(ungekappt)}${fahrt < ungekappt ? `, begrenzt auf ${formatEuro(fahrt)} (ohne eigenen Pkw höchstens ${formatEuro(ep.hoechstbetragOhnePkwCent)})` : ''}`,
    rechenwegHomeoffice: `${hoTage} Homeoffice-Tage${hoAnBuero ? ` + ${hoAnBuero} Bürotage ohne anderen Arbeitsplatz` : ''} × ${formatEuro(ho.jeTagCent)} = ${formatEuro(hoUngekappt)}${hoBetrag < hoUngekappt ? `, begrenzt auf ${formatEuro(hoBetrag)}` : ''}`,
  };
}
