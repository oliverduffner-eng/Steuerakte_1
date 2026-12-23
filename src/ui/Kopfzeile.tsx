/**
 * Kopfzeile auf jedem Reiter (SPEC.md, Abschnitt 3): Reiter-Titel mit
 * römischer Ziffer, Jahreswahl, Personenwahl (bei zwei Personen) und auf der
 * Übersicht das Zahnrad für die Einstellungen.
 */
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { personenAuswahl, personName } from '../domain/haushalt';
import { UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import type { PersonenFilter } from '../domain/typen';
import { useApp } from './AppZustand';
import { SymbolKnopf, T } from './komponenten';
import { SCHRIFT, TIPPFLAECHE, useFarben } from './theme';

export function Kopfzeile({
  roemisch,
  titel,
  akzentFarbe,
  mitEinstellungen,
}: {
  roemisch: string;
  titel: string;
  akzentFarbe: string;
  mitEinstellungen?: boolean;
}) {
  const f = useFarben();
  const oben = useSafeAreaInsets().top;
  const { jahr, setJahr, haushalt, personFilter, setPersonFilter } = useApp();
  const idx = UNTERSTUETZTE_JAHRE.indexOf(jahr as (typeof UNTERSTUETZTE_JAHRE)[number]);
  const kannZurueck = idx > 0;
  const kannVor = idx >= 0 && idx < UNTERSTUETZTE_JAHRE.length - 1;
  const auswahl = haushalt ? personenAuswahl(haushalt) : [];

  return (
    <View style={[stile.rahmen, { paddingTop: oben + 8, backgroundColor: f.paper, borderBottomColor: f.hairline }]}>
      <View style={stile.zeile}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexShrink: 1 }}>
          <T art="ueberschrift" farbe={akzentFarbe === f.ink ? f.betont : akzentFarbe} accessibilityElementsHidden importantForAccessibility="no">
            {roemisch}
          </T>
          <T art="titel" accessibilityRole="header" style={{ flexShrink: 1 }}>
            {titel}
          </T>
        </View>
        {mitEinstellungen ? (
          <SymbolKnopf symbol="settings" beschriftung="Einstellungen" onPress={() => router.push('/einstellungen')} />
        ) : null}
      </View>

      <View style={[stile.zeile, { flexWrap: 'wrap', gap: 8 }]}>
        <View style={stile.jahr} accessible accessibilityRole="adjustable" accessibilityLabel={`Steuerjahr ${jahr}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment' && kannVor) setJahr(UNTERSTUETZTE_JAHRE[idx + 1]);
            if (e.nativeEvent.actionName === 'decrement' && kannZurueck) setJahr(UNTERSTUETZTE_JAHRE[idx - 1]);
          }}
        >
          <SymbolKnopf
            symbol="chevron-left"
            beschriftung="Vorheriges Jahr"
            farbe={kannZurueck ? f.ink : f.hairline}
            onPress={() => kannZurueck && setJahr(UNTERSTUETZTE_JAHRE[idx - 1])}
          />
          <T art="zahl" style={{ fontFamily: SCHRIFT.zahl, fontSize: 18 }}>
            {jahr}
          </T>
          <SymbolKnopf
            symbol="chevron-right"
            beschriftung="Nächstes Jahr"
            farbe={kannVor ? f.ink : f.hairline}
            onPress={() => kannVor && setJahr(UNTERSTUETZTE_JAHRE[idx + 1])}
          />
        </View>

        {haushalt && auswahl.length > 1 ? (
          <View style={stile.personen} accessibilityRole="radiogroup" accessibilityLabel="Person">
            {auswahl.map((p: PersonenFilter) => {
              const aktiv = p === personFilter;
              const name = p === 'beide' ? 'Beide' : personName(haushalt, p);
              return (
                <Pressable
                  key={p}
                  onPress={() => setPersonFilter(p)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: aktiv, checked: aktiv }}
                  accessibilityLabel={name}
                  style={[
                    stile.chip,
                    { borderColor: aktiv ? f.nachtblau : f.hairline, backgroundColor: aktiv ? f.nachtblau : 'transparent' },
                  ]}
                >
                  <T art="textFett" farbe={aktiv ? f.aufNachtblau : f.ink} numberOfLines={1}>
                    {name}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const stile = StyleSheet.create({
  rahmen: { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, gap: 6 },
  zeile: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  jahr: { flexDirection: 'row', alignItems: 'center' },
  personen: { flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap' },
  chip: {
    minHeight: TIPPFLAECHE,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderRadius: 22,
    justifyContent: 'center',
    maxWidth: 140,
  },
});
