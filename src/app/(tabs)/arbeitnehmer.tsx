import React from 'react';
import { View } from 'react-native';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe, useBuchungen } from '../../ui/BuchungsListe';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { WerbungskostenKarte } from '../../ui/WerbungskostenKarte';
import { akzent, useFarben } from '../../ui/theme';

export default function ArbeitnehmerSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer');
  const { liste } = useBuchungen('arbeitnehmer');
  const { jahr } = useApp();
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="II" titel="Arbeitnehmer" akzentFarbe={farbe.flaeche} />
      <BuchungsListe
        einkunftsart="arbeitnehmer"
        akzentFarbe={farbe.flaeche}
        kopf={<WerbungskostenKarte liste={liste} akzentFarbe={farbe.flaeche} />}
        leerText={`Noch keine Werbungskosten für ${jahr}. Tippe auf Plus, um den ersten Eintrag anzulegen.`}
      />
    </View>
  );
}
