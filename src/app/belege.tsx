/**
 * Belege: Eingangskorb („erst der Beleg“), alle Belege, gelöschte Belege.
 * Endgültig gelöscht wird nur auf ausdrücklichen Wunsch, mit Warnung bei laufender Frist.
 */
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Platform, View } from 'react-native';
import { belegFristBis, belegPasst, eintragSuchtexte, fristLaeuft, type Beleg } from '../domain/belege';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import type { Buchung } from '../domain/typen';
import { belegEndgueltigLoeschen, belegZurueckholen, ladeBelege, type BelegAuswahl } from '../db/belege';
import { UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import { ladeBuchung, ladeBuchungenJahre } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { BelegAufnahme, BelegVorschau } from '../ui/Belege';
import { belegDateiLoeschen } from '../ui/belegDateien';
import { fehlerText } from '../ui/daten';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function BelegeSeite() {
  const f = useFarben();
  const params = useLocalSearchParams<{ ansicht?: string }>();
  const { umgebung, datenGeaendert, datenStand } = useApp();
  const [ansicht, setAnsicht] = useState<BelegAuswahl>(params.ansicht === 'papierkorb' ? 'papierkorb' : params.ansicht === 'alle' ? 'alle' : 'eingangskorb');
  const [liste, setListe] = useState<Beleg[]>([]);
  const [suche, setSuche] = useState('');
  const [eintragTexte, setEintragTexte] = useState<Map<string, string[]>>(new Map());
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);

  const laden = useCallback(async () => {
    try {
      const [belege, buchungen] = await Promise.all([ladeBelege(umgebung.db, ansicht), ladeBuchungenJahre(umgebung.db, [...UNTERSTUETZTE_JAHRE])]);
      setListe(belege);
      setEintragTexte(new Map(buchungen.map((b) => [b.id, eintragSuchtexte(b)])));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, ansicht]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden, datenStand]),
  );

  const endgueltig = async (b: Beleg) => {
    setMeldung(null);
    let buchungen: Buchung[] = [];
    try {
      buchungen = (await Promise.all(b.buchungIds.map((id) => ladeBuchung(umgebung.db, id)))).filter((x): x is Buchung => x !== null);
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
      return;
    }
    const bis = belegFristBis(b, buchungen);
    const warnung = fristLaeuft(bis, heuteIso()) ? ` Achtung: Die Aufbewahrungsfrist läuft noch bis ${formatDeutschesDatum(bis!)}.` : '';
    const frage = `Beleg endgültig löschen?${warnung} Das lässt sich nicht rückgängig machen.`;
    const los = async () => {
      try {
        const namen = await belegEndgueltigLoeschen(umgebung.db, b.id);
        const fehlgeschlagen: string[] = [];
        for (const n of namen) {
          try {
            belegDateiLoeschen(n);
          } catch {
            fehlgeschlagen.push(n);
          }
        }
        datenGeaendert();
        await laden();
        setMeldung(
          fehlgeschlagen.length
            ? { text: `Beleg gelöscht, aber ${fehlgeschlagen.length} Datei(en) konnten nicht aus dem Speicher entfernt werden.`, art: 'fehler' }
            : { text: 'Beleg endgültig gelöscht.', art: 'info' },
        );
      } catch (e) {
        setMeldung({ text: fehlerText(e), art: 'fehler' });
      }
    };
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(frage)) los();
      return;
    }
    Alert.alert('Endgültig löschen', frage, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Endgültig löschen', style: 'destructive', onPress: los },
    ]);
  };

  const zurueck = async (b: Beleg) => {
    setMeldung(null);
    try {
      await belegZurueckholen(umgebung, b.id);
      datenGeaendert();
      await laden();
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: f.paper }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}
      data={liste.filter((b) => belegPasst(b, suche, (id) => eintragTexte.get(id) ?? []))}
      keyExtractor={(b) => b.id}
      ListHeaderComponent={
        <View style={{ gap: 12, marginBottom: 4 }}>
          <Segment
            optionen={[
              { wert: 'eingangskorb' as BelegAuswahl, titel: 'Eingangskorb' },
              { wert: 'alle' as BelegAuswahl, titel: 'Alle' },
              { wert: 'papierkorb' as BelegAuswahl, titel: 'Gelöscht' },
            ]}
            wert={ansicht}
            onChange={setAnsicht}
          />
          {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
          <Feld
            label="Suchen"
            value={suche}
            onChangeText={setSuche}
            placeholder="Notiz, Datum, Betrag oder Eintrag"
            returnKeyType="search"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          {ansicht !== 'papierkorb' ? (
            <Karte>
              <T art="klein">Erst der Beleg: fotografieren oder auswählen. Er wartet im Eingangskorb, bis du ihn einem Eintrag zuordnest.</T>
              <BelegAufnahme fertig={(id) => router.push({ pathname: '/beleg', params: { id } })} />
            </Karte>
          ) : (
            <T art="klein">Gelöschte Belege bleiben hier, bis du sie endgültig löschst. Nichts wird automatisch gelöscht.</T>
          )}
        </View>
      }
      ListEmptyComponent={
        <T art="klein">
          {suche.trim() ? 'Kein Beleg passt zur Suche.' : ansicht === 'eingangskorb' ? 'Der Eingangskorb ist leer.' : ansicht === 'alle' ? 'Noch keine Belege.' : 'Keine gelöschten Belege.'}
        </T>
      }
      renderItem={({ item: b }) => (
        <Karte>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <BelegVorschau beleg={b} onPress={ansicht === 'papierkorb' ? undefined : () => router.push({ pathname: '/beleg-ansicht', params: { id: b.id, details: '1' } })} />
            <View style={{ flex: 1, gap: 2 }}>
              <T art="textFett">{b.notiz || `Beleg vom ${formatDeutschesDatum(heuteIso(new Date(b.aufgenommenAm)))}`}</T>
              <T art="klein">
                {b.dateien.length > 1 ? `${b.dateien.length} Seiten · ` : ''}
                {b.buchungIds.length === 0 ? 'noch keinem Eintrag zugeordnet' : `zu ${b.buchungIds.length} ${b.buchungIds.length === 1 ? 'Eintrag' : 'Einträgen'}`}
              </T>
            </View>
          </View>
          {ansicht === 'papierkorb' ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Knopf titel="Zurückholen" symbol="rotate-ccw" onPress={() => zurueck(b)} style={{ flex: 1 }} />
              <Knopf titel="Löschen …" art="sekundaer" farbe={f.seal} onPress={() => endgueltig(b)} style={{ flex: 1 }} />
            </View>
          ) : (
            <Knopf titel="Öffnen und zuordnen" art="sekundaer" symbol="arrow-right" onPress={() => router.push({ pathname: '/beleg', params: { id: b.id } })} />
          )}
        </Karte>
      )}
    />
  );
}
