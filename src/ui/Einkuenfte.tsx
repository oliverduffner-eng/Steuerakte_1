/** Einkünfte und Kategorien je Einkunftsart (aus der Übersicht ausgelagert, Wunsch Oli 23.12.2026). */
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { hatBeleg, summenJeKategorie } from '../domain/buchungen';
import { formatEuro } from '../domain/geld';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Buchung, Einkunftsart, PersonenFilter } from '../domain/typen';
import { Karte, Knopf, T } from './komponenten';
import { akzent, useFarben } from './theme';

export function ModulKarte({
  modul,
  titel,
  buchungen,
  personFilter,
  pfad,
}: {
  modul: Einkunftsart;
  titel: string;
  buchungen: Buchung[];
  personFilter: PersonenFilter;
  pfad: '/arbeitnehmer' | '/vermietung' | '/paragraf18';
}) {
  const f = useFarben();
  const farbe = akzent(f, modul).flaeche;
  const eigene = buchungen.filter(
    (b) => b.einkunftsart === modul && (personFilter === 'beide' || b.person === personFilter || b.person === 'gemeinsam'),
  );
  const ohneBeleg = eigene.filter((b) => !hatBeleg(b)).length;
  const einnahmen = summenJeKategorie(eigene.filter((b) => b.typ === 'einnahme'));
  const ausgaben = summenJeKategorie(eigene.filter((b) => b.typ === 'ausgabe'));
  const max = Math.max(1, ...[...einnahmen, ...ausgaben].map((k) => Math.abs(k.summeCent)));
  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift" accessibilityRole="header">
        {titel}
      </T>
      {eigene.length === 0 ? <T art="klein">Noch keine Einträge in diesem Jahr.</T> : null}
      {einnahmen.length > 0 ? <T art="textFett">Einnahmen</T> : null}
      {einnahmen.map((k) => (
        <Balken key={`e${k.kategorie}`} titel={kategorieAnzeige(modul, k.kategorie)} cent={k.summeCent} max={max} farbe={f.forest} />
      ))}
      {einnahmen.length > 0 && ausgaben.length > 0 ? <T art="textFett">Ausgaben</T> : null}
      {ausgaben.map((k) => (
        <Balken key={`a${k.kategorie}`} titel={kategorieAnzeige(modul, k.kategorie)} cent={k.summeCent} max={max} farbe={k.summeCent < 0 ? f.forest : farbe} />
      ))}
      {modul === 'vuv' && personFilter !== 'beide' && eigene.some((b) => b.person === 'gemeinsam') ? (
        <T art="klein">Bei Miteigentum zeigen die Balken die Beträge des ganzen Objekts.</T>
      ) : null}
      {ohneBeleg > 0 ? (
        <Knopf
          titel={`${ohneBeleg} ${ohneBeleg === 1 ? 'Eintrag' : 'Einträge'} ohne Beleg zeigen`}
          art="leise"
          symbol="alert-circle"
          onPress={() => router.push({ pathname: pfad, params: { filter: 'ohneBeleg', t: String(Date.now()) } })}
        />
      ) : null}
      <Knopf titel="Zu den Einträgen" art="leise" symbol="arrow-right" onPress={() => router.push(pfad)} />
    </Karte>
  );
}

export function Balken({ titel, cent, max, farbe }: { titel: string; cent: number; max: number; farbe: string }) {
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <T style={{ flexShrink: 1 }}>{titel}</T>
        <T art="zahl" style={{ flexShrink: 0 }}>
          {formatEuro(cent)}
        </T>
      </View>
      <View style={{ height: 8, borderRadius: 2, width: `${Math.max(2, (Math.abs(cent) / max) * 100)}%`, backgroundColor: farbe }} />
    </View>
  );
}

export function Zeile({ titel, cent, fett, farbe }: { titel: string; cent: number; fett?: boolean; farbe?: string }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <T art={fett ? 'textFett' : 'text'} farbe={farbe} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" farbe={cent < 0 ? f.seal : undefined} style={{ flexShrink: 0 }}>
        {formatEuro(cent)}
      </T>
    </View>
  );
}
