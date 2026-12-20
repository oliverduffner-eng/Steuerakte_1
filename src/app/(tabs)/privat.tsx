import React from 'react';
import { View } from 'react-native';
import { Karte, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, useFarben } from '../../ui/theme';

export default function Seite() {
  const f = useFarben();
  const farbe = akzent(f, 'privat');
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="V" titel="Privat" akzentFarbe={farbe.flaeche} />
      <View style={{ padding: 16 }}>
        <Karte akzentFarbe={farbe.flaeche}>
          <T art="ueberschrift">In Vorbereitung</T>
          <T>Sonderausgaben, außergewöhnliche Belastungen, Kinder und Kapitalerträge kommen in Phase 5.</T>
        </Karte>
      </View>
    </View>
  );
}
