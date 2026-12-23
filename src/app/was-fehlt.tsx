/** „Was fehlt noch?“ als eigene Liste (Wunsch Oli 23.12.2026), geöffnet über den Warn-Knopf der Übersicht. */
import React from 'react';
import { ScrollView } from 'react-native';
import { useApp } from '../ui/AppZustand';
import { useSteuerdaten } from '../ui/daten';
import { KeineBeratung, Meldung } from '../ui/komponenten';
import { WasFehltKarte } from '../ui/SteuerKarte';
import { useFarben } from '../ui/theme';

export default function WasFehltSeite() {
  const f = useFarben();
  const { haushalt, jahr, einstellungen } = useApp();
  const steuer = useSteuerdaten();
  if (!haushalt) return null;
  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      {steuer.fehler ? <Meldung text={steuer.fehler} /> : null}
      <WasFehltKarte daten={steuer.daten} haushalt={haushalt} jahr={jahr} aktiveModule={einstellungen.aktiveModule} />
      <KeineBeratung />
    </ScrollView>
  );
}
