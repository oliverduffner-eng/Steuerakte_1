import React from 'react';
import { View } from 'react-native';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { useJahresdaten } from '../../ui/daten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { LohnsteuerKarte } from '../../ui/LohnsteuerKarte';
import { Meldung } from '../../ui/komponenten';
import { WerbungskostenKarte } from '../../ui/WerbungskostenKarte';
import { akzent, useFarben } from '../../ui/theme';

export default function ArbeitnehmerSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer');
  const { daten, fehler } = useJahresdaten();
  const { jahr } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="II" titel="Arbeitnehmer" akzentFarbe={farbe.flaeche} />
      <BuchungsListe
        einkunftsart="arbeitnehmer"
        akzentFarbe={farbe.flaeche}
        kopf={
          <View style={{ gap: 12 }}>
            {fehler ? <Meldung text={fehler} /> : null}
            <LohnsteuerKarte daten={daten} akzentFarbe={farbe.flaeche} />
            <WerbungskostenKarte daten={daten} akzentFarbe={farbe.flaeche} />
          </View>
        }
        leerText={`Noch keine Werbungskosten für ${jahr}. Tippe auf Plus, um den ersten Eintrag anzulegen.`}
      />
    </View>
  );
}
