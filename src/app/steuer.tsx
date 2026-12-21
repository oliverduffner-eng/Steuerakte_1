/** Rechenweg der Steuerberechnung (SPEC 6.3): Stufen zum Aufklappen, Hinweise, Ergebnis. */
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { Stufe } from '../domain/berechnung/steuer';
import { formatEuro } from '../domain/geld';
import { useApp } from '../ui/AppZustand';
import { useSteuerdaten } from '../ui/daten';
import { Karte, KeineBeratung, Meldung, T, Trennlinie } from '../ui/komponenten';
import { ergebnisTitel, satz, useSteuerErgebnis } from '../ui/SteuerKarte';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

export default function SteuerSeite() {
  const f = useFarben();
  const { haushalt, jahr } = useApp();
  const { daten, fehler: ladeFehler } = useSteuerdaten();
  const { ergebnisse, fehler } = useSteuerErgebnis(daten, haushalt, jahr);
  if (!haushalt) return null;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      <T art="titel">Steuerberechnung {jahr}</T>
      <KeineBeratung />
      {ladeFehler ? <Meldung text={ladeFehler} /> : null}
      {fehler ? <Meldung text={fehler} /> : null}
      {ergebnisse.map((r) => {
        const titel = ergebnisTitel(r, haushalt);
        const g = r.ergebnis;
        return (
          <View key={r.personen.join('')} style={{ gap: 8 }}>
            {titel ? <T art="ueberschrift">{titel}</T> : null}
            <Karte>
              {r.stufen.map((s, i) => (
                <StufeZeile key={s.id} stufe={s} oben={i > 0} />
              ))}
            </Karte>
            <Karte akzentFarbe={g.gesamtCent >= 0 ? f.forest : f.seal}>
              <T art="ueberschrift">{g.gesamtCent >= 0 ? 'Voraussichtliche Erstattung' : 'Voraussichtliche Nachzahlung'}</T>
              <T art="klein">Plus heißt Erstattung, Minus heißt Nachzahlung.</T>
              <Betrag titel="Einkommensteuer" cent={g.estCent} />
              <Betrag titel="Solidaritätszuschlag" cent={g.soliCent} />
              <Betrag titel="Kirchensteuer" cent={g.kistCent} />
              <Trennlinie />
              <Betrag titel={g.gesamtCent >= 0 ? 'Erstattung' : 'Nachzahlung'} cent={g.gesamtCent} fett />
              <T art="klein">
                Grenzsteuersatz {satz(r.grenzsteuersatz)} (nur Einkommensteuer {satz(r.grenzsteuersatzEst)}), Durchschnittssteuersatz {satz(r.durchschnittssteuersatz)}, persönlicher
                Steuersatz {satz(r.persoenlicherSteuersatz)}.
              </T>
            </Karte>
            {r.hinweise.length ? (
              <Karte>
                <T art="textFett">Hinweise zur Berechnung</T>
                {r.hinweise.map((h) => (
                  <T key={h} art="klein">
                    • {h}
                  </T>
                ))}
              </Karte>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

function StufeZeile({ stufe, oben }: { stufe: Stufe; oben: boolean }) {
  const f = useFarben();
  const [offen, setOffen] = useState(false);
  return (
    <View>
      {oben ? <Trennlinie /> : null}
      <Pressable
        onPress={() => setOffen(!offen)}
        accessibilityRole="button"
        accessibilityState={{ expanded: offen }}
        accessibilityLabel={`${stufe.titel}: ${formatEuro(stufe.betragCent)}`}
        accessibilityHint={offen ? 'Erklärung zuklappen' : 'Erklärung aufklappen'}
        style={{ minHeight: TIPPFLAECHE, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Feather name={offen ? 'chevron-down' : 'chevron-right'} size={18} color={f.inkSoft} />
        <T art="textFett" style={{ flex: 1 }}>
          {stufe.titel}
        </T>
        <T art="zahl" farbe={stufe.betragCent < 0 ? f.seal : undefined}>
          {formatEuro(stufe.betragCent)}
        </T>
      </Pressable>
      {offen ? (
        <View style={{ gap: 4, paddingLeft: 26, paddingBottom: 8 }}>
          <T art="klein">{stufe.erklaerung}</T>
          {stufe.zeilen.map((z, i) => (
            <View key={`${z.text}${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T art="klein" style={{ flexShrink: 1 }}>
                {z.text}
              </T>
              <T art="klein">{formatEuro(z.betragCent)}</T>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Betrag({ titel, cent, fett }: { titel: string; cent: number; fett?: boolean }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <T art={fett ? 'textFett' : 'text'}>{titel}</T>
      <T art="zahl" farbe={cent < 0 ? f.seal : undefined}>
        {formatEuro(cent)}
      </T>
    </View>
  );
}
