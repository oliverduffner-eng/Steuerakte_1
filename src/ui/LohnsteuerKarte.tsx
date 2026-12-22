/** Liste der Lohnsteuerbescheinigungen eines Jahres mit Knopf zum Erfassen. */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { formatEuro } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { useApp } from './AppZustand';
import type { Jahresdaten } from './daten';
import { Karte, Knopf, T } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

export function LohnsteuerKarte({ daten, akzentFarbe }: { daten: Jahresdaten; akzentFarbe: string }) {
  const f = useFarben();
  const { haushalt, jahr, personFilter } = useApp();
  if (!haushalt) return null;
  const liste = daten.lstb.filter((l) => l.jahr === jahr && (personFilter === 'beide' || l.person === personFilter));
  return (
    <Karte akzentFarbe={akzentFarbe}>
      <T art="ueberschrift" accessibilityRole="header">
        Lohnsteuerbescheinigungen {jahr}
      </T>
      {liste.length === 0 ? (
        <T art="klein">Optional. Nur für eine genauere Steuerschätzung; zum Sammeln der Belege brauchst du sie nicht. Du bekommst sie vom Arbeitgeber (meist im Februar) oder in ELSTER (Belegabruf). Die Felder tragen die Zeilennummern der Bescheinigung.</T>
      ) : (
        liste.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => router.push({ pathname: '/lohnsteuer', params: { id: l.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${l.arbeitgeber}, ${personName(haushalt, l.person)}, Bruttoarbeitslohn ${formatEuro(l.zeilen['3'] ?? 0)}. Bearbeiten`}
            style={{ minHeight: TIPPFLAECHE, flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            <View style={{ flex: 1 }}>
              <T art="textFett">{l.arbeitgeber}</T>
              <T art="klein">
                {haushalt.personen.length > 1 ? `${personName(haushalt, l.person)} · ` : ''}Lohnsteuer {formatEuro(l.zeilen['4'] ?? 0)}
              </T>
            </View>
            <T art="zahl">{formatEuro(l.zeilen['3'] ?? 0)}</T>
            <Feather name="chevron-right" size={18} color={f.inkSoft} />
          </Pressable>
        ))
      )}
      <Knopf titel="Bescheinigung erfassen" art="sekundaer" symbol="file-text" farbe={akzentFarbe} onPress={() => router.push('/lohnsteuer')} />
    </Karte>
  );
}
