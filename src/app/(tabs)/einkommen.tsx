/**
 * Reiter Σ Einkünfte (Oli 23.12.2026: Belege und Einkünfte klar trennen; SPEC 6.1–6.3):
 * Einkünfte je Einkunftsart mit Drill-down, Gesamtsumme, Steuerschätzung mit Sätzen,
 * „Was fehlt noch?“, Homeoffice oder Arbeitszimmer, Fristen und Leitfaden.
 */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { einkuenfteHaushalt } from '../../domain/berechnung/einkuenfte';
import { einkunftsartenUebersicht } from '../../domain/berechnung/einkunftsarten';
import { formatEuro } from '../../domain/geld';
import type { Einkunftsart } from '../../domain/typen';
import { useApp } from '../../ui/AppZustand';
import { useJahresdaten, useSteuerdaten } from '../../ui/daten';
import { SteuerKarte, WasFehltKnopf } from '../../ui/SteuerKarte';
import { FristenKarte } from '../../ui/FristenKarte';
import { BetonteUeberschrift, KeineBeratung, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, SCHRIFT, useFarben } from '../../ui/theme';
import { useVollansicht } from '../../ui/variante';

export default function EinkuenfteReiter() {
  const f = useFarben();
  const voll = useVollansicht();
  const { einstellungen, personFilter, haushalt, jahr } = useApp();
  const { daten, fehler } = useJahresdaten();
  const steuer = useSteuerdaten();
  if (!haushalt) return null;
  const aktiv = (m: Einkunftsart) => einstellungen.aktiveModule.includes(m);
  const e = einkuenfteHaushalt(daten, haushalt, jahr);
  const personen = e.jePerson.filter((p) => personFilter === 'beide' || p.person === personFilter);
  const arten = einkunftsartenUebersicht(daten, haushalt, jahr, personFilter, (['arbeitnehmer', 'vuv', 'par18'] as const).filter((m) => aktiv(m)));

  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="Σ" titel="Einkünfte" akzentFarbe={f.ink} mitEinstellungen />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        {fehler ? <Meldung text={fehler} /> : null}

        {arten.length ? (
          <View style={{ gap: 8 }}>
            <BetonteUeberschrift vor="Deine" betont="Einkünfte" nach={String(jahr)} art="ueberschrift" />
            {arten.map((z) => (
              <EinkunftsartKnopf
                key={z.art}
                roemisch={z.roemisch}
                titel={z.titel}
                unter={voll ? `${z.paragraf} · Einkünfte` : `${z.paragraf} · nach Kategorie`}
                betragCent={voll ? z.einkuenfteCent : null}
                farbe={akzent(f, z.art).flaeche}
                onPress={() => router.push({ pathname: '/einkuenfte', params: { art: z.art } })}
              />
            ))}
            {voll ? (
              <EinkunftsartKnopf
                roemisch="Σ"
                titel="Gesamt"
                unter="Summe der Einkünfte"
                betragCent={personen.reduce((s, p) => s + p.summeCent, 0)}
                farbe={f.ink}
                onPress={() => router.push('/einkuenfte')}
              />
            ) : null}
          </View>
        ) : (
          <T art="klein">Keine Einkunftsart eingeschaltet. Das geht unter Einstellungen.</T>
        )}

        {voll ? (
          <>
            <WasFehltKnopf daten={steuer.daten} haushalt={haushalt} jahr={jahr} aktiveModule={einstellungen.aktiveModule} />
            {steuer.fehler ? <Meldung text={steuer.fehler} /> : null}
            <SteuerKarte daten={steuer.daten} haushalt={haushalt} jahr={jahr} personFilter={personFilter} />
            {aktiv('arbeitnehmer') ? (
              <Knopf titel="Homeoffice oder Arbeitszimmer?" art="sekundaer" symbol="home" onPress={() => router.push('/arbeitszimmer')} />
            ) : null}
            <FristenKarte />
            <Knopf titel="Leitfaden: Was kann ich absetzen?" art="sekundaer" symbol="book-open" onPress={() => router.push('/leitfaden')} />
          </>
        ) : (
          <KeineBeratung />
        )}
      </ScrollView>
    </View>
  );
}

function EinkunftsartKnopf({
  roemisch,
  titel,
  unter,
  betragCent,
  farbe,
  onPress,
}: {
  roemisch: string;
  titel: string;
  unter: string;
  betragCent: number | null;
  farbe: string;
  onPress: () => void;
}) {
  const f = useFarben();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titel}, ${unter}${betragCent !== null ? `: ${formatEuro(betragCent)}` : ''}`}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 18,
        backgroundColor: f.paperRaised,
        borderLeftWidth: 6,
        borderLeftColor: farbe,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <T art="ueberschrift" farbe={farbe} style={{ minWidth: 36 }}>
        {roemisch}
      </T>
      <View style={{ flex: 1 }}>
        <T art="textFett">{titel}</T>
        <T art="klein">{unter}</T>
      </View>
      {betragCent !== null ? (
        <T art="zahl" farbe={betragCent < 0 ? f.seal : undefined} style={{ fontFamily: SCHRIFT.titel }}>
          {formatEuro(betragCent)}
        </T>
      ) : null}
      <Feather name="chevron-right" size={20} color={f.inkSoft} />
    </Pressable>
  );
}
