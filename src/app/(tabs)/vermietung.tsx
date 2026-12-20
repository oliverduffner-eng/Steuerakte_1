import React from 'react';
import { View } from 'react-native';
import { Karte, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, useFarben } from '../../ui/theme';

export default function Seite() {
  const f = useFarben();
  const farbe = akzent(f, 'vuv');
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="III" titel="Vermietung" akzentFarbe={farbe.flaeche} />
      <View style={{ padding: 16 }}>
        <Karte akzentFarbe={farbe.flaeche}>
          <T art="ueberschrift">In Vorbereitung</T>
          <T>Objekte, Mieteinnahmen und Werbungskosten je Objekt kommen in Phase 2.</T>
        </Karte>
      </View>
    </View>
  );
}
