/** Übersicht: nächste Frist und Vorauszahlungen des Jahres (SPEC 6.1, 11; Wunsch Oli). */
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { fristJahre, fristText, kommendeFristen, tageBis } from '../domain/fristen';
import { formatEuro } from '../domain/geld';
import { ladeVorauszahlungen, summeVorauszahlungen } from '../db/vorauszahlungen';
import { useApp } from './AppZustand';
import { fehlerText } from './daten';
import { Karte, Knopf, Meldung, T } from './komponenten';
import { useFarben } from './theme';

export function FristenKarte() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, einstellungen, datenStand } = useApp();
  const [summe, setSumme] = useState<{ estCent: number; soliCent: number; kistCent: number } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      let ab = false;
      ladeVorauszahlungen(umgebung.db, jahr)
        .then((l) => !ab && (setSumme(summeVorauszahlungen(l)), setFehler(null)))
        .catch((e) => !ab && setFehler(fehlerText(e)));
      return () => {
        ab = true;
      };
    }, [umgebung.db, jahr, datenStand]),
  );
  if (!haushalt) return null;
  const heute = heuteIso();
  const hatVz = !!summe && summe.estCent + summe.soliCent + summe.kistCent > 0;
  const naechste = kommendeFristen(heute, haushalt.bundesland, { jahre: fristJahre(heute), mitBerater: einstellungen.mitSteuerberater, vorauszahlungen: hatVz })[0];
  return (
    <Karte>
      <T art="ueberschrift" accessibilityRole="header">
        Fristen und Vorauszahlungen
      </T>
      {fehler ? <Meldung text={fehler} /> : null}
      {naechste ? (
        <View style={{ gap: 2 }}>
          <T art="textFett">Nächste Frist: {naechste.titel}</T>
          <T art="klein">
            {formatDeutschesDatum(naechste.datum)}, {fristText(tageBis(heute, naechste.datum))}
          </T>
        </View>
      ) : null}
      <T art="klein">
        {hatVz && summe
          ? `Vorauszahlungen ${jahr}: ESt ${formatEuro(summe.estCent)}${summe.soliCent ? `, Soli ${formatEuro(summe.soliCent)}` : ''}${summe.kistCent ? `, KiSt ${formatEuro(summe.kistCent)}` : ''}`
          : `Keine Vorauszahlungen für ${jahr} eingetragen.`}
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Knopf titel="Alle Fristen" art="sekundaer" symbol="calendar" onPress={() => router.push('/fristen')} style={{ flex: 1 }} />
        <Knopf titel="Vorauszahlungen" art="sekundaer" symbol="edit-3" onPress={() => router.push('/vorauszahlungen')} style={{ flex: 1 }} />
      </View>
    </Karte>
  );
}
