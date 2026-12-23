import { FARBEN } from '../theme';

/** Kontrast nach WCAG 2.1 */
function kontrast(a: string, b: string): number {
  const l = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe.each([
  ['hell', FARBEN.HELL],
  ['dunkel', FARBEN.DUNKEL],
])('Kontraste %s (mindestens 4,5:1 für Text)', (_n, f) => {
  const texte = [f.ink, f.inkSoft, f.goldText, f.forest, f.slate, f.plum, f.seal, f.betont];
  it.each([f.paper, f.paperRaised])('alle Textfarben auf %s', (grund) => {
    for (const t of texte) expect(kontrast(t, grund)).toBeGreaterThanOrEqual(4.5);
  });
  it('Text auf Champagner, Nachtblau und Akzentflächen', () => {
    expect(kontrast(f.aufChampagner, f.champagner)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(f.aufNachtblau, f.nachtblau)).toBeGreaterThanOrEqual(4.5);
    expect(kontrast(f.champagnerText, f.nachtblau)).toBeGreaterThanOrEqual(4.5);
    // Aktive Auswahl (Pillen, Schalter) als Bedienelement-Zustand ≥ 3:1 zum Grund (WCAG 1.4.11), Schrift darauf ≥ 4,5:1
    expect(kontrast(f.auswahl, f.paper)).toBeGreaterThanOrEqual(3);
    expect(kontrast(f.auswahl, f.paperRaised)).toBeGreaterThanOrEqual(3);
    expect(kontrast(f.aufAuswahl, f.auswahl)).toBeGreaterThanOrEqual(4.5);
    // Kopfkarte hebt sich von Hintergrund und normalen Karten ab (auch im Dunkelmodus)
    expect(kontrast(f.nachtblau, f.paperRaised)).toBeGreaterThanOrEqual(1.3);
    expect(kontrast(f.nachtblau, f.paper)).toBeGreaterThanOrEqual(1.3);
    for (const a of [f.gold, f.forest, f.slate, f.plum, f.seal]) expect(kontrast(f.aufAkzent, a)).toBeGreaterThanOrEqual(4.5);
  });
});
