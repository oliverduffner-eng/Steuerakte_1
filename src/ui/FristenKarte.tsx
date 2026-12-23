/**
 * Übersicht: die drei wichtigen Fristen auf einen Blick (Wunsch Oli 23.12.2026): freiwillige Erklärung
 * letztmals möglich, nächste Pflichtabgabe, nächste Vorauszahlung. Antippen öffnet alle Fristen.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { fristenUeberblick, fristText, tageBis, type Frist } from '../domain/fristen';
import { formatEuro } from '../domain/geld';
import { ladeVorauszahlungen, type Vorauszahlung } from '../db/vorauszahlungen';
import { useApp } from './AppZustand';
import { fehlerText } from './daten';
import { InfoZeile, Karte, Knopf, Meldung, T } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

export function FristenKarte() {
  const { umgebung, haushalt, jahr, einstellungen, datenStand } = useApp();
  const [vz, setVz] = useState<Vorauszahlung[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      let ab = false;
      ladeVorauszahlungen(umgebung.db, jahr)
        .then((l) => !ab && (setVz(l), setFehler(null)))
        .catch((e) => !ab && setFehler(fehlerText(e)));
      return () => {
        ab = true;
      };
    }, [umgebung.db, jahr, datenStand]),
  );
  if (!haushalt) return null;
  const heute = heuteIso();
  const hatVz = !!vz && vz.some((v) => v.estCent + v.soliCent + v.kistCent > 0);
  const u = fristenUeberblick(heute, haushalt.bundesland, { mitBerater: einstellungen.mitSteuerberater, vorauszahlungen: hatVz });
  // Betrag des nächsten Quartals, wenn er zum gewählten Jahr gehört
  const vzBetrag = (fr: Frist) => {
    if (!vz || fr.jahr !== jahr) return null;
    const q = Number(fr.datum.slice(5, 7)) / 3;
    const c = vz.filter((v) => v.quartal === q).reduce((s, v) => s + v.estCent + v.soliCent + v.kistCent, 0);
    return c > 0 ? c : null;
  };
  return (
    <Karte>
      <T art="ueberschrift" accessibilityRole="header">
        Fristen
      </T>
      {fehler ? <Meldung text={fehler} /> : null}
      {u.freiwillig ? (
        <InfoZeile zu="freiwilliger Erklärung" info="Wer nicht zur Abgabe verpflichtet ist (z. B. nur Arbeitslohn ohne weitere Pflichtgründe), kann vier Jahre lang freiwillig abgeben. Die Frist endet am 31.12. des vierten Folgejahres (§ 169 Abs. 2 Nr. 2, § 170 Abs. 1 AO).">
          <FristZeile symbol="clock" titel={`Freiwillig: Erklärung ${u.freiwillig.jahr} letztmals`} frist={u.freiwillig} heute={heute} />
        </InfoZeile>
      ) : null}
      {u.pflicht ? (
        <InfoZeile zu="Pflichtabgabe"
          info={`Wer abgeben muss (z. B. Steuerklassen III/V, IV mit Faktor, Nebeneinkünfte oder Lohnersatzleistungen über der Grenze des § 46 EStG), hat bis zu diesem Tag Zeit${einstellungen.mitSteuerberater ? ' (mit Steuerberater)' : ''}. ${u.pflicht.grundlage}.`}
        >
          <FristZeile symbol="alert-circle" titel={`Pflicht: Erklärung ${u.pflicht.jahr} spätestens`} frist={u.pflicht} heute={heute} />
        </InfoZeile>
      ) : null}
      {u.vorauszahlung ? (
        <FristZeile
          symbol="credit-card"
          titel={`Vorauszahlung${vzBetrag(u.vorauszahlung) ? ` ${formatEuro(vzBetrag(u.vorauszahlung)!)}` : ''}`}
          frist={u.vorauszahlung}
          heute={heute}
        />
      ) : null}
      <Knopf titel="Alle Fristen, Erinnerungen, Kalender" art="sekundaer" symbol="calendar" onPress={() => router.push('/fristen')} />
      <Knopf titel="Vorauszahlungen eintragen" art="leise" symbol="edit-3" onPress={() => router.push('/vorauszahlungen')} />
    </Karte>
  );
}

function FristZeile({ symbol, titel, frist, heute }: { symbol: React.ComponentProps<typeof Feather>['name']; titel: string; frist: Frist; heute: string }) {
  const f = useFarben();
  const tage = tageBis(heute, frist.datum);
  const eilt = tage <= 14;
  return (
    <Pressable
      onPress={() => router.push('/fristen')}
      accessibilityRole="button"
      accessibilityLabel={`${titel} ${formatDeutschesDatum(frist.datum)}, ${fristText(tage)}`}
      style={{ minHeight: TIPPFLAECHE, flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      <Feather name={symbol} size={20} color={eilt ? f.seal : f.inkSoft} />
      <View style={{ flex: 1 }}>
        <T art="textFett">{titel}</T>
        <T art="klein" farbe={eilt ? f.seal : undefined}>
          bis {formatDeutschesDatum(frist.datum)} · {fristText(tage)}
        </T>
      </View>
    </Pressable>
  );
}
