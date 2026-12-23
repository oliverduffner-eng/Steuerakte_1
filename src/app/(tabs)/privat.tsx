/**
 * Reiter V Privat (SPEC 5.4, 5.5): Sonderausgaben, außergewöhnliche Belastungen, § 35a als Einträge;
 * dazu Kinder, Kapitalerträge, persönliche Angaben und besondere Lohnfälle als eigene Seiten.
 */
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { formatEuro } from '../../domain/geld';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { useSteuerdaten } from '../../ui/daten';
import { Karte, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { VorsorgeKarte } from '../../ui/VorsorgeKarte';
import { useVollansicht } from '../../ui/variante';
import { akzent, useFarben } from '../../ui/theme';

export default function PrivatSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'privat').flaeche;
  const { jahr, haushalt, personFilter } = useApp();
  const voll = useVollansicht();
  const { daten, fehler } = useSteuerdaten();
  const kinder = daten?.kinder.filter((k) => (k.kindergeldMonate[jahr] ?? 0) > 0).length ?? 0;
  const kapital = daten?.kapital.reduce((s, k) => s + k.ertraegeCent, 0) ?? 0;
  const lohnfaelle = daten?.lohnfaelle.length ?? 0;
  const kopf = (
    <View style={{ gap: 12 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      <Karte akzentFarbe={farbe}>
        <T art="ueberschrift" accessibilityRole="header">
          Angaben für {jahr}
        </T>
        <T art="klein">Vorsorge, Spenden, Krankheitskosten, Handwerker und Co. erfasst du unten als Einträge. Alles andere hier:</T>
        <Knopf titel={`Kinder${kinder ? ` (${kinder} mit Kindergeld)` : ''}`} art="sekundaer" symbol="users" farbe={farbe} onPress={() => router.push('/kinder')} />
        {voll ? (
          <>
        <Knopf titel={`Kapitalerträge${daten?.kapital.length ? ` (${formatEuro(kapital)})` : ''}`} art="sekundaer" symbol="trending-up" farbe={farbe} onPress={() => router.push('/kapital')} />
        <Knopf titel="Behinderung, Pflege, Alleinerziehend" art="sekundaer" symbol="heart" farbe={farbe} onPress={() => router.push('/angaben')} />
        <Knopf titel={`Besondere Lohnfälle${lohnfaelle ? ` (${lohnfaelle})` : ''}`} art="sekundaer" symbol="briefcase" farbe={farbe} onPress={() => router.push('/lohnfaelle')} />
          </>
        ) : null}
      </Karte>
      {haushalt && voll ? <VorsorgeKarte daten={daten} haushalt={haushalt} jahr={jahr} personFilter={personFilter} farbe={farbe} /> : null}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="V" titel="Privat" akzentFarbe={farbe} />
      <BuchungsListe
        einkunftsart="privat"
        akzentFarbe={farbe}
        kopf={kopf}
        leerText={`Noch keine privaten Abzüge für ${jahr}. Tippe auf Plus, z. B. für eine Spende oder Handwerkerrechnung.`}
      />
    </View>
  );
}
