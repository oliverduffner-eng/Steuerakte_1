/**
 * Datumseingabe mit Monatskalender (Olis Wunsch 22.12.2026): Tippen öffnet einen Kalender,
 * mit ‹ › blättert man monatsweise, ein Tipp auf den Tag übernimmt das Datum.
 * Eintippen als TT.MM.JJJJ bleibt möglich.
 */
import Feather from '@expo/vector-icons/Feather';
import React, { useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { formatDeutschesDatum, heuteIso, MONATSNAMEN, monatsRaster, naechsterMonat, parseDeutschesDatum } from '../domain/datum';
import { Feld, T } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function DatumFeld({
  label,
  value,
  onChange,
  fehler,
  hinweis,
  style,
  farbe,
}: {
  label: string;
  /** Eingabe als TT.MM.JJJJ (kann leer oder unvollständig sein) */
  value: string;
  onChange: (tttmmjjjj: string) => void;
  fehler?: string;
  hinweis?: string;
  style?: StyleProp<ViewStyle>;
  farbe?: string;
}) {
  const f = useFarben();
  const akzent = farbe ?? f.ink;
  const gewaehlt = parseDeutschesDatum(value);
  const start = gewaehlt ?? heuteIso();
  const [offen, setOffen] = useState(false);
  const [ansicht, setAnsicht] = useState({ jahr: Number(start.slice(0, 4)), monat: Number(start.slice(5, 7)) });
  const heute = heuteIso();

  const oeffnen = () => {
    const s = parseDeutschesDatum(value) ?? heuteIso();
    setAnsicht({ jahr: Number(s.slice(0, 4)), monat: Number(s.slice(5, 7)) });
    setOffen((o) => !o);
  };
  const waehlen = (tag: number) => {
    const iso = `${ansicht.jahr}-${String(ansicht.monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
    onChange(formatDeutschesDatum(iso));
    setOffen(false);
  };

  return (
    <View style={[{ gap: 6 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Feld
          style={{ flex: 1 }}
          label={label}
          value={value}
          onChangeText={onChange}
          placeholder="TT.MM.JJJJ"
          keyboardType="numbers-and-punctuation"
          fehler={fehler}
          hinweis={hinweis}
        />
        <Pressable
          onPress={oeffnen}
          accessibilityRole="button"
          accessibilityLabel={`${label}: Kalender ${offen ? 'schließen' : 'öffnen'}`}
          accessibilityState={{ expanded: offen }}
          style={{
            width: TIPPFLAECHE + 4,
            height: TIPPFLAECHE + 4,
            borderRadius: 10,
            borderWidth: 1.5,
            borderColor: akzent,
            backgroundColor: offen ? akzent : f.paperRaised,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: fehler || hinweis ? 22 : 0,
          }}
        >
          <Feather name="calendar" size={22} color={offen ? f.aufAkzent : akzent} />
        </Pressable>
      </View>
      {offen ? (
        <View style={{ borderWidth: 1, borderColor: f.hairline, borderRadius: 14, padding: 8, backgroundColor: f.paperRaised, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable
              onPress={() => setAnsicht({ jahr: ansicht.jahr - 1, monat: ansicht.monat })}
              accessibilityRole="button"
              accessibilityLabel="Ein Jahr zurück"
              style={{ width: TIPPFLAECHE, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="chevrons-left" size={24} color={akzent} />
            </Pressable>
            <Pressable
              onPress={() => setAnsicht(naechsterMonat(ansicht.jahr, ansicht.monat, -1))}
              accessibilityRole="button"
              accessibilityLabel="Vorheriger Monat"
              style={{ width: TIPPFLAECHE, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="chevron-left" size={26} color={akzent} />
            </Pressable>
            <T art="textFett" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit accessibilityLiveRegion="polite">
              {MONATSNAMEN[ansicht.monat - 1]} {ansicht.jahr}
            </T>
            <Pressable
              onPress={() => setAnsicht(naechsterMonat(ansicht.jahr, ansicht.monat, 1))}
              accessibilityRole="button"
              accessibilityLabel="Nächster Monat"
              style={{ width: TIPPFLAECHE, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="chevron-right" size={26} color={akzent} />
            </Pressable>
            <Pressable
              onPress={() => setAnsicht({ jahr: ansicht.jahr + 1, monat: ansicht.monat })}
              accessibilityRole="button"
              accessibilityLabel="Ein Jahr vor"
              style={{ width: TIPPFLAECHE, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="chevrons-right" size={24} color={akzent} />
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row' }}>
            {WOCHENTAGE.map((w) => (
              <T key={w} art="klein" style={{ flex: 1, textAlign: 'center' }}>
                {w}
              </T>
            ))}
          </View>
          {monatsRaster(ansicht.jahr, ansicht.monat).map((woche, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {woche.map((tag, j) => {
                if (tag === null) return <View key={j} style={{ flex: 1, height: TIPPFLAECHE }} />;
                const iso = `${ansicht.jahr}-${String(ansicht.monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
                const istGewaehlt = iso === gewaehlt;
                const istHeute = iso === heute;
                return (
                  <Pressable
                    key={j}
                    onPress={() => waehlen(tag)}
                    accessibilityRole="button"
                    accessibilityLabel={`${tag}. ${MONATSNAMEN[ansicht.monat - 1]} ${ansicht.jahr}${istHeute ? ', heute' : ''}`}
                    accessibilityState={{ selected: istGewaehlt }}
                    style={{ flex: 1, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 19,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: istGewaehlt ? akzent : 'transparent',
                        borderWidth: istHeute && !istGewaehlt ? 1.5 : 0,
                        borderColor: akzent,
                      }}
                    >
                      <T farbe={istGewaehlt ? f.aufAkzent : f.ink}>{tag}</T>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
