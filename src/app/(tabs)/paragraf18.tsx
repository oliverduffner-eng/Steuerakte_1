import React from 'react';
import { View } from 'react-native';
import { Karte, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, useFarben } from '../../ui/theme';

export default function Seite() {
  const f = useFarben();
  const farbe = akzent(f, 'par18');
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="IV" titel="§18 EStG" akzentFarbe={farbe.flaeche} />
      <View style={{ padding: 16 }}>
        <Karte akzentFarbe={farbe.flaeche}>
          <T art="ueberschrift">In Vorbereitung</T>
          <T>Einnahmen und Betriebsausgaben der selbständigen Nebentätigkeit kommen in Phase 2.</T>
        </Karte>
      </View>
    </View>
  );
}
