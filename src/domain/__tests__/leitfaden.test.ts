import { ABSCHNITT_TITEL, SCHNELLCHECK, TIPPS } from '../../content/leitfaden';

describe('Leitfaden-Inhalte', () => {
  it('jeder Abschnitt hat Titel und Tipps, Titel sind eindeutig', () => {
    for (const a of Object.keys(ABSCHNITT_TITEL) as (keyof typeof TIPPS)[]) {
      expect(TIPPS[a].length).toBeGreaterThan(0);
      const titel = TIPPS[a].map((t) => t.titel);
      expect(new Set(titel).size).toBe(titel.length);
      for (const t of TIPPS[a]) expect(t.punkte.length).toBeGreaterThan(0);
    }
    expect(SCHNELLCHECK).toHaveLength(4);
  });
});
