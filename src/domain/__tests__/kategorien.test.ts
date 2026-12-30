import { ARBEITNEHMER_WERBUNGSKOSTEN, kategorieAnzeige, kategorieFinden, waehlbareKategorien } from '../kategorien';

describe('Kategorien Arbeitnehmer (SPEC 5.1)', () => {
  it('enthält alle Werbungskosten-Kategorien aus SPEC 5.1 (mit Bewirtung, E-82) in dieser Reihenfolge', () => {
    expect(ARBEITNEHMER_WERBUNGSKOSTEN.map((k) => k.id)).toEqual([
      'fahrt', 'homeoffice', 'arbeitsmittel', 'afa', 'telefon', 'fortbildung', 'reisekosten', 'bewirtung', 'berufsverband',
      'bewerbung', 'umzug', 'dhh', 'konto', 'arbeitgeber_erstattung', 'arbeitskleidung', 'fachliteratur',
      'arbeitszimmer', 'versicherung', 'steuerberatung', 'unfall', 'uebernachtung_lkw', 'sonstiges',
    ]);
  });
  it('IDs sind eindeutig, jede hat Text und Rechtsgrundlage', () => {
    const ids = new Set(ARBEITNEHMER_WERBUNGSKOSTEN.map((k) => k.id));
    expect(ids.size).toBe(ARBEITNEHMER_WERBUNGSKOSTEN.length);
    for (const k of ARBEITNEHMER_WERBUNGSKOSTEN) {
      expect(k.wasGehoertDazu.length).toBeGreaterThan(20);
      expect(k.rechtsgrundlage).toMatch(/EStG|LStR/);
    }
  });
  it('AfA ist nicht wählbar, Arbeitgeber-Erstattung mindert', () => {
    const w = waehlbareKategorien('arbeitnehmer', 'ausgabe').map((k) => k.id);
    expect(w).not.toContain('afa');
    expect(w).toHaveLength(21);
    expect(kategorieFinden('arbeitnehmer', 'arbeitgeber_erstattung')?.wirkung).toBe('minderung');
    expect(kategorieFinden('arbeitnehmer', 'fahrt')?.wirkung).toBe('aufwand');
  });
  it('keine Einnahme-Kategorien für Arbeitnehmer (Arbeitslohn kommt aus der Lohnsteuerbescheinigung)', () => {
    expect(waehlbareKategorien('arbeitnehmer', 'einnahme')).toEqual([]);
  });
  it('Anzeige, unbekannte ID bleibt sichtbar', () => {
    expect(kategorieAnzeige('arbeitnehmer', 'konto')).toBe('Kontoführungsgebühren');
    expect(kategorieAnzeige('arbeitnehmer', 'alt')).toBe('alt');
  });
});
