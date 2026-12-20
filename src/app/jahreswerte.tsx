/** Jahreswerte mit Status (SPEC 8): Oli prüft hier alle Werte. */
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { jahreswerteAnzeige, statusText, UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import { useApp } from '../ui/AppZustand';
import { Karte, KeineBeratung, Segment, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function JahreswerteSeite() {
  const f = useFarben();
  const { jahr: aktuell } = useApp();
  const [jahr, setJahr] = useState(String(aktuell));
  const zeilen = jahreswerteAnzeige(Number(jahr));
  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      <Segment optionen={UNTERSTUETZTE_JAHRE.map((j) => ({ wert: String(j), titel: String(j) }))} wert={jahr} onChange={setJahr} />
      <T art="klein">Diese Werte rechnet die App. Werte aus Gesetzentwürfen sind gekennzeichnet und werden aktualisiert, sobald das Gesetz verkündet ist.</T>
      {zeilen.map((z) => {
        const s = statusText(z.status);
        return (
          <Karte key={z.titel} akzentFarbe={z.status === 'geprueft' ? undefined : f.seal}>
            <T art="textFett">{z.titel}</T>
            <T>{z.text}</T>
            <View style={{ gap: 2 }}>
              {s ? (
                <T art="klein" farbe={f.seal}>
                  {s}
                </T>
              ) : null}
              <T art="klein">{z.quelle}</T>
            </View>
          </Karte>
        );
      })}
      <KeineBeratung />
    </ScrollView>
  );
}
