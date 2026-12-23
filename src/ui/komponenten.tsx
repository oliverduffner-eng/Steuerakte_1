/**
 * Wiederverwendbare Bausteine im Aktenordner-Look (SPEC.md, Abschnitt 12).
 * Alle Bedienelemente haben eine Beschriftung für VoiceOver/TalkBack und
 * mindestens 44 × 44 pt Tippfläche. Schriftgrößen skalieren mit der
 * Systemeinstellung.
 */
import Feather from '@expo/vector-icons/Feather';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SCHRIFT, TIPPFLAECHE, useFarben } from './theme';

/* ---------- Text ---------- */

type TextArt = 'titel' | 'ueberschrift' | 'text' | 'textFett' | 'klein' | 'zahl' | 'zahlGross';

export function T({
  art = 'text',
  farbe,
  style,
  children,
  ...rest
}: {
  art?: TextArt;
  farbe?: string;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
} & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  const f = useFarben();
  const basis: Record<TextArt, TextStyle> = {
    titel: { fontFamily: SCHRIFT.titel, fontSize: 30, lineHeight: 36, letterSpacing: -0.3 },
    ueberschrift: { fontFamily: SCHRIFT.titel, fontSize: 21, lineHeight: 27 },
    text: { fontFamily: SCHRIFT.text, fontSize: 16, lineHeight: 22 },
    textFett: { fontFamily: SCHRIFT.textFett, fontSize: 16, lineHeight: 22 },
    klein: { fontFamily: SCHRIFT.text, fontSize: 13, lineHeight: 18, color: f.inkSoft },
    zahl: { fontFamily: SCHRIFT.zahl, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
    zahlGross: { fontFamily: SCHRIFT.titel, fontSize: 34, lineHeight: 40, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  };
  return (
    <Text style={[{ color: f.ink }, basis[art], farbe ? { color: farbe } : null, style]} {...rest}>
      {children}
    </Text>
  );
}

/* ---------- Knöpfe ---------- */

export function Knopf({
  titel,
  onPress,
  art = 'primaer',
  farbe,
  symbol,
  deaktiviert,
  beschaeftigt,
  style,
  hinweis,
  beschriftung,
}: {
  titel: string;
  /** Vorlesetext, falls der sichtbare Titel nur ein Zeichen ist (VoiceOver/TalkBack) */
  beschriftung?: string;
  onPress: () => void;
  art?: 'primaer' | 'sekundaer' | 'gefahr' | 'leise';
  farbe?: string;
  symbol?: React.ComponentProps<typeof Feather>['name'];
  deaktiviert?: boolean;
  beschaeftigt?: boolean;
  style?: StyleProp<ViewStyle>;
  hinweis?: string;
}) {
  const f = useFarben();
  // Design Nr. 1 „Champagner & Nachtblau“: Hauptknöpfe immer Champagner mit dunkler Schrift; Umrandete in Modulfarbe oder Nachtblau
  const grund = art === 'gefahr' ? f.seal : art === 'primaer' ? f.champagner : (farbe ?? f.ink);
  const gefuellt = art === 'primaer' || art === 'gefahr';
  const textFarbe = art === 'primaer' ? f.aufChampagner : gefuellt ? f.aufAkzent : grund;
  const aus = deaktiviert || beschaeftigt;
  return (
    <Pressable
      onPress={onPress}
      disabled={aus}
      accessibilityRole="button"
      accessibilityLabel={beschriftung ?? titel}
      accessibilityHint={hinweis}
      accessibilityState={{ disabled: !!aus, busy: !!beschaeftigt }}
      style={({ pressed }) => [
        stile.knopf,
        {
          backgroundColor: gefuellt ? grund : 'transparent',
          borderColor: art === 'leise' ? 'transparent' : art === 'primaer' ? f.champagner : grund,
          opacity: aus ? 0.5 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {beschaeftigt ? (
        <ActivityIndicator color={textFarbe} />
      ) : (
        <View style={stile.knopfInhalt}>
          {symbol ? <Feather name={symbol} size={18} color={textFarbe} /> : null}
          <T art="textFett" farbe={textFarbe}>
            {titel}
          </T>
        </View>
      )}
    </Pressable>
  );
}

export function SymbolKnopf({
  symbol,
  beschriftung,
  onPress,
  farbe,
}: {
  symbol: React.ComponentProps<typeof Feather>['name'];
  beschriftung: string;
  onPress: () => void;
  farbe?: string;
}) {
  const f = useFarben();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={beschriftung}
      hitSlop={4}
      style={({ pressed }) => [stile.symbolKnopf, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Feather name={symbol} size={22} color={farbe ?? f.ink} />
    </Pressable>
  );
}

/* ---------- Flächen ---------- */

export function Karte({
  children,
  style,
  akzentFarbe,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  akzentFarbe?: string;
}) {
  const f = useFarben();
  return (
    <View
      style={[
        stile.karte,
        { backgroundColor: f.paperRaised, borderColor: f.hairline },
        akzentFarbe ? { borderLeftWidth: 4, borderLeftColor: akzentFarbe } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Dunkle Kopfkarte in Nachtblau (Design Nr. 1 „Champagner & Nachtblau“). Kinder nutzen f.aufNachtblau für Text. */
export function DunkleKarte({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const f = useFarben();
  return <View style={[stile.karte, { backgroundColor: f.nachtblau }, style]}>{children}</View>;
}

/** Überschrift mit einem hervorgehobenen Wort („Deine *Belege*“): Gold auf hell, Champagner auf Nachtblau. */
export function BetonteUeberschrift({
  vor,
  betont,
  nach,
  aufDunkel,
  art = 'titel',
}: {
  vor?: string;
  betont: string;
  nach?: string;
  aufDunkel?: boolean;
  art?: 'titel' | 'ueberschrift';
}) {
  const f = useFarben();
  return (
    <T art={art} accessibilityRole="header" farbe={aufDunkel ? f.aufNachtblau : f.ink}>
      {vor ? `${vor} ` : ''}
      <T art={art} farbe={aufDunkel ? f.champagnerText : f.betont}>
        {betont}
      </T>
      {nach ? ` ${nach}` : ''}
    </T>
  );
}

/**
 * Zeile mit Info-Zeichen (Wunsch Oli 23.12.2026: Erläuterungen nur auf Wunsch). Antippen klappt den
 * Erklärtext auf und zu; am Computer erscheint er auch, solange die Maus darüber steht.
 */
export function InfoZeile({
  children,
  info,
  aufDunkel,
  zu,
}: {
  children: React.ReactNode;
  info: string;
  aufDunkel?: boolean;
  /** Wofür die Erklärung ist, für VoiceOver/TalkBack („Erklärung zu …“) */
  zu?: string;
}) {
  const f = useFarben();
  const [offen, setOffen] = React.useState(false);
  const [schweben, setSchweben] = React.useState(false);
  const sichtbar = offen || schweben;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <View style={{ flex: 1 }}>{children}</View>
        <Pressable
          onPress={() => setOffen((x) => !x)}
          onHoverIn={() => setSchweben(true)}
          onHoverOut={() => setSchweben(false)}
          accessibilityRole="button"
          accessibilityLabel={zu ? `Erklärung zu ${zu}` : 'Erklärung'}
          accessibilityState={{ expanded: sichtbar }}
          hitSlop={4}
          style={{ width: TIPPFLAECHE, height: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' }}
        >
          <Feather name="info" size={20} color={aufDunkel ? f.champagnerText : f.inkSoft} />
        </Pressable>
      </View>
      {sichtbar ? (
        <T art="klein" farbe={aufDunkel ? f.aufNachtblau : undefined} accessibilityLiveRegion="polite">
          {info}
        </T>
      ) : null}
    </View>
  );
}

export function Trennlinie() {
  const f = useFarben();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: f.hairline, marginVertical: 8 }} />;
}

/* ---------- Eingaben ---------- */

export function Feld({
  label,
  fehler,
  hinweis,
  style,
  ...input
}: {
  label: string;
  fehler?: string;
  hinweis?: string;
  style?: StyleProp<ViewStyle>;
} & TextInputProps) {
  const f = useFarben();
  return (
    <View style={[{ gap: 4 }, style]}>
      <T art="textFett">{label}</T>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={fehler ?? hinweis}
        placeholderTextColor={f.inkSoft}
        style={[
          stile.eingabe,
          {
            color: f.ink,
            backgroundColor: f.paper,
            borderColor: fehler ? f.seal : f.hairline,
          },
          input.multiline ? { minHeight: 72, textAlignVertical: 'top' } : null,
        ]}
        {...input}
      />
      {fehler ? (
        <T art="klein" farbe={f.seal} accessibilityLiveRegion="polite">
          {fehler}
        </T>
      ) : hinweis ? (
        <T art="klein">{hinweis}</T>
      ) : null}
    </View>
  );
}

/** Auswahl aus wenigen Möglichkeiten (z. B. Person, Veranlagung). */
export function Segment<W extends string>({
  label,
  optionen,
  wert,
  onChange,
  farbe,
  fehler,
}: {
  label?: string;
  optionen: { wert: W; titel: string }[];
  wert: W;
  onChange: (w: W) => void;
  farbe?: string;
  fehler?: string;
}) {
  const f = useFarben();
  // Design Nr. 1 „Champagner & Nachtblau“: aktive Auswahl als Pille in f.auswahl (hell Nachtblau, dunkel Champagner); `farbe` wird bewusst nicht mehr verwendet
  void farbe;
  const akz = f.auswahl;
  return (
    <View style={{ gap: 4 }}>
      {label ? <T art="textFett">{label}</T> : null}
      <View style={stile.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {optionen.map((o) => {
          const aktiv = o.wert === wert;
          return (
            <Pressable
              key={o.wert}
              onPress={() => onChange(o.wert)}
              accessibilityRole="radio"
              accessibilityState={{ selected: aktiv, checked: aktiv }}
              accessibilityLabel={o.titel}
              style={[
                stile.segmentTeil,
                {
                  borderColor: aktiv ? akz : f.hairline,
                  backgroundColor: aktiv ? akz : 'transparent',
                },
              ]}
            >
              <T art="textFett" farbe={aktiv ? f.aufAuswahl : f.ink} style={{ textAlign: 'center' }}>
                {o.titel}
              </T>
            </Pressable>
          );
        })}
      </View>
      {fehler ? <T art="klein" farbe={f.seal}>{fehler}</T> : null}
    </View>
  );
}

export function Schalter({
  titel,
  wert,
  onChange,
  hinweis,
}: {
  titel: string;
  wert: boolean;
  onChange: (w: boolean) => void;
  hinweis?: string;
}) {
  const f = useFarben();
  return (
    <Pressable
      onPress={() => onChange(!wert)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: wert }}
      accessibilityLabel={titel}
      accessibilityHint={hinweis}
      style={stile.schalter}
    >
      <View style={[stile.haken, { borderColor: f.auswahl, backgroundColor: wert ? f.auswahl : 'transparent' }]}>
        {wert ? <Feather name="check" size={18} color={f.aufAuswahl} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T>{titel}</T>
        {hinweis ? <T art="klein">{hinweis}</T> : null}
      </View>
    </Pressable>
  );
}

/* ---------- Stempel und Hinweise ---------- */

/** Stempel „erfasst“ (leicht schräg, Siegelrot). */
export function Stempel() {
  const f = useFarben();
  return (
    <View
      style={[stile.stempel, { borderColor: f.seal }]}
      accessible
      accessibilityLabel="Beleg erfasst"
    >
      <T art="klein" farbe={f.seal} style={{ fontFamily: SCHRIFT.textFett, letterSpacing: 1 }}>
        ERFASST
      </T>
    </View>
  );
}

/** Pflichthinweis (CLAUDE.md, Grenzen). */
export function KeineBeratung() {
  return (
    <T art="klein" style={{ fontStyle: 'italic' }}>
      Die Steuerakte ist eine Organisationshilfe, keine Steuerberatung und keine amtliche Berechnung.
    </T>
  );
}

export function Meldung({ text, art = 'fehler' }: { text: string; art?: 'fehler' | 'info' }) {
  const f = useFarben();
  const farbe = art === 'fehler' ? f.seal : f.inkSoft;
  return (
    <View
      style={[stile.meldung, { borderColor: farbe, backgroundColor: f.paperRaised }]}
      accessibilityLiveRegion="assertive"
      accessibilityRole={art === 'fehler' ? 'alert' : undefined}
    >
      <Feather name={art === 'fehler' ? 'alert-triangle' : 'info'} size={18} color={farbe} />
      <T style={{ flex: 1 }} farbe={art === 'fehler' ? f.seal : f.ink}>
        {text}
      </T>
    </View>
  );
}

const stile = StyleSheet.create({
  knopf: {
    minHeight: TIPPFLAECHE,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knopfInhalt: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  symbolKnopf: { minWidth: TIPPFLAECHE, minHeight: TIPPFLAECHE, alignItems: 'center', justifyContent: 'center' },
  karte: { borderWidth: 0, borderRadius: 18, padding: 18, gap: 8 },
  eingabe: {
    minHeight: TIPPFLAECHE,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: SCHRIFT.text,
    fontSize: 17,
  },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segmentTeil: {
    flexGrow: 1,
    minHeight: TIPPFLAECHE,
    minWidth: TIPPFLAECHE,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderRadius: 999,
    justifyContent: 'center',
  },
  schalter: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TIPPFLAECHE, paddingVertical: 4 },
  haken: { width: 26, height: 26, borderWidth: 2, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  stempel: {
    borderWidth: 1.5,
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    transform: [{ rotate: '-6deg' }],
    alignSelf: 'flex-start',
  },
  meldung: { flexDirection: 'row', gap: 10, padding: 12, borderWidth: 1.5, borderRadius: 10, alignItems: 'flex-start' },
});
