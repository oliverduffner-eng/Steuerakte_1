/**
 * Beleg groß ansehen (Oli 23.12.2026: „Ich muss den Beleg einfach mal anschauen können.“).
 * Nur Ansicht, keine Änderung: von jedem Vorschaubild, aus „Zuletzt erfasst“, aus den
 * Einträgen (Stempel „erfasst“) und aus dem Eintragsformular erreichbar.
 * Parameter: `id` = ein Beleg, oder `buchung` = alle Belege eines Eintrags.
 * Fotos lassen sich auf iOS mit zwei Fingern vergrößern; PDF öffnet die Teilen-Ansicht.
 */
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { Image, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import type { Beleg } from '../domain/belege';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { ladeBeleg, ladeBelegeZuBuchung } from '../db/belege';
import { useApp } from '../ui/AppZustand';
import { belegUri } from '../ui/belegDateien';
import { fehlerText } from '../ui/daten';
import { Karte, Knopf, Meldung, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function BelegAnsicht() {
  const f = useFarben();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string; buchung?: string; details?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const buchung = typeof params.buchung === 'string' ? params.buchung : '';
  const { umgebung, datenStand } = useApp();
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    (async () => {
      try {
        let b: Beleg[];
        if (id) {
          const einer = await ladeBeleg(umgebung.db, id);
          if (!einer) throw new Error('Der Beleg wurde nicht gefunden.');
          b = [einer];
        } else if (buchung) {
          b = await ladeBelegeZuBuchung(umgebung.db, buchung);
        } else {
          throw new Error('Kein Beleg angegeben.');
        }
        if (aktiv) {
          setBelege(b);
          setFehler(null);
        }
      } catch (e) {
        if (aktiv) setFehler(fehlerText(e));
      }
    })();
    return () => {
      aktiv = false;
    };
  }, [umgebung.db, id, buchung, datenStand]);

  const breite = Math.min(width - 32, 900);
  const hoehe = Math.max(320, Math.min(breite * 1.4, height - 180));
  const seiten = (belege ?? []).flatMap((b) => b.dateien.map((d, i) => ({ beleg: b, datei: d, nr: i + 1 })));

  const teilen = async (name: string) => {
    setFehler(null);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
      await Sharing.shareAsync(belegUri(name), { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48, alignItems: 'center' }}>
      {fehler ? <Meldung text={fehler} /> : null}
      {belege && seiten.length === 0 ? <T>Zu diesem Eintrag gibt es keinen Beleg (mehr).</T> : null}
      {seiten.map(({ beleg, datei, nr }) => (
        <View key={datei.id} style={{ gap: 6, width: breite }}>
          {beleg.geloeschtAm && nr === 1 ? <Meldung text="Dieser Beleg liegt im Papierkorb." art="info" /> : null}
          <T art="klein">
            {beleg.notiz ? `${beleg.notiz} · ` : ''}aufgenommen am {formatDeutschesDatum(heuteIso(new Date(beleg.aufgenommenAm)))}
            {beleg.dateien.length > 1 ? ` · Seite ${nr} von ${beleg.dateien.length}` : ''}
          </T>
          {datei.art === 'bild' ? (
            <ScrollView
              maximumZoomScale={5}
              minimumZoomScale={1}
              centerContent
              style={{ width: breite, height: hoehe, backgroundColor: f.paperRaised, borderRadius: 8 }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Belegfoto${beleg.dateien.length > 1 ? `, Seite ${nr}` : ''}${Platform.OS === 'ios' ? '. Mit zwei Fingern vergrößern.' : ''}`}
            >
              {Platform.OS === 'web' ? (
                <View style={{ width: breite, height: hoehe, alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                  <T art="klein">Fotos zeigt nur die App auf dem Gerät, nicht die Browser-Vorschau.</T>
                </View>
              ) : (
                <Image source={{ uri: belegUri(datei.name) }} style={{ width: breite, height: hoehe }} resizeMode="contain" />
              )}
            </ScrollView>
          ) : (
            <Karte>
              <T art="textFett">PDF{beleg.dateien.length > 1 ? `, Seite ${nr}` : ''}</T>
              <Knopf titel="PDF öffnen oder teilen" art="sekundaer" symbol="file-text" onPress={() => teilen(datei.name)} />
            </Karte>
          )}
          {params.details === '1' && nr === 1 && !beleg.geloeschtAm ? (
            <Knopf titel="Beleg bearbeiten und zuordnen" art="leise" symbol="edit-2" onPress={() => router.push({ pathname: '/beleg', params: { id: beleg.id } })} />
          ) : null}
        </View>
      ))}
      <View style={{ width: breite }}>
        <Knopf titel="Schließen" art="sekundaer" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}
