/**
 * Wiederkehrende Einträge verwalten: beenden (ab morgen keine neuen Einträge)
 * oder löschen (die schon angelegten Einträge bleiben erhalten).
 */
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { kategorieAnzeige } from '../domain/kategorien';
import { RHYTHMUS_TEXT } from '../domain/serien';
import { beendeSerie, ladeSerien, loescheSerie, type GespeicherteSerie } from '../db/serien';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { Karte, Knopf, Meldung, T } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';

const MODUL: Record<string, string> = { arbeitnehmer: 'Arbeitnehmer', vuv: 'Vermietung', par18: '§18', privat: 'Privat' };

export default function SerienSeite() {
  const f = useFarben();
  const { umgebung, haushalt, datenGeaendert } = useApp();
  const [liste, setListe] = useState<GespeicherteSerie[]>([]);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);

  const laden = useCallback(async () => {
    try {
      setListe(await ladeSerien(umgebung.db));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );

  const fragen = (titel: string, text: string, ok: () => void) => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`${titel}\n${text}`)) ok();
      return;
    }
    Alert.alert(titel, text, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Ja', style: 'destructive', onPress: ok },
    ]);
  };

  const ausfuehren = async (aktion: () => Promise<void>, erfolg: string) => {
    setMeldung(null);
    try {
      await aktion();
      datenGeaendert();
      await laden();
      setMeldung({ text: erfolg, art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  const heute = heuteIso();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
      {liste.length === 0 ? (
        <T>Noch keine wiederkehrenden Einträge. Beim Anlegen eines Eintrags „Wiederholt sich regelmäßig“ einschalten.</T>
      ) : null}
      {liste.map((s) => {
        const v = s.vorlage;
        const beendet = s.ende !== undefined && s.ende < heute;
        return (
          <Karte key={s.id} akzentFarbe={akzent(f, v.einkunftsart).flaeche}>
            <T art="textFett">{v.beschreibung || kategorieAnzeige(v.einkunftsart, v.kategorie)}</T>
            <T art="klein">
              {MODUL[v.einkunftsart]} · {kategorieAnzeige(v.einkunftsart, v.kategorie)}
              {haushalt && haushalt.personen.length > 1 ? ` · ${personName(haushalt, v.person)}` : ''}
            </T>
            <T>
              {v.typ === 'einnahme' ? '+ ' : ''}
              {formatEuro(v.betragCent)} {RHYTHMUS_TEXT[s.rhythmus]} am {s.tagImMonat}.
            </T>
            <T art="klein">
              Ab {formatDeutschesDatum(s.beginn)}
              {s.ende ? ` bis ${formatDeutschesDatum(s.ende)}` : ', ohne Ende'}
              {s.erzeugtBis ? ` · zuletzt angelegt: ${formatDeutschesDatum(s.erzeugtBis)}` : ' · noch kein Eintrag angelegt'}
              {beendet ? ' · beendet' : ''}
            </T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {!beendet ? (
                <Knopf
                  titel="Beenden"
                  art="sekundaer"
                  style={{ flex: 1 }}
                  onPress={() =>
                    fragen('Serie beenden?', 'Ab morgen entstehen keine neuen Einträge mehr. Vorhandene bleiben.', () =>
                      ausfuehren(() => beendeSerie(umgebung, s.id, heute < s.beginn ? s.beginn : heute), 'Serie beendet.'),
                    )
                  }
                />
              ) : null}
              <Knopf
                titel="Löschen"
                art="sekundaer"
                farbe={f.seal}
                style={{ flex: 1 }}
                onPress={() =>
                  fragen('Serie löschen?', 'Die schon angelegten Einträge bleiben als normale Einträge erhalten.', () =>
                    ausfuehren(() => loescheSerie(umgebung, s.id), 'Serie gelöscht. Die Einträge sind noch da.'),
                  )
                }
              />
            </View>
          </Karte>
        );
      })}
    </ScrollView>
  );
}
