/** Leitfaden (SPEC 14): Schnellcheck je Modul und aufklappbare Tipps. Texte in src/content/leitfaden.ts. */
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ABSCHNITT_TITEL, SCHNELLCHECK, TIPPS, type Abschnitt } from '../content/leitfaden';
import { Karte, KeineBeratung, Knopf, T } from '../ui/komponenten';
import { akzent, TIPPFLAECHE, useFarben } from '../ui/theme';

const REIHENFOLGE: Abschnitt[] = ['arbeitnehmer', 'vuv', 'par18', 'privat', 'allgemein'];

export default function LeitfadenSeite() {
  const f = useFarben();
  const p = useLocalSearchParams<{ abschnitt?: string }>();
  const start = REIHENFOLGE.includes(p.abschnitt as Abschnitt) ? (p.abschnitt as Abschnitt) : null;
  const [offen, setOffen] = useState<Set<string>>(() => new Set(start ? TIPPS[start].map((t) => `${start}:${t.titel}`) : []));
  const farbeVon = (a: Abschnitt) => (a === 'allgemein' ? f.ink : akzent(f, a).flaeche);
  const umschalten = (k: string) => {
    const n = new Set(offen);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    setOffen(n);
  };
  const reihenfolge = start ? [start, ...REIHENFOLGE.filter((a) => a !== start)] : REIHENFOLGE;

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      <KeineBeratung />
      <T art="ueberschrift" accessibilityRole="header">
        Schnellcheck
      </T>
      {SCHNELLCHECK.map((s) => (
        <Karte key={s.abschnitt} akzentFarbe={farbeVon(s.abschnitt)}>
          <T art="textFett">{s.titel}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {s.ja.map((x) => (
              <View key={x} accessibilityLabel={`Ja: ${x}`} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: f.forest }}>
                <T art="klein" farbe={f.aufAkzent}>
                  ✓ {x}
                </T>
              </View>
            ))}
            {s.nein.map((x) => (
              <View key={x} accessibilityLabel={`Nein: ${x}`} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: f.seal }}>
                <T art="klein" farbe={f.aufAkzent}>
                  ✗ {x}
                </T>
              </View>
            ))}
          </View>
        </Karte>
      ))}
      {reihenfolge.map((a) => (
        <View key={a} style={{ gap: 8 }}>
          <T art="ueberschrift" accessibilityRole="header">
            {ABSCHNITT_TITEL[a]}
          </T>
          {TIPPS[a].map((t) => {
            const k = `${a}:${t.titel}`;
            const auf = offen.has(k);
            return (
              <Karte key={k} akzentFarbe={farbeVon(a)}>
                <Pressable onPress={() => umschalten(k)} accessibilityRole="button" accessibilityState={{ expanded: auf }} style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}>
                  <T art="textFett">
                    {auf ? '▾ ' : '▸ '}
                    {t.titel}
                    {t.neu ? ' (neu)' : ''}
                  </T>
                </Pressable>
                {auf
                  ? t.punkte.map((x) => (
                      <T key={x.text} art="klein">
                        • {x.text}
                        {x.neu ? ' (neu)' : ''}
                      </T>
                    ))
                  : null}
                {auf && t.seite ? <Knopf titel={t.seite.titel} art="sekundaer" symbol="file-text" onPress={() => router.push(t.seite!.ziel)} /> : null}
              </Karte>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}
