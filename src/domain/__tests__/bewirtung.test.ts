import { wasFehltNoch } from '../berechnung/wasFehlt';
import { belegPasst, eintragSuchtexte } from '../belege';
import { elsterText } from '../elster';
import { beschreibungMitBewirtung, bewirtungAnteil, bewirtungFuerKopie, bewirtungPruefliste, fehlendeBewirtungsangaben } from '../bewirtung';
import { filtereBuchungen, pruefeBuchung, wirksamerBetragCent } from '../buchungen';
import { par18Ergebnis } from '../par18';
import { anteilNeuVorbelegen, schnellEingabe } from '../schnell';
import type { Bewirtung, BuchungEingabe } from '../typen';
import { buchung, paar } from './hilfen';

const w: Bewirtung = { kreis: 'geschaeftlich', anlass: 'Angebot Website', teilnehmer: 'Erika Beispiel, Max Muster' };
const essen = (x: Partial<Parameters<typeof buchung>[0]> = {}) =>
  buchung({ einkunftsart: 'par18', kategorie: 'bewirtung', betragCent: 30000, anteilProzent: 7000, beschreibung: '', bewirtung: w, belegAnzahl: 1, ...x });
const pruefe = (x: Partial<BuchungEingabe>) => pruefeBuchung(essen(x), paar);

