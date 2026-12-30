/** Einen Beleg einem (weiteren) Eintrag des gewählten Jahres zuordnen. */
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { beschreibungMitBewirtung } from '../domain/bewirtung';
import { sortiereBuchungen, wirksamerBetragCent } from '../domain/buchungen';
import { formatDeutschesDatum } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import { kategorieAnzeige } from '../domain/kategorien';
import type { Buchung } from '../domain/typen';
import { ladeBeleg, ordneBelegZu } from '../db/belege';
import { ladeBuchungenJahre } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { Feld, Meldung, T } from '../ui/komponenten';
import { akzent, TIPPFLAECHE, useFarben } from '../ui/theme';

export default function BelegZuordnen() {
  const f = useFarben();
  const params = useLocalSearchParams<{ id?: string }>();
  const belegId = typeof params.id === 'string' ? params.id : '';
  const { umgebung, jahr, datenGeaendert } = useApp();
  const [liste, setListe] = useState<Buchung[]>([]);
  const [schon, setSchon] = useState<string[]>([]);
  const [suche, setSuche] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [b, beleg] = await Promise.all([ladeBuchungenJahre(umgebung.db, [jahr]), ladeBeleg(umgebung.db, belegId)]);
        setListe(sortiereBuchungen(b));
        setSchon(beleg?.buchungIds ?? []);
      } catch (e) {
        setFehler(fehlerText(e));
      }
    })();
  }, [umgebung.db, jahr, belegId]);

  const sichtbar = useMemo(() => {
    const s = suche.trim().toLowerCase();
    return liste.filter(
      (b) => !schon.includes(b.id) && (!s || `${beschreibungMitBewirtung(b)} ${kategorieAnzeige(b.einkunftsart, b.kategorie)} ${formatEuro(b.betragCent)}`.toLowerCase().includes(s)),
    );
  }, [liste, schon, suche]);

  const laeuft = useRef(false);
  const waehlen = async (b: Buchung) => {
    if (laeuft.current) return; // doppeltes Tippen
    laeuft.current = true;
    setFehler(null);
    try {
      await ordneBelegZu(umgebung, belegId, b.id);
      datenGeaendert();
      router.back();
    } catch (e) {
      setFehler(fehlerText(e));
      laeuft.current = false;
    }
  };

  return (
    <FlatList
      style={{ backgroundColor: f.paper }}
      contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 48 }}
      data={sichtbar}
      keyExtractor={(b) => b.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <T art="klein">Einträge aus {jahr}. Das Jahr wählst du oben in den Reitern.</T>
          <Feld label="Suchen" value={suche} onChangeText={setSuche} placeholder="Beschreibung, Kategorie, Betrag" />
          {fehler ? <Meldung text={fehler} /> : null}
        </View>
      }
      ListEmptyComponent={<T art="klein">Keine passenden Einträge.</T>}
      renderItem={({ item: b }) => (
        <Pressable
          onPress={() => waehlen(b)}
          accessibilityRole="button"
          accessibilityLabel={`Zuordnen zu ${b.beschreibung || b.bewirtung?.anlass || kategorieAnzeige(b.einkunftsart, b.kategorie)}, ${formatEuro(wirksamerBetragCent(b))}, ${formatDeutschesDatum(b.datum)}`}
          style={{ minHeight: TIPPFLAECHE, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: f.hairline, borderLeftWidth: 4, borderLeftColor: akzent(f, b.einkunftsart).flaeche, backgroundColor: f.paperRaised }}
        >
          <T art="textFett">{b.beschreibung || b.bewirtung?.anlass || kategorieAnzeige(b.einkunftsart, b.kategorie)}</T>
          <T art="klein">
            {formatDeutschesDatum(b.datum)} · {kategorieAnzeige(b.einkunftsart, b.kategorie)} · {formatEuro(wirksamerBetragCent(b))}
          </T>
        </Pressable>
      )}
    />
  );
}
