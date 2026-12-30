/**
 * Jahresbericht als HTML für den PDF-Druck mit expo-print (SPEC 9.1).
 * Reine Funktion: aus dem Datenbestand wird ein vollständiges HTML-Dokument.
 */
import { einkuenfteHaushalt, type Datenbestand } from '../domain/berechnung/einkuenfte';
import { beschreibungMitBewirtung } from '../domain/bewirtung';
import { hatBeleg, sortiereBuchungen, wirksamerBetragCent } from '../domain/buchungen';
import { formatEuro, formatProzent, VOLLER_ANTEIL } from '../domain/geld';
import { elsterText } from '../domain/elster';
import { personName } from '../domain/haushalt';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Einkunftsart, Haushalt } from '../domain/typen';
import { BLATT_NAME, summen } from './tabelle';

export const HINWEIS =
  'Organisationshilfe, keine Steuerberatung und keine amtliche Berechnung. Maßgeblich sind Steuererklärung und Steuerbescheid.';

/** Text für HTML sicher machen. */
export function html(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function datum(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

export function erstelleBericht(d: Datenbestand, h: Haushalt, jahr: number, module: readonly Einkunftsart[], erstelltAm: string): string {
  const e = einkuenfteHaushalt(d, h, jahr);
  const name = (id: string) => html(h.personen.find((p) => p.id === id)?.name ?? id);
  const teile: string[] = [];

  teile.push(`<h1>Steuerakte ${jahr}</h1><p class="klein">Erstellt am ${datum(erstelltAm)}</p><p class="hinweis">${html(HINWEIS)}</p>`);

  // Übersicht der Einkünfte
  const zeilen: string[] = [];
  for (const p of e.jePerson) {
    zeilen.push(`<tr><th colspan="2">${name(p.person)}</th></tr>`);
    if (p.hatArbeitnehmer) zeilen.push(`<tr><td>Arbeitnehmer (Einkünfte)</td><td class="b">${formatEuro(p.arbeitnehmer.einkuenfteCent)}</td></tr>`);
    if (p.vuvCent !== 0) zeilen.push(`<tr><td>Vermietung (Einkünfte)</td><td class="b">${formatEuro(p.vuvCent)}</td></tr>`);
    if (p.par18.gewinnCent !== 0) zeilen.push(`<tr><td>§ 18 (Gewinn)</td><td class="b">${formatEuro(p.par18.gewinnCent)}</td></tr>`);
    zeilen.push(`<tr class="summe"><td>Summe der Einkünfte</td><td class="b">${formatEuro(p.summeCent)}</td></tr>`);
  }
  if (h.personen.length > 1) zeilen.push(`<tr class="summe"><td>Beide zusammen</td><td class="b">${formatEuro(e.summeCent)}</td></tr>`);
  teile.push(`<h2>Übersicht</h2><table>${zeilen.join('')}</table>`);

  // Einzelaufstellung je Einkunftsart
  const arten = (['arbeitnehmer', 'vuv', 'par18'] as const).filter(
    (m) => module.includes(m) || d.buchungen.some((b) => !b.geloeschtAm && b.einkunftsart === m && b.steuerjahr === jahr),
  );
  for (const m of arten) {
    const liste = sortiereBuchungen(d.buchungen.filter((b) => !b.geloeschtAm && b.einkunftsart === m && b.steuerjahr === jahr)).reverse();
    const s = summen(d.buchungen, m, jahr);
    const z = liste.map((b) => {
      const anteil = b.anteilProzent !== VOLLER_ANTEIL ? ` (${formatProzent(b.anteilProzent)})` : '';
      const objekt = b.objektId ? d.objekte.find((o) => o.id === b.objektId)?.name : undefined;
      const text = [beschreibungMitBewirtung(b), objekt, elsterText(b.einkunftsart, b.kategorie, b.steuerjahr, b.bewirtung?.kreis)].filter(Boolean).join(' · ');
      return `<tr><td>${datum(b.datum)}</td><td>${html(personName(h, b.person))}</td><td>${html(kategorieAnzeige(b.einkunftsart, b.kategorie))}${text ? `<br><span class="klein">${html(text)}</span>` : ''}</td><td class="b">${b.typ === 'ausgabe' ? '−' : ''}${formatEuro(wirksamerBetragCent(b))}${anteil}</td><td>${hatBeleg(b) ? 'ja' : '<b>fehlt</b>'}</td></tr>`;
    });
    teile.push(
      `<h2>${html(BLATT_NAME[m])}</h2>` +
        (liste.length === 0
          ? '<p>Keine Einträge.</p>'
          : `<table><tr><th>Datum</th><th>Person</th><th>Kategorie</th><th class="b">Angesetzt</th><th>Beleg</th></tr>${z.join('')}` +
            `<tr class="summe"><td colspan="3">Einnahmen</td><td class="b">${formatEuro(s.einnahmenCent)}</td><td></td></tr>` +
            `<tr class="summe"><td colspan="3">Ausgaben</td><td class="b">${formatEuro(s.ausgabenCent)}</td><td></td></tr></table>`),
    );
  }

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Steuerakte ${jahr}</title><style>
body{font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:11pt;color:#222;margin:24px}
h1{font-family:Georgia,serif;margin:0 0 4px}h2{font-family:Georgia,serif;border-bottom:1px solid #999;margin-top:24px}
table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:4px 6px;border-bottom:1px solid #ddd;vertical-align:top}
.b{text-align:right;white-space:nowrap}.summe td{font-weight:bold;border-top:2px solid #999}
.klein{color:#666;font-size:9pt}.hinweis{background:#f4efe2;padding:8px;border-left:4px solid #b08d57}
</style></head><body>${teile.join('\n')}<p class="hinweis">${html(HINWEIS)}</p></body></html>`;
}
