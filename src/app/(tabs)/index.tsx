import { router } from 'expo-router';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { summenJeKategorie } from '../../domain/buchungen';
import { formatEuro } from '../../domain/geld';
import { kategorieAnzeige } from '../../domain/kategorien';
import { useApp } from '../../ui/AppZustand';
import { useBuchungen } from '../../ui/BuchungsListe';
import { Karte, KeineBeratung, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { WerbungskostenKarte } from '../../ui/WerbungskostenKarte';
import { akzent, useFarben } from '../../ui/theme';

export default function Uebersicht() {
  const f = useFarben();
  const { einstellungen, personFilter } = useApp();
  const an = akzent(f, 'arbeitnehmer');
  const { liste, fehler } = useBuchungen('arbeitnehmer');
  const anAktiv = einstellungen.aktiveModule.includes('arbeitnehmer');
  const gefiltert = liste.filter((b) => personFilter === 'beide' || b.person === personFilter);
  const kategorien = summenJeKategorie(gefiltert);
  const max = Math.max(1, ...kategorien.map((k) => Math.abs(k.summeCent)));

  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="I" titel="Übersicht" akzentFarbe={f.ink} mitEinstellungen />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        <KeineBeratung />
        {fehler ? <Meldung text={fehler} /> : null}

        {anAktiv ? (
          <>
            <WerbungskostenKarte liste={liste} akzentFarbe={an.flaeche} />
            {kategorien.length > 0 ? (
              <Karte akzentFarbe={an.flaeche}>
                <T art="ueberschrift" accessibilityRole="header">
                  Nach Kategorie
                </T>
                {kategorien.map((k) => (
                  <View
                    key={k.kategorie}
                    style={{ gap: 4 }}
                    accessible
                    accessibilityLabel={`${kategorieAnzeige('arbeitnehmer', k.kategorie)}: ${formatEuro(k.summeCent)}`}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <T style={{ flexShrink: 1 }}>{kategorieAnzeige('arbeitnehmer', k.kategorie)}</T>
                      <T art="zahl" style={{ flexShrink: 0 }}>{formatEuro(k.summeCent)}</T>
                    </View>
                    <View
                      style={{
                        height: 8,
                        borderRadius: 2,
                        width: `${Math.max(2, (Math.abs(k.summeCent) / max) * 100)}%`,
                        backgroundColor: k.summeCent < 0 ? f.forest : an.flaeche,
                      }}
                    />
                  </View>
                ))}
              </Karte>
            ) : null}
            <Knopf titel="Werbungskosten erfassen" art="sekundaer" symbol="edit-3" onPress={() => router.push('/arbeitnehmer')} />
          </>
        ) : (
          <Karte>
            <T>Das Modul Arbeitnehmer ist ausgeschaltet. Du kannst es in den Einstellungen einschalten.</T>
          </Karte>
        )}

        <Karte>
          <T art="ueberschrift">Was noch kommt</T>
          <T art="klein">
            Lohnsteuerbescheinigung, Vermietung, §18 und die Jahresaufstellung folgen in Phase 2, Belege und Export in
            Phase 3, die Steuerberechnung in Phase 5.
          </T>
        </Karte>
        <Knopf titel="Papierkorb" art="leise" symbol="trash-2" onPress={() => router.push('/papierkorb')} />
      </ScrollView>
    </View>
  );
}