describe('Bewirtung (E-82)', () => {
  it('300,00 € geschäftlich → 210,00 € angesetzt; nur Kollegen → 300,00 €', () => {
    expect(bewirtungAnteil('geschaeftlich', 2026)).toBe(7000);
    expect(bewirtungAnteil('kollegen', 2026)).toBe(10000);
    expect(wirksamerBetragCent(essen())).toBe(21000);
    expect(par18Ergebnis([essen()], 2026, 'A').gewinnCent).toBe(-21000);
  });
  it('Prüfung: 70 % bzw. 100 % je nach Kreis, sonst Fehler', () => {
    expect(pruefe({})).toEqual({});
    expect(pruefe({ anteilProzent: 10000 }).anteilProzent).toBeTruthy();
    expect(pruefe({ bewirtung: { ...w, kreis: 'kollegen' }, anteilProzent: 10000 })).toEqual({});
    expect(pruefe({ bewirtung: { ...w, kreis: 'kollegen' } }).anteilProzent).toBeTruthy();
    expect(pruefe({ bewirtung: undefined }).bewirtung).toBeTruthy();
    expect(pruefe({ bewirtung: { ...w, anlass: 'x'.repeat(501) } }).bewirtung).toBeTruthy();
    expect(pruefe({ kategorie: 'software' }).bewirtung).toBeTruthy();
  });
  it('unvollständige Angaben dürfen gespeichert werden, damit der Beleg nicht verloren geht', () => {
    expect(pruefe({ bewirtung: { ...w, anlass: '', teilnehmer: '' } })).toEqual({});
    expect(fehlendeBewirtungsangaben({ anlass: ' ', teilnehmer: '' })).toEqual(['Anlass', 'Teilnehmer']);
    expect(fehlendeBewirtungsangaben(w)).toEqual([]);
  });
  it('Schnellerfassung: 70 % auch bei gemerktem Anteil, Angaben ohne Leerzeichen', () => {
    const basis = { einkunftsart: 'par18' as const, typ: 'ausgabe' as const, kategorie: 'bewirtung', betragCent: 30000, datum: '2026-05-12', person: 'A' as const, beschreibung: '' };
    const r = schnellEingabe({ ...basis, bewirtung: { ...w, anlass: ' Angebot ' } }, paar, [], { 'par18:bewirtung': 10000 });
    expect(r.ok && [r.eingabe.anteilProzent, r.eingabe.bewirtung?.anlass]).toEqual([7000, 'Angebot']);
    const ohne = schnellEingabe({ ...basis, kategorie: 'software', bewirtung: w }, paar, [], {});
    expect(ohne.ok && 'bewirtung' in ohne.eingabe).toBe(false);
  });
  it('Pflichtangaben: Grenze 250 €, über der Grenze Name und Anschrift des Gastgebers', () => {
    const l = bewirtungPruefliste(2026);
    expect([l.grenzeText, l.abzugText]).toEqual(['250 €', '70 %']);
    expect(l.ueberGrenze[0].titel).toBe('Dein Name und deine Anschrift');
    // Die Nummern 1–13 im Muster (src/app/bewirtung.tsx) setzen diese Reihenfolge voraus
    expect([...l.rechnung, ...l.eigene, ...l.ueberGrenze].map((p) => p.titel)).toEqual([
      'Name und Anschrift des Restaurants', 'Datum', 'Speisen und Getränke einzeln', 'Rechnungsbetrag und Steuersatz', 'Gedruckter Kassenbon mit TSE-Angaben',
      'Anlass, konkret', 'Alle Teilnehmer mit Namen', 'Trinkgeld', 'Datum und deine Unterschrift',
      'Dein Name und deine Anschrift', 'Steuernummer oder USt-IdNr. des Restaurants', 'Rechnungsnummer', 'Nettobetrag und Umsatzsteuer',
    ]);
  });
  it('Kopie: Kreis bleibt, Anlass, Teilnehmer und Belegverweis sind leer; andere Kategorien unverändert', () => {
    expect(bewirtungFuerKopie({ bewirtung: w, belegVerweis: 'Ordner 3' })).toEqual({ bewirtung: { kreis: 'geschaeftlich', anlass: '', teilnehmer: '' }, belegVerweis: '' });
    expect(bewirtungFuerKopie({ belegVerweis: 'Ordner 3' })).toEqual({ belegVerweis: 'Ordner 3' });
  });
  it('Kategoriewechsel: 20 % Telefon überstehen einen Umweg über Bewirtung, der gesetzliche Satz bleibt nicht hängen', () => {
    expect(anteilNeuVorbelegen({ neu: false, vonBewirtung: true, geladenBewirtung: false })).toBe(false);
    expect(anteilNeuVorbelegen({ neu: false, vonBewirtung: true, geladenBewirtung: true })).toBe(true);
    expect(anteilNeuVorbelegen({ neu: false, vonBewirtung: false, geladenBewirtung: true })).toBe(false);
    expect(anteilNeuVorbelegen({ neu: true, vonBewirtung: false, geladenBewirtung: false })).toBe(true);
  });
  it('ELSTER: geschäftlich beschränkt abziehbar, nur Mitarbeiter unbeschränkt', () => {
    expect(elsterText('par18', 'bewirtung', 2026, 'geschaeftlich')).toContain('Beschränkt abziehbare');
    expect(elsterText('par18', 'bewirtung', 2026, 'kollegen')).toContain('unbeschränkt abziehbare');
    expect(elsterText('arbeitnehmer', 'bewirtung', 2026, 'kollegen')).toContain('Anlage N');
  });
  it('Export und Suche enthalten Anlass und Teilnehmer', () => {
    const text = 'Anlass: Angebot Website · Teilnehmer: Erika Beispiel, Max Muster';
    expect(beschreibungMitBewirtung(essen())).toBe(text);
    expect(eintragSuchtexte(essen())[0]).toBe(text);
    expect(filtereBuchungen([essen()], { steuerjahr: 2026, einkunftsart: 'par18', person: 'beide', text: 'muster' })).toHaveLength(1);
    expect(belegPasst({ notiz: '', aufgenommenAm: '2026-05-12T10:00:00.000Z', buchungIds: ['x'] }, 'website', () => eintragSuchtexte(essen()))).toBe(true);
  });
  it('„Was fehlt noch?“ meldet fehlende Angaben als wichtig und öffnet den Eintrag', () => {
    const liste = [
      essen({ id: 'voll' }),
      essen({ id: 'leer', datum: '2026-05-12', bewirtung: { ...w, anlass: '' }, belegAnzahl: 0 }),
      essen({ id: 'team', bewirtung: { kreis: 'kollegen', anlass: '', teilnehmer: '' }, anteilProzent: 10000 }),
    ];
    const h = wasFehltNoch({ buchungen: liste, lstb: [], objekte: [], lohnfaelle: [], kinder: [], kapital: [], angaben: [], vorauszahlungen: [] } as never, paar, 2026, ['par18']).filter((x) => x.id.startsWith('bewirtung'));
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ id: 'bewirtung-leer', art: 'wichtig', ziel: '/buchung?einkunftsart=par18&id=leer' });
    expect(h[0].text).toContain('12.05.2026');
    expect(h[0].text).toContain('Anlass, Beleg');
  });
});
