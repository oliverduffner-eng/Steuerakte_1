/**
 * Papierkorb: gelöschte Einträge zurückholen oder endgültig löschen.
 * Endgültiges Löschen braucht eine Bestätigung im Bildschirm. Nichts wird
 * automatisch gelöscht (ENTSCHEIDUNGEN.md, E-07).
 */
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { aufbewahrung, fristLaeuft } from '../domain/belege';
import { wirksamerBetragCent } from '../domain/buchungen';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Buchung } from '../domain/typen';
import { ausPapierkorbHolen, endgueltigLoeschen, ladePapierkorb } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { Karte, Knopf, Meldung, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function Papierkorb() {
  const f = useFarben();
  const { umgebung, haushalt, datenGeaendert, datenStand } = useApp();
  const [liste, setListe] = useState<Buchung[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [bestaetigen, setBestaetigen] = useState<string | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState<string | null>(null);

  const laden = useCallback(async () => {
    try {
      setListe(await ladePapierkorb(umgebung.db));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  }, [umgebung.db]);

  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden, datenStand]),
  );

  const aktion = async (id: string, f: () => Promise<void>) => {
    setFehler(null);
    setBeschaeftigt(id);
    try {
      await f();
      datenGeaendert();
      setBestaetigen(null);
      await laden();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    } finally {
      setBeschaeftigt(null);
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: f.paper }}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 48 }}
      data={liste}
      keyExtractor={(b) => b.id}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <T art="klein">
            Gelöschte Einträge bleiben hier, bis du sie endgültig löschst. Zurückgeholte Einträge erscheinen wieder in
            ihrem Steuerjahr.
          </T>
          {fehler ? <Meldung text={fehler} /> : null}
          <Knopf titel="Gelöschte Belege" art="leise" symbol="image" onPress={() => router.push({ pathname: '/belege', params: { ansicht: 'papierkorb' } })} />
        </View>
      }
      ListEmptyComponent={<T art="klein">Der Papierkorb ist leer.</T>}
      renderItem={({ item: b }) => (
        <Karte>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <T art="textFett">{b.beschreibung || kategorieAnzeige(b.einkunftsart, b.kategorie)}</T>
              <T art="klein">
                {formatDeutschesDatum(b.datum)} · {kategorieAnzeige(b.einkunftsart, b.kategorie)} · Steuerjahr {b.steuerjahr}
                {haushalt && haushalt.personen.length > 1 ? ` · ${personName(haushalt, b.person)}` : ''}
              </T>
              {b.geloeschtAm ? (
                <T art="klein">Gelöscht am {formatDeutschesDatum(heuteIso(new Date(b.geloeschtAm)))}</T>
              ) : null}
            </View>
            <T art="zahl">{formatEuro(wirksamerBetragCent(b))}</T>
          </View>
          {bestaetigen === b.id ? (
            <View style={{ gap: 8 }}>
              <Meldung
                text={`Endgültig löschen? Das lässt sich nicht rückgängig machen.${
                  fristLaeuft(aufbewahrung(b).bis, heuteIso()) ? ` Achtung: ${aufbewahrung(b).text}` : ''
                }${b.belegAnzahl ? ' Die Belege werden nicht gelöscht: Belege ohne weiteren Eintrag liegen danach im Eingangskorb (oder bleiben im Papierkorb, wenn sie mit gelöscht wurden), die Aufbewahrungsfrist bleibt am Beleg vermerkt.' : ''}`}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Knopf titel="Abbrechen" art="sekundaer" onPress={() => setBestaetigen(null)} style={{ flex: 1 }} />
                <Knopf
                  titel="Endgültig löschen"
                  art="gefahr"
                  onPress={() => aktion(b.id, () => endgueltigLoeschen(umgebung.db, b.id))}
                  beschaeftigt={beschaeftigt === b.id}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Knopf
                titel="Zurückholen"
                symbol="rotate-ccw"
                onPress={() => aktion(b.id, () => ausPapierkorbHolen(umgebung, b.id))}
                beschaeftigt={beschaeftigt === b.id}
                style={{ flex: 1 }}
              />
              <Knopf
                titel="Löschen …"
                art="sekundaer"
                farbe={f.seal}
                onPress={() => setBestaetigen(b.id)}
                style={{ flex: 1 }}
                hinweis="Fragt vor dem endgültigen Löschen nach"
              />
            </View>
          )}
        </Karte>
      )}
    />
  );
}
