/**
 * Summe der Werbungskosten je Person und Vergleich mit dem
 * Arbeitnehmer-Pauschbetrag (§ 9a EStG, gilt je Arbeitnehmer).
 */
import React from 'react';
import { View } from 'react-native';
import { filtereBuchungen, summeWirksam } from '../domain/buchungen';
import { formatEuro } from '../domain/geld';
import { statusText } from '../domain/jahreswerte';
import type { Buchung, PersonId } from '../domain/typen';
import { werbungskostenVergleich } from '../domain/werbungskosten';
import { useApp } from './AppZustand';
import { Karte, T, Trennlinie } from './komponenten';
import { useFarben } from './theme';

export function WerbungskostenKarte({ liste, akzentFarbe }: { liste: Buchung[]; akzentFarbe: string }) {
  const f = useFarben();
  const { haushalt, jahr, personFilter } = useApp();
  if (!haushalt) return null;
  const personen = haushalt.personen.filter((p) => personFilter === 'beide' || p.id === personFilter);

  return (
    <Karte akzentFarbe={akzentFarbe}>
      <T art="ueberschrift" accessibilityRole="header">
        Werbungskosten {jahr}
      </T>
      {personen.map((p, i) => (
        <View key={p.id} style={{ gap: 4 }}>
          {i > 0 ? <Trennlinie /> : null}
          <PersonZeile
            name={haushalt.personen.length > 1 ? p.name : undefined}
            id={p.id}
            liste={liste}
            jahr={jahr}
            positiv={f.forest}
          />
        </View>
      ))}
    </Karte>
  );
}

function PersonZeile({
  name,
  id,
  liste,
  jahr,
  positiv,
}: {
  name?: string;
  id: PersonId;
  liste: Buchung[];
  jahr: number;
  positiv: string;
}) {
  const summe = summeWirksam(
    filtereBuchungen(liste, { steuerjahr: jahr, einkunftsart: 'arbeitnehmer', person: id }).filter(
      (b) => b.person === id,
    ),
  );
  const v = werbungskostenVergleich(summe, jahr);
  const status = statusText(v.pauschbetragStatus);
  return (
    <View
      accessible
      accessibilityLabel={`${name ? name + ': ' : ''}Werbungskosten ${formatEuro(v.werbungskostenCent)}, Pauschbetrag ${formatEuro(
        v.pauschbetragCent,
      )}. ${
        v.einzelnachweisLohnt
          ? `Einzelnachweis lohnt sich, ${formatEuro(v.ueberPauschbetragCent)} über dem Pauschbetrag.`
          : `Pauschbetrag wird angesetzt, noch ${formatEuro(v.bisPauschbetragCent)} bis zum Pauschbetrag.`
      }${status ? ' ' + status : ''}`}
      style={{ gap: 2 }}
    >
      {name ? <T art="textFett">{name}</T> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T>Erfasst</T>
        <T art="zahl">{formatEuro(v.werbungskostenCent)}</T>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T>Pauschbetrag{status ? ' *' : ''}</T>
        <T art="zahl">{formatEuro(v.pauschbetragCent)}</T>
      </View>
      <T art="klein" farbe={v.einzelnachweisLohnt ? positiv : undefined}>
        {v.einzelnachweisLohnt
          ? `Einzelnachweis lohnt sich: ${formatEuro(v.ueberPauschbetragCent)} über dem Pauschbetrag.`
          : `Der Pauschbetrag wird angesetzt. Noch ${formatEuro(v.bisPauschbetragCent)}, bis sich der Einzelnachweis lohnt.`}
      </T>
      {status ? <T art="klein">* {status}</T> : null}
      <T art="klein">Der Pauschbetrag gilt nur, wenn die Person Arbeitslohn hat, und höchstens in dessen Höhe.</T>
    </View>
  );
}
