/**
 * Liste der Buchungen eines Moduls mit Suche, Kategorie-Filter, Wischen
 * (links: Papierkorb mit „Rückgängig“, rechts: duplizieren) und Plus-Knopf.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { filtereBuchungen, hatBeleg, sortiereBuchungen, wirksamerBetragCent } from '../domain/buchungen';
import { formatDeutschesDatum } from '../domain/datum';
import { formatEuro, formatProzent, VOLLER_ANTEIL } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { kategorieAnzeige, waehlbareKategorien } from '../domain/kategorien';
import type { Buchung, Einkunftsart } from '../domain/typen';
import { ausPapierkorbHolen, inPapierkorb, ladeBuchungen } from '../db/repository';
import { useApp } from './AppZustand';
import { wischAktion } from './wischen';
import { frageBelegeMitLoeschen } from './loeschFrage';
import { Feld, Meldung, Stempel, T } from './komponenten';
import { SCHRIFT, TIPPFLAECHE, useFarben } from './theme';

export function useBuchungen(einkunftsart: Einkunftsart) {
  const { umgebung, jahr, datenStand } = useApp();
  const [liste, setListe] = useState<Buchung[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    try {
      setListe(await ladeBuchungen(umgebung.db, jahr, einkunftsart));
      setFehler(null);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    } finally {
      setGeladen(true);
    }
  }, [umgebung.db, jahr, einkunftsart]);

  useEffect(() => {
    laden();
  }, [laden, datenStand]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );
  return { liste, fehler, geladen, laden };
}

export function BuchungsListe({
  einkunftsart,
  akzentFarbe,
  kopf,
  leerText,
  objektId,
  plusParams,
  plusDeaktiviert,
}: {
  einkunftsart: Einkunftsart;
  akzentFarbe: string;
  kopf?: React.ReactNode;
  leerText: string;
  /** Nur Einträge dieses Objekts (Vermietung) */
  objektId?: string;
  /** Zusätzliche Parameter für „Neuer Eintrag“ (z. B. Objekt) */
  plusParams?: Record<string, string>;
  /** Plus-Knopf mit Hinweis statt Formular (z. B. noch kein Objekt angelegt) */
  plusDeaktiviert?: string;
}) {
  const f = useFarben();
  const { umgebung, haushalt, personFilter, jahr, datenGeaendert } = useApp();
  const { liste, fehler, geladen } = useBuchungen(einkunftsart);
  const [suche, setSuche] = useState('');
  const [kategorie, setKategorie] = useState<string | undefined>(undefined);
  const [ohneBeleg, setOhneBeleg] = useState(false);
  const routenParam = useLocalSearchParams<{ filter?: string; t?: string }>();
  // Aus der Übersicht: „ohne Beleg“ antippen öffnet den Reiter mit diesem Filter.
  useEffect(() => {
    if (routenParam.filter === 'ohneBeleg') setOhneBeleg(true);
  }, [routenParam.filter, routenParam.t]);
  const [aktionsFehler, setAktionsFehler] = useState<string | null>(null);
  const [rueckgaengig, setRueckgaengig] = useState<{ id: string; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const sichtbar = useMemo(
    () =>
      sortiereBuchungen(
        filtereBuchungen(liste, { steuerjahr: jahr, einkunftsart, person: personFilter, text: suche, kategorie }).filter(
          (b) => (!objektId || b.objektId === objektId) && (!ohneBeleg || !hatBeleg(b)),
        ),
      ),
    [liste, jahr, einkunftsart, personFilter, suche, kategorie, objektId, ohneBeleg],
  );
  const genutzteKategorien = useMemo(() => {
    const ids = new Set(liste.map((b) => b.kategorie));
    return [...waehlbareKategorien(einkunftsart, 'einnahme'), ...waehlbareKategorien(einkunftsart, 'ausgabe')].filter((k) =>
      ids.has(k.id),
    );
  }, [liste, einkunftsart]);

  const loeschen = async (b: Buchung) => {
    setAktionsFehler(null);
    const antwort = await frageBelegeMitLoeschen(b.belegAnzahl ?? 0);
    if (antwort === 'abbrechen') return;
    try {
      await inPapierkorb(umgebung, b.id, antwort === 'mitBelegen');
      datenGeaendert();
      if (timer.current) clearTimeout(timer.current);
      setRueckgaengig({ id: b.id, text: `„${b.beschreibung || b.bewirtung?.anlass || kategorieAnzeige(b.einkunftsart, b.kategorie)}“ liegt im Papierkorb.` });
      timer.current = setTimeout(() => setRueckgaengig(null), 6000);
    } catch (e) {
      setAktionsFehler(e instanceof Error ? e.message : String(e));
    }
  };

  const zurueckholen = async () => {
    if (!rueckgaengig) return;
    const id = rueckgaengig.id;
    setRueckgaengig(null);
    try {
      await ausPapierkorbHolen(umgebung, id);
      datenGeaendert();
    } catch (e) {
      setAktionsFehler(e instanceof Error ? e.message : String(e));
    }
  };

  const duplizieren = (b: Buchung) => router.push({ pathname: '/buchung', params: { einkunftsart, vorlage: b.id } });
  const bearbeiten = (b: Buchung) => router.push({ pathname: '/buchung', params: { einkunftsart, id: b.id } });

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={sichtbar}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            {kopf}
            {fehler ? <Meldung text={fehler} /> : null}
            {aktionsFehler ? <Meldung text={aktionsFehler} /> : null}
            <Feld
              label="Suchen"
              value={suche}
              onChangeText={setSuche}
              placeholder="Beschreibung, Kategorie, Ablageort"
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {liste.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                <FilterChip titel="Ohne Beleg" aktiv={ohneBeleg} onPress={() => setOhneBeleg(!ohneBeleg)} farbe={akzentFarbe} />
                {genutzteKategorien.length > 1 ? (
                  <FilterChip titel="Alle Kategorien" aktiv={!kategorie} onPress={() => setKategorie(undefined)} farbe={akzentFarbe} />
                ) : null}
                {(genutzteKategorien.length > 1 ? genutzteKategorien : []).map((k) => (
                  <FilterChip
                    key={k.id}
                    titel={k.anzeige}
                    aktiv={kategorie === k.id}
                    onPress={() => setKategorie(kategorie === k.id ? undefined : k.id)}
                    farbe={akzentFarbe}
                  />
                ))}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T art="klein">
                {sichtbar.length} {sichtbar.length === 1 ? 'Eintrag' : 'Einträge'} · Wischen: links löschen, rechts duplizieren
              </T>
              <Pressable
                onPress={() => router.push('/papierkorb')}
                accessibilityRole="button"
                accessibilityLabel="Papierkorb öffnen"
                style={{ minHeight: TIPPFLAECHE, justifyContent: 'center', paddingLeft: 8 }}
              >
                <Feather name="trash-2" size={20} color={f.inkSoft} />
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          geladen ? (
            <View style={{ paddingVertical: 32, alignItems: 'center' }}>
              <T art="klein" style={{ textAlign: 'center' }}>
                {suche || kategorie || ohneBeleg ? 'Keine Einträge passen zur Suche oder zum Filter.' : leerText}
              </T>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Zeile
            b={item}
            personText={haushalt && haushalt.personen.length > 1 ? personName(haushalt, item.person) : undefined}
            onPress={() => bearbeiten(item)}
            onLoeschen={() => loeschen(item)}
            onDuplizieren={() => duplizieren(item)}
          />
        )}
      />

      {rueckgaengig ? (
        <View style={[stile.snackbar, { backgroundColor: f.ink }]} accessibilityLiveRegion="polite">
          <T farbe={f.paper} style={{ flex: 1 }}>
            {rueckgaengig.text}
          </T>
          <Pressable
            onPress={zurueckholen}
            accessibilityRole="button"
            accessibilityLabel="Rückgängig"
            style={{ minHeight: TIPPFLAECHE, justifyContent: 'center', paddingHorizontal: 8 }}
          >
            <T art="textFett" farbe={f.paper}>
              Rückgängig
            </T>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        onPress={() => {
          if (plusDeaktiviert) {
            setAktionsFehler(plusDeaktiviert);
            return;
          }
          router.push({ pathname: '/buchung', params: { einkunftsart, ...plusParams } });
        }}
        accessibilityRole="button"
        accessibilityLabel={`${einkunftsart === 'arbeitnehmer' ? 'Werbungskosten' : einkunftsart === 'privat' ? 'Ausgabe' : 'Einnahme / Ausgabe'}: neuen Eintrag anlegen`}
        style={({ pressed }) => [stile.plus, { backgroundColor: akzentFarbe, opacity: pressed ? 0.8 : 1 }]}
      >
        <Feather name="plus" size={26} color={f.aufAkzent} />
        <T art="textFett" farbe={f.aufAkzent}>
          {einkunftsart === 'arbeitnehmer' ? 'Werbungskosten' : einkunftsart === 'privat' ? 'Ausgabe' : 'Einnahme / Ausgabe'}
        </T>
      </Pressable>
    </View>
  );
}

function FilterChip({ titel, aktiv, onPress, farbe }: { titel: string; aktiv: boolean; onPress: () => void; farbe: string }) {
  const f = useFarben();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: aktiv }}
      accessibilityLabel={`Filter ${titel}`}
      style={[
        stile.chip,
        { borderColor: aktiv ? farbe : f.hairline, backgroundColor: aktiv ? farbe : 'transparent' },
      ]}
    >
      <T art="klein" farbe={aktiv ? f.aufAkzent : f.ink} numberOfLines={1}>
        {titel}
      </T>
    </Pressable>
  );
}

