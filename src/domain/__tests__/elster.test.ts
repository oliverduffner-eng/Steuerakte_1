import { ARBEITNEHMER_WERBUNGSKOSTEN, PAR18_KATEGORIEN, VUV_KATEGORIEN } from '../kategorien';
import { elsterText, elsterZiel } from '../elster';

describe('ELSTER-Zuordnung', () => {
  it('jede Kategorie hat eine Anlage', () => {
    for (const k of ARBEITNEHMER_WERBUNGSKOSTEN) expect(elsterZiel('arbeitnehmer', k.id)?.anlage).toBe('Anlage N');
    for (const k of VUV_KATEGORIEN) expect(elsterZiel('vuv', k.id)?.anlage).toBe('Anlage V');
    for (const k of PAR18_KATEGORIEN) expect(elsterZiel('par18', k.id)?.anlage).toMatch(/Anlage (EÜR|S)/);
  });
  it('Text ohne Zeilennummer', () => {
    expect(elsterText('arbeitnehmer', 'fahrt', 2026)).toBe('Anlage N · Wege zur ersten Tätigkeitsstätte (Entfernungspauschale)');
    expect(elsterText('privat', 'x', 2026)).toBe('');
  });
});
