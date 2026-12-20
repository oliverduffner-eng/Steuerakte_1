import type { Buchung, Haushalt, Objekt } from '../typen';

/** Erfundene Beispieldaten für Tests. */
export const paar: Haushalt = {
  veranlagung: 'zusammen',
  bundesland: 'BY',
  personen: [
    { id: 'A', name: 'Beispiel A', kirchensteuerpflichtig: false },
    { id: 'B', name: 'Beispiel B', kirchensteuerpflichtig: true },
  ],
};

let n = 0;
export function buchung(x: Partial<Buchung>): Buchung {
  n += 1;
  return {
    id: `b${n}`,
    einkunftsart: 'arbeitnehmer',
    person: 'A',
    typ: 'ausgabe',
    datum: '2026-03-01',
    steuerjahr: 2026,
    kategorie: 'arbeitsmittel',
    betragCent: 10000,
    anteilProzent: 10000,
    steuerfrei: false,
    beschreibung: 'Beispiel',
    belegVerweis: '',
    erstelltAm: '2026-03-01T10:00:00.000Z',
    geaendertAm: '2026-03-01T10:00:00.000Z',
    ...x,
  };
}

export function objekt(x: Partial<Objekt> = {}): Objekt {
  return {
    id: 'o1',
    name: 'Beispielwohnung',
    art: 'wohnung',
    eigentum: [{ person: 'A', anteilProzent: 10000 }],
    vermieteterAnteilProzent: 10000,
    notiz: '',
    archiviert: false,
    ...x,
  };
}
