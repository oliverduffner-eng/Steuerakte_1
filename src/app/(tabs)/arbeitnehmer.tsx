import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { useJahresdaten } from '../../ui/daten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { LohnsteuerKarte } from '../../ui/LohnsteuerKarte';
import { Knopf, Meldung } from '../../ui/komponenten';
import { WerbungskostenKarte } from '../../ui/WerbungskostenKarte';
import { akzent, useFarben } from '../../ui/theme';
import { useVollansicht } from '../../ui/variante';

export default function ArbeitnehmerSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer');
  const { daten, fehler } = useJahresdaten();
  const { jahr } = useApp();
  const voll = useVollansicht();
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="II" titel="Arbeitnehmer" akzentFarbe={farbe.flaeche} />
      <BuchungsListe
        einkunftsart="arbeitnehmer"
        akzentFarbe={farbe.flaeche}
        kopf={
          <View style={{ gap: 12 }}>
            {fehler ? <Meldung text={fehler} /> : null}
            {voll ? (
              <>
                <LohnsteuerKarte daten={daten} akzentFarbe={farbe.flaeche} />
                <WerbungskostenKarte daten={daten} akzentFarbe={farbe.flaeche} />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Knopf titel="Pendler/Homeoffice" art="sekundaer" symbol="calendar" farbe={farbe.flaeche} onPress={() => router.push('/wochenmuster')} style={{ flex: 1 }} />
                  <Knopf titel="Rechner" art="sekundaer" symbol="percent" farbe={farbe.flaeche} onPress={() => router.push('/rechner')} style={{ flex: 1 }} />
                </View>
                <Knopf titel="Homeoffice oder Arbeitszimmer?" art="leise" symbol="home" farbe={farbe.flaeche} onPress={() => router.push('/arbeitszimmer')} />
                <Knopf titel="Besondere Lohnfälle (Abfindung, Elterngeld …)" art="leise" symbol="briefcase" farbe={farbe.flaeche} onPress={() => router.push('/lohnfaelle')} />
              </>
            ) : null}
          </View>
        }
        leerText={`Noch keine Werbungskosten für ${jahr}. Tippe auf Plus, um den ersten Eintrag anzulegen.`}
      />
    </View>
  );
}
