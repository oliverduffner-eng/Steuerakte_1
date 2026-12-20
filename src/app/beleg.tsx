/**
 * Ein Beleg groß (Zoom mit zwei Fingern auf iOS), mit Notiz, Seiten,
 * verknüpften Einträgen, Zuordnen, „als neuen Eintrag erfassen“ und Papierkorb.
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { aufbewahrung, type Beleg } from '../domain/belege';
import { wirksamerBetragCent } from '../domain/buchungen';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Buchung, Einkunftsart } from '../domain/typen';
import { aendereBelegNotiz, belegInPapierkorb, ladeBeleg, loeseBelegZuordnung } from '../db/belege';
import { ladeBuchung } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { belegUri, seiteHinzufuegen } from '../ui/belegDateien';
import { fehlerText } from '../ui/daten';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

const MODULE: { wert: Einkunftsart; titel: string }[] = [
  { wert: 'arbeitnehmer', titel: 'Arbeitn.' },
  { wert: 'vuv', titel: 'Vermiet.' },
  { wert: 'par18', titel: '§18' },
];

export default function BelegSeite() {
  const f = useFarben();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { umgebung, einstellungen, datenGeaendert } = useApp();
  const [beleg, setBeleg] = useState<Beleg | null>(null);
  const [buchungen, setBuchungen] = useState<Buchung[]>([]);
  const [notiz, setNotiz] = useState('');
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const module = MODULE.filter((m) => einstellungen.aktiveModule.includes(m.wert));
  const [modul, setModul] = useState<Einkunftsart>(module[0]?.wert ?? 'arbeitnehmer');

  const laden = useCallback(async () => {
    try {
      const b = await ladeBeleg(umgebung.db, id);
      if (!b) throw new Error('Der Beleg wurde nicht gefunden.');
      setBeleg(b);
      setNotiz(b.notiz);
      setBuchungen((await Promise.all(b.buchungIds.map((x) => ladeBuchung(umgebung.db, x)))).filter((x): x is Buchung => x !== null));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, id]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );

  const laeuftRef = useRef(false);
  const [laeuft, setLaeuft] = useState(false);
  const tun = async (aktion: () => Promise<unknown>, erfolg?: string, sperre = true) => {
    if (sperre && laeuftRef.current) return; // doppeltes Tippen: nichts zweimal ausführen
    if (sperre) {
      laeuftRef.current = true;
      setLaeuft(true);
    }
    setMeldung(null);
    try {
      await aktion();
      datenGeaendert();
      await laden();
      if (erfolg) setMeldung({ text: erfolg, art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      if (sperre) {
        laeuftRef.current = false;
        setLaeuft(false);
      }
    }
  };

  if (!beleg) return <View style={{ flex: 1, padding: 16, backgroundColor: f.paper }}>{meldung ? <Meldung text={meldung.text} /> : null}</View>;
  const aktiveBuchungen = buchungen.filter((b) => !b.geloeschtAm);
  const fristen = [...new Set(aktiveBuchungen.map((b) => aufbewahrung(b).text))];
  if (beleg.aufbewahrenBis && beleg.aufbewahrenBis >= heuteIso()) fristen.push(`Ein gelöschter Eintrag zu diesem Beleg verlangt die Aufbewahrung bis ${formatDeutschesDatum(beleg.aufbewahrenBis)}.`);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
      {beleg.geloeschtAm ? <Meldung text="Dieser Beleg liegt im Papierkorb." /> : null}
      <T art="klein">Aufgenommen am {formatDeutschesDatum(heuteIso(new Date(beleg.aufgenommenAm)))}</T>

      {beleg.dateien.map((d, i) =>
        d.art === 'bild' ? (
          <ScrollView
            key={d.id}
            maximumZoomScale={5}
            minimumZoomScale={1}
            centerContent
            style={{ width: width - 32, height: (width - 32) * 1.35, backgroundColor: f.paperRaised, borderRadius: 4 }}
            accessible
            accessibilityLabel={`Belegfoto, Seite ${i + 1}. Mit zwei Fingern vergrößern.`}
          >
            {Platform.OS === 'web' ? (
              <T art="klein">Vorschau nur in der App.</T>
            ) : (
              <Image source={{ uri: belegUri(d.name) }} style={{ width: width - 32, height: (width - 32) * 1.35 }} resizeMode="contain" />
            )}
          </ScrollView>
        ) : (
          <Karte key={d.id}>
            <T art="textFett">PDF, Seite {i + 1}</T>
            <Knopf
              titel="PDF öffnen oder teilen"
              art="sekundaer"
              symbol="file-text"
              onPress={() =>
                tun(async () => {
                  if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
                  await Sharing.shareAsync(belegUri(d.name), { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
                })
              }
            />
          </Karte>
        ),
      )}

      {!beleg.geloeschtAm ? (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Knopf titel="Seite: Foto" art="sekundaer" symbol="camera" style={{ flex: 1 }} deaktiviert={laeuft} onPress={() => tun(() => seiteHinzufuegen(umgebung, beleg.id, 'kamera'))} />
            <Knopf titel="Seite: PDF" art="sekundaer" symbol="file-plus" style={{ flex: 1 }} deaktiviert={laeuft} onPress={() => tun(() => seiteHinzufuegen(umgebung, beleg.id, 'pdf'))} />
          </View>
          <Feld label="Notiz" value={notiz} onChangeText={setNotiz} placeholder="z. B. Baumarkt, teils privat" maxLength={500} onEndEditing={() => notiz !== beleg.notiz && tun(() => aendereBelegNotiz(umgebung, beleg.id, notiz), undefined, false)} />

          <Karte>
            <T art="ueberschrift">Gehört zu</T>
            {buchungen.length === 0 ? <T art="klein">Noch keinem Eintrag. Der Beleg liegt im Eingangskorb.</T> : null}
            {buchungen.map((b) => (
              <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pressable
                  onPress={() => !b.geloeschtAm && router.push({ pathname: '/buchung', params: { einkunftsart: b.einkunftsart, id: b.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Eintrag ${b.beschreibung || kategorieAnzeige(b.einkunftsart, b.kategorie)}, ${formatEuro(wirksamerBetragCent(b))}`}
                  style={{ flex: 1, minHeight: TIPPFLAECHE, justifyContent: 'center' }}
                >
                  <T art="textFett">{b.beschreibung || kategorieAnzeige(b.einkunftsart, b.kategorie)}</T>
                  <T art="klein">
                    {formatDeutschesDatum(b.datum)} · {formatEuro(wirksamerBetragCent(b))}
                    {b.geloeschtAm ? ' · im Papierkorb' : ''}
                  </T>
                </Pressable>
                <Knopf titel="Lösen" art="leise" farbe={f.seal} onPress={() => tun(() => loeseBelegZuordnung(umgebung, beleg.id, b.id), 'Zuordnung gelöst.')} />
              </View>
            ))}
            <Knopf titel={buchungen.length ? 'Weiterem Eintrag zuordnen' : 'Einem Eintrag zuordnen'} art="sekundaer" symbol="link" onPress={() => router.push({ pathname: '/beleg-zuordnen', params: { id: beleg.id } })} />
          </Karte>

          <Karte>
            <T art="ueberschrift">Als neuen Eintrag erfassen</T>
            {module.length > 1 ? <Segment optionen={module} wert={modul} onChange={setModul} /> : null}
            <Knopf titel="Eintrag mit diesem Beleg anlegen" symbol="plus" onPress={() => router.push({ pathname: '/buchung', params: { einkunftsart: modul, beleg: beleg.id } })} />
          </Karte>

          {fristen.map((t) => (
            <T key={t} art="klein">
              {t}
            </T>
          ))}
          <Knopf
            titel="Beleg in den Papierkorb"
            art="sekundaer"
            farbe={f.seal}
            symbol="trash-2"
            deaktiviert={laeuft}
            onPress={() =>
              tun(async () => {
                await belegInPapierkorb(umgebung, beleg.id);
                router.back();
              })
            }
            hinweis="Die Zuordnungen bleiben erhalten; zurückholen geht unter Belege, Gelöscht."
          />
        </>
      ) : null}
    </ScrollView>
  );
}
