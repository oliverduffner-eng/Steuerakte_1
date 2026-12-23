/**
 * Fristen (SPEC 8.2, von Oli bestätigt am 19.12.2026). Fällt das Fristende auf einen Samstag,
 * Sonntag oder Feiertag, endet die Frist am nächsten Werktag (§ 108 Abs. 3 AO).
 */
import { naechsterWerktag } from './feiertage';
import type { Bundesland } from './typen';

export type FristArt = 'abgabe' | 'abgabeBerater' | 'vorauszahlung' | 'freiwillig';

export interface Frist {
  art: FristArt;
  /** Fälligkeit bzw. Fristende (YYYY-MM-DD), bereits auf den Werktag verschoben */
  datum: string;
  /** Steuerjahr, zu dem die Frist gehört */
  jahr: number;
  titel: string;
  grundlage: string;
}

/** Abgabefrist ohne Berater: 31.07. des Folgejahres; VZ 2023: 31.08.2024 (→ 02.09.2024). */
export function abgabefrist(jahr: number, land: Bundesland): Frist {
  // Übergangsfristen nach Art. 97 § 36 Abs. 3 EGAO: VZ 2022 bis 30.09.2023, VZ 2023 bis 31.08.2024
  const roh = jahr === 2022 ? '2023-09-30' : jahr === 2023 ? '2024-08-31' : `${jahr + 1}-07-31`;
  return {
    art: 'abgabe',
    jahr,
    datum: naechsterWerktag(roh, land),
    titel: `Steuererklärung ${jahr} abgeben (ohne Steuerberater)`,
    grundlage: jahr === 2022 || jahr === 2023 ? '§ 149 Abs. 2 AO i. V. m. Art. 97 § 36 Abs. 3 EGAO' : '§ 149 Abs. 2 Satz 1 AO',
  };
}

/** Abgabefrist mit Berater: letzter Februartag des übernächsten Jahres; Übergang VZ 2022 bis 2024. */
export function abgabefristBerater(jahr: number, land: Bundesland): Frist {
  const ende = (j: number) => `${j}-02-${(j % 4 === 0 && j % 100 !== 0) || j % 400 === 0 ? 29 : 28}`;
  const roh = jahr === 2022 ? '2024-07-31' : jahr === 2023 ? '2025-06-02' : jahr === 2024 ? '2026-04-30' : ende(jahr + 2);
  return {
    art: 'abgabeBerater',
    jahr,
    datum: naechsterWerktag(roh, land),
    titel: `Steuererklärung ${jahr} mit Steuerberater`,
    grundlage: jahr <= 2024 ? '§ 149 Abs. 3 AO i. V. m. Art. 97 § 36 Abs. 3 EGAO' : '§ 149 Abs. 3 AO',
  };
}

/** ESt-Vorauszahlungen 10.03., 10.06., 10.09., 10.12. des Jahres. */
export function vorauszahlungstermine(jahr: number, land: Bundesland): Frist[] {
  return [3, 6, 9, 12].map((m, i) => ({
    art: 'vorauszahlung' as const,
    jahr,
    datum: naechsterWerktag(`${jahr}-${String(m).padStart(2, '0')}-10`, land),
    titel: `Vorauszahlung ${i + 1}. Quartal ${jahr}`,
    grundlage: '§ 37 Abs. 1 EStG',
  }));
}

/**
 * Freiwillige Erklärung (Antragsveranlagung): 4 Jahre Festsetzungsfrist, Ende 31.12. des
 * vierten Folgejahres (§ 46 Abs. 2 Nr. 8 EStG, § 169 Abs. 2 Nr. 2, § 170 Abs. 1 AO).
 */
export function freiwilligFrist(jahr: number, land: Bundesland): Frist {
  return {
    art: 'freiwillig',
    jahr,
    datum: naechsterWerktag(`${jahr + 4}-12-31`, land),
    titel: `Freiwillige Erklärung ${jahr} letztmals möglich`,
    grundlage: '§ 169 Abs. 2 Satz 1 Nr. 2, § 170 Abs. 1 AO; § 108 Abs. 3 AO',
  };
}

/**
 * Alle Fristen, die ab `heute` noch kommen, sortiert. `mitBerater` wählt die Abgabefrist.
 * `vorauszahlungen`: nur wenn der Haushalt Vorauszahlungen leistet.
 */
export function kommendeFristen(
  heute: string,
  land: Bundesland,
  optionen: { mitBerater?: boolean; vorauszahlungen?: boolean; jahre: readonly number[] },
): Frist[] {
  const alle: Frist[] = [];
  for (const j of optionen.jahre) {
    alle.push(optionen.mitBerater ? abgabefristBerater(j, land) : abgabefrist(j, land));
    alle.push(freiwilligFrist(j, land));
    if (optionen.vorauszahlungen) alle.push(...vorauszahlungstermine(j, land));
  }
  const heuteJahr = Number(heute.slice(0, 4));
  if (optionen.vorauszahlungen) alle.push(...vorauszahlungstermine(heuteJahr, land), ...vorauszahlungstermine(heuteJahr + 1, land));
  const gesehen = new Set<string>();
  return alle
    .filter((f) => f.datum >= heute)
    .filter((f) => {
      const k = `${f.art}|${f.datum}`;
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    })
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
}

/** Tage bis zur Frist (negativ = vorbei). */
export function tageBis(heute: string, datum: string): number {
  const t = (s: string) => {
    const [j, m, d] = s.split('-').map(Number);
    return Date.UTC(j, m - 1, d);
  };
  return Math.round((t(datum) - t(heute)) / 86_400_000);
}

/** Jahre, deren Fristen noch laufen können: vier Jahre zurück (freiwillige Erklärung) bis Vorjahr bzw. laufendes Jahr. */
export function fristJahre(heute: string): number[] {
  const j = Number(heute.slice(0, 4));
  return [j - 4, j - 3, j - 2, j - 1, j];
}

export function fristText(tage: number): string {
  if (tage === 0) return 'heute';
  if (tage === 1) return 'morgen';
  return `in ${tage} Tagen`;
}

export interface FristenUeberblick {
  /** Ältestes Jahr, für das eine freiwillige Erklärung noch möglich ist */
  freiwillig: Frist | null;
  /** Nächste Abgabefrist für Pflichtveranlagte */
  pflicht: Frist | null;
  /** Nächster Vorauszahlungstermin (nur wenn Vorauszahlungen festgesetzt sind) */
  vorauszahlung: Frist | null;
}

/** Die drei Fristen, die in der Übersicht stehen (Wunsch Oli 23.12.2026). */
export function fristenUeberblick(heute: string, land: Bundesland, optionen: { mitBerater?: boolean; vorauszahlungen?: boolean }): FristenUeberblick {
  const liste = kommendeFristen(heute, land, { ...optionen, jahre: fristJahre(heute) });
  const erste = (art: FristArt | FristArt[]) => liste.find((f) => (Array.isArray(art) ? art.includes(f.art) : f.art === art)) ?? null;
  return {
    freiwillig: erste('freiwillig'),
    pflicht: erste(['abgabe', 'abgabeBerater']),
    vorauszahlung: optionen.vorauszahlungen ? erste('vorauszahlung') : null,
  };
}
