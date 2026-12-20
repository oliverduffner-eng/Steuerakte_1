/**
 * Arbeitnehmer je Person: Arbeitslohn (Lohnsteuerbescheinigungen), Werbungskosten
 * nach Anrechnung steuerfreier Arbeitgeberleistungen, Vergleich mit dem
 * Arbeitnehmer-Pauschbetrag (§ 9a EStG, gilt je Arbeitnehmer) und Einkünfte.
 */
import React from 'react';
import { View } from 'react-native';
import { einkuenfteArbeitnehmer } from '../domain/berechnung/einkuenfte';
import { formatEuro } from '../domain/geld';
import { statusText } from '../domain/jahreswerte';
import { useApp } from './AppZustand';
import type { Jahresdaten } from './daten';
import { Karte, T, Trennlinie } from './komponenten';
import { useFarben } from './theme';

export function WerbungskostenKarte({ daten, akzentFarbe }: { daten: Jahresdaten; akzentFarbe: string }) {
  const f = useFarben();
  const { haushalt, jahr, personFilter } = useApp();
  if (!haushalt) return null;
  const personen = haushalt.personen.filter((p) => personFilter === 'beide' || p.id === personFilter);

  return (
    <Karte akzentFarbe={akzentFarbe}>
      <T art="ueberschrift" accessibilityRole="header">
        Arbeitnehmer {jahr}
      </T>
      {personen.map((p, i) => {
        const r = einkuenfteArbeitnehmer(daten.buchungen, daten.lstb, jahr, p.id);
        const v = r.vergleich;
        const status = statusText(v.pauschbetragStatus);
        const ohneLohn = r.arbeitslohnCent === 0;
        if (ohneLohn && r.werbungskostenErfasstCent === 0) {
          return (
            <View key={p.id} style={{ gap: 2 }}>
              {i > 0 ? <Trennlinie /> : null}
              {haushalt.personen.length > 1 ? <T art="textFett">{p.name}</T> : null}
              <T art="klein">Noch keine Lohnsteuerbescheinigung und keine Werbungskosten für {jahr}.</T>
            </View>
          );
        }
        return (
          <View key={p.id} style={{ gap: 2 }}>
            {i > 0 ? <Trennlinie /> : null}
            <View
              accessible
              accessibilityLabel={`${haushalt.personen.length > 1 ? p.name + ': ' : ''}Arbeitslohn ${formatEuro(r.arbeitslohnCent)}, Werbungskosten ${formatEuro(
                v.werbungskostenCent,
              )}, Pauschbetrag ${formatEuro(v.pauschbetragCent)}, Einkünfte ${formatEuro(r.einkuenfteCent)}. ${
                v.einzelnachweisLohnt
                  ? `Einzelnachweis lohnt sich, ${formatEuro(v.ueberPauschbetragCent)} über dem Pauschbetrag.`
                  : `Pauschbetrag wird angesetzt, noch ${formatEuro(v.bisPauschbetragCent)} bis zum Pauschbetrag.`
              }${status ? ' ' + status : ''}`}
              style={{ gap: 2 }}
            >
              {haushalt.personen.length > 1 ? <T art="textFett">{p.name}</T> : null}
              <Zeile titel="Arbeitslohn (Zeile 3)" cent={r.arbeitslohnCent} />
              <Zeile titel="Werbungskosten erfasst" cent={r.werbungskostenErfasstCent} />
              {r.anrechnung.summeCent > 0 ? (
                <Zeile titel="− steuerfreie Arbeitgeberleistungen" cent={-r.anrechnung.summeCent} klein />
              ) : null}
              <Zeile titel={`Pauschbetrag${status ? ' *' : ''}`} cent={v.pauschbetragCent} />
              <Zeile titel="Abgezogen wird" cent={v.abzugCent} fett />
              <Zeile titel="Einkünfte" cent={r.einkuenfteCent} fett />
              <T art="klein" farbe={v.einzelnachweisLohnt ? f.forest : undefined}>
                {v.einzelnachweisLohnt
                  ? `Einzelnachweis lohnt sich: ${formatEuro(v.ueberPauschbetragCent)} über dem Pauschbetrag.`
                  : `Der Pauschbetrag wird angesetzt. Noch ${formatEuro(v.bisPauschbetragCent)}, bis sich der Einzelnachweis lohnt.`}
              </T>
              {r.anrechnung.summeCent > 0 ? (
                <T art="klein">
                  Fahrtkostenzuschüsse, Jobticket, Verpflegungs- und Haushaltszuschüsse laut Bescheinigung (Zeilen 17, 18, 20,
                  21) mindern die passenden Werbungskosten.
                </T>
              ) : null}
              {r.anrechnung.fahrtCent > 0 &&
              daten.buchungen.some((b) => !b.geloeschtAm && b.steuerjahr === jahr && b.person === p.id && b.kategorie === 'arbeitgeber_erstattung') ? (
                <T art="klein" farbe={f.seal}>
                  Achtung: Es gibt Einträge „Steuerfreie Erstattung durch Arbeitgeber“. Fahrtkostenzuschüsse aus Zeile 17/18
                  werden schon automatisch abgezogen; bitte nicht doppelt erfassen.
                </T>
              ) : null}
              {daten.lstb.some((l) => l.person === p.id && l.jahr === jahr && (l.zeilen['8'] ?? 0) > 0) ? (
                <T art="klein">
                  In Zeile 3 sind Versorgungsbezüge (Zeile 8) enthalten. Für sie gelten ein eigener Pauschbetrag und der
                  Versorgungsfreibetrag; das berücksichtigt die App erst mit der Steuerberechnung (Phase 5). Bis dahin zählen sie
                  hier wie Arbeitslohn.
                </T>
              ) : null}
              {ohneLohn ? <T art="klein">Noch keine Lohnsteuerbescheinigung erfasst. Der Pauschbetrag gilt höchstens bis zur Höhe des Arbeitslohns.</T> : null}
              {status ? <T art="klein">* {status}</T> : null}
            </View>
          </View>
        );
      })}
    </Karte>
  );
}

function Zeile({ titel, cent, fett, klein }: { titel: string; cent: number; fett?: boolean; klein?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <T art={klein ? 'klein' : fett ? 'textFett' : 'text'} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl">{formatEuro(cent)}</T>
    </View>
  );
}
