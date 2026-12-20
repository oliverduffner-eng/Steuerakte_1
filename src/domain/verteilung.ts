/**
 * Verteilt einen Cent-Betrag nach Anteilen (Hundertstel-Prozent, Summe 10000),
 * so dass die Summe der Teile exakt den Gesamtbetrag ergibt
 * (Verfahren der größten Reste; Gleichstand: Reihenfolge der Liste).
 */
export function verteileCent<K>(betragCent: number, anteile: readonly { schluessel: K; anteil: number }[]): Map<K, number> {
  if (!Number.isSafeInteger(betragCent)) throw new Error('Ungültiger Betrag');
  const summe = anteile.reduce((s, a) => s + a.anteil, 0);
  if (summe !== 10000) throw new Error('Anteile müssen zusammen 100 % ergeben');
  const vorzeichen = betragCent < 0 ? -1 : 1;
  const abs = Math.abs(betragCent);
  if (!Number.isSafeInteger(abs * 10000)) throw new Error('Betrag zu groß für die Verteilung');
  const teile = anteile.map((a, i) => {
    const exakt = abs * a.anteil;
    return { a, i, ganz: Math.floor(exakt / 10000), rest: exakt % 10000 };
  });
  let fehlend = abs - teile.reduce((s, t) => s + t.ganz, 0);
  [...teile].sort((x, y) => y.rest - x.rest || x.i - y.i).forEach((t) => {
    if (fehlend > 0) {
      t.ganz += 1;
      fehlend -= 1;
    }
  });
  const m = new Map<K, number>();
  for (const t of teile) m.set(t.a.schluessel, (m.get(t.a.schluessel) ?? 0) + vorzeichen * t.ganz);
  return m;
}