function Zeile({
  b,
  personText,
  onPress,
  onLoeschen,
  onDuplizieren,
}: {
  b: Buchung;
  personText?: string;
  onPress: () => void;
  onLoeschen: () => void;
  onDuplizieren: () => void;
}) {
  const f = useFarben();
  const ref = useRef<SwipeableMethods>(null);
  const betrag = wirksamerBetragCent(b);
  const einnahme = b.typ === 'einnahme';
  const kat = kategorieAnzeige(b.einkunftsart, b.kategorie);
  const anteilText = b.anteilProzent !== VOLLER_ANTEIL ? ` · ${formatProzent(b.anteilProzent)} von ${formatEuro(b.betragCent)}` : '';
  const jahrAbweichend = Number(b.datum.slice(0, 4)) !== b.steuerjahr;
  const belegAnsehen = () => router.push({ pathname: '/beleg-ansicht', params: { buchung: b.id } });
  const beschriftung = `${einnahme ? 'Einnahme' : 'Ausgabe'}, ${kat}, ${b.beschreibung || b.bewirtung?.anlass || 'ohne Beschreibung'}, ${formatEuro(betrag)}, ${formatDeutschesDatum(b.datum)}${
    personText ? `, ${personText}` : ''
  }${b.serieId ? ', wiederkehrend' : ''}`;

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={2}
      leftThreshold={80}
      rightThreshold={80}
      renderLeftActions={() => (
        <View style={[stile.aktion, { backgroundColor: f.forest, alignItems: 'flex-start' }]}>
          <Feather name="copy" size={22} color="#fff" />
          <T art="textFett" farbe="#fff">Duplizieren</T>
        </View>
      )}
      renderRightActions={() => (
        <View style={[stile.aktion, { backgroundColor: f.seal, alignItems: 'flex-end' }]}>
          <Feather name="trash-2" size={22} color="#fff" />
          <T art="textFett" farbe="#fff">Löschen</T>
        </View>
      )}
      onSwipeableOpen={(richtung) => {
        ref.current?.close();
        if (wischAktion(richtung) === 'duplizieren') onDuplizieren();
        else onLoeschen();
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={beschriftung}
        accessibilityHint="Öffnet den Eintrag zum Bearbeiten"
        accessibilityActions={[
          { name: 'activate' },
          { name: 'duplizieren', label: 'Duplizieren' },
          { name: 'loeschen', label: 'In den Papierkorb' },
          ...(hatBeleg(b) ? [{ name: 'beleg', label: 'Beleg ansehen' }] : []),
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'beleg') belegAnsehen();
          else if (e.nativeEvent.actionName === 'duplizieren') onDuplizieren();
          else if (e.nativeEvent.actionName === 'loeschen') onLoeschen();
          else onPress();
        }}
        style={({ pressed }) => [
          stile.zeile,
          { backgroundColor: f.paperRaised, borderColor: f.hairline, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <T art="textFett" numberOfLines={2}>
            {b.beschreibung || b.bewirtung?.anlass || kat}
          </T>
          <T art="klein">
            {formatDeutschesDatum(b.datum)} · {kat}
            {personText ? ` · ${personText}` : ''}
            {anteilText}
            {jahrAbweichend ? ` · zählt für ${b.steuerjahr}` : ''}
            {b.zuFreibetrag ? ` · zu ${b.zuFreibetrag === 'uebungsleiter' ? 'Übungsleiter' : 'Ehrenamt'}` : ''}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <T art="zahl" farbe={einnahme || betrag < 0 ? f.forest : f.ink} style={{ fontFamily: SCHRIFT.zahl }}>
            {einnahme ? '+ ' : ''}
            {formatEuro(betrag)}
          </T>
          {b.serieId ? <Feather name="repeat" size={14} color={f.inkSoft} accessibilityElementsHidden importantForAccessibility="no" /> : null}
          {hatBeleg(b) ? (
            <Pressable
              onPress={belegAnsehen}
              accessibilityRole="button"
              accessibilityLabel="Beleg erfasst, Beleg ansehen"
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minHeight: TIPPFLAECHE, minWidth: TIPPFLAECHE })}
            >
              <Feather name="eye" size={14} color={f.seal} accessibilityElementsHidden importantForAccessibility="no" />
              <Stempel />
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const stile = StyleSheet.create({
  zeile: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    minHeight: TIPPFLAECHE,
  },
  aktion: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 10, gap: 4 },
  chip: { minHeight: TIPPFLAECHE, paddingHorizontal: 12, borderWidth: 1.5, borderRadius: 22, justifyContent: 'center', maxWidth: 220 },
  plus: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    minHeight: 60,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 30,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  snackbar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    borderRadius: 10,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
