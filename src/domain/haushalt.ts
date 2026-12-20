/** Prüfung von Haushalt und Personen (erster Start, Einstellungen). */
import { BUNDESLAENDER, type Haushalt, type PersonenFilter, type PersonId } from './typen';

export const MAX_NAME = 40;

export interface HaushaltFehler {
  allgemein?: string;
  bundesland?: string;
  name?: Partial<Record<PersonId, string>>;
  geburtsjahr?: Partial<Record<PersonId, string>>;
}

export function pruefeHaushalt(h: Haushalt, aktuellesJahr: number): HaushaltFehler {
  const f: HaushaltFehler = {};
  const ids = h.personen.map((p) => p.id);

  if (h.personen.length < 1 || h.personen.length > 2) {
    f.allgemein = 'Es gibt eine oder zwei Personen.';
  } else if (ids[0] !== 'A' || (ids.length === 2 && ids[1] !== 'B')) {
    f.allgemein = 'Interner Fehler: Personen müssen A und B heißen.';
  } else if (h.veranlagung === 'zusammen' && h.personen.length !== 2) {
    f.allgemein = 'Für die Zusammenveranlagung braucht es zwei Personen.';
  }

  if (!BUNDESLAENDER.some((b) => b.id === h.bundesland)) {
    f.bundesland = 'Bitte ein Bundesland wählen.';
  }

  for (const p of h.personen) {
    const name = p.name.trim();
    if (!name) (f.name ??= {})[p.id] = 'Bitte einen Namen oder ein Kürzel eingeben.';
    else if (name.length > MAX_NAME) (f.name ??= {})[p.id] = `Höchstens ${MAX_NAME} Zeichen.`;
    if (p.geburtsjahr !== undefined) {
      if (!Number.isInteger(p.geburtsjahr) || p.geburtsjahr < 1900 || p.geburtsjahr > aktuellesJahr) {
        (f.geburtsjahr ??= {})[p.id] = 'Bitte ein gültiges Geburtsjahr eingeben.';
      }
    }
  }
  return f;
}

export function haushaltHatFehler(f: HaushaltFehler): boolean {
  return Boolean(
    f.allgemein || f.bundesland || (f.name && Object.keys(f.name).length) || (f.geburtsjahr && Object.keys(f.geburtsjahr).length),
  );
}

/**
 * Personenwahl in der Kopfzeile: sobald zwei Personen in der Akte sind, auch bei
 * Einzelveranlagung von Ehegatten (§ 26a EStG), siehe ENTSCHEIDUNGEN.md, E-02.
 */
export function personenAuswahl(h: Haushalt): PersonenFilter[] {
  return h.personen.length === 2 ? ['beide', 'A', 'B'] : ['A'];
}

/** Bei einer Person ist der Filter immer A. */
export function gueltigerPersonenFilter(h: Haushalt, wunsch: PersonenFilter): PersonenFilter {
  return personenAuswahl(h).includes(wunsch) ? wunsch : personenAuswahl(h)[0];
}

export function personName(h: Haushalt, id: PersonId | 'gemeinsam'): string {
  if (id === 'gemeinsam') return 'Gemeinsam';
  return h.personen.find((p) => p.id === id)?.name ?? id;
}
