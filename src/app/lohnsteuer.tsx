/**
 * Lohnsteuerbescheinigung abtippen (SPEC 5.1): Zeilen in der Reihenfolge des
 * amtlichen Ausdrucks, die häufigen Zeilen oben, die übrigen aufklappbar.
 */
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import { lstbHatFehler, pruefeLstb, zeilenFuerJahr, type LstbFehler } from '../domain/lohnsteuer';
import type { Lohnsteuerbescheinigung, PersonId } from '../domain/typen';
import { ladeLohnsteuerbescheinigungen, loescheLohnsteuerbescheinigung, speichereLohnsteuerbescheinigung } from '../db/lohnsteuer';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { Feld, Karte, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';

interface Entwurf {
  person: PersonId;
  jahr: number;
  arbeitgeber: string;
  zeilen: Record<string, string>;
}

export default function LohnsteuerSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer').flaeche;
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const { umgebung, haushalt, jahr, personFilter, datenGeaendert } = useApp();
  const [e, setE] = useState<Entwurf | null>(null);
  const [fehler, setFehler] = useState<LstbFehler & { formular?: string }>({});
  const [alleZeilen, setAlleZeilen] = useState(false);
  const [speichert, setSpeichert] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: id ? 'Bescheinigung bearbeiten' : 'Lohnsteuerbescheinigung' });
  }, [navigation, id]);

  useEffect(() => {
    (async () => {
      try {
        if (!id) {
          setE({ person: personFilter === 'B' ? 'B' : 'A', jahr, arbeitgeber: '', zeilen: {} });
          return;
        }
        const l = (await ladeLohnsteuerbescheinigungen(umgebung.db)).find((x) => x.id === id);
        if (!l) throw new Error('Die Bescheinigung wurde nicht gefunden.');
        const zeilen: Record<string, string> = {};
        for (const [nr, cent] of Object.entries(l.zeilen)) zeilen[nr] = centZuEingabe(cent);
        setE({ person: l.person, jahr: l.jahr, arbeitgeber: l.arbeitgeber, zeilen });
        // Sind seltene Zeilen belegt, gleich alle zeigen.
        if (zeilenFuerJahr(l.jahr).some((z) => !z.wichtig && l.zeilen[z.nr])) setAlleZeilen(true);
      } catch (err) {
        setFehler({ formular: fehlerText(err) });
      }
    })();
    // nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zeilen = useMemo(() => (e ? zeilenFuerJahr(e.jahr) : []), [e]);
  if (!haushalt) return null;
  if (!e) {
    return <View style={{ flex: 1, padding: 16, backgroundColor: f.paper }}>{fehler.formular ? <Meldung text={fehler.formular} /> : null}</View>;
  }
  const setze = (t: Partial<Entwurf>) => setE((alt) => (alt ? { ...alt, ...t } : alt));

  const speichern = async () => {
    setFehler({});
    const cent: Record<string, number> = {};
    const lokal: Record<string, string> = {};
    const erlaubt = new Set(zeilen.map((z) => z.nr));
    for (const [nr, text] of Object.entries(e.zeilen)) {
      if (!text.trim()) continue;
      if (!erlaubt.has(nr)) {
        lokal[nr] = `Zeile ${nr} gibt es ${e.jahr} nicht. Bitte leeren.`;
        continue;
      }
      const w = parseEuroEingabe(text);
      if (w === null) lokal[nr] = 'Bitte einen Betrag eingeben, z. B. 45.000,00.';
      else cent[nr] = w;
    }
    if (Object.keys(lokal).length) {
      setFehler({ zeilen: lokal });
      if (Object.keys(lokal).some((nr) => !zeilen.find((z) => z.nr === nr)?.wichtig)) setAlleZeilen(true);
      return;
    }
    const l: Omit<Lohnsteuerbescheinigung, 'id'> = { person: e.person, jahr: e.jahr, arbeitgeber: e.arbeitgeber, zeilen: cent };
    const p = pruefeLstb(l, haushalt);
    if (lstbHatFehler(p)) {
      setFehler(p);
      return;
    }
    setSpeichert(true);
    try {
      await speichereLohnsteuerbescheinigung(umgebung, l, haushalt, id);
      datenGeaendert();
      router.back();
    } catch (err) {
      setFehler({ formular: fehlerText(err) });
      setSpeichert(false);
    }
  };

  const loeschenWirklich = async () => {
    if (!id) return;
    setSpeichert(true);
    try {
      await loescheLohnsteuerbescheinigung(umgebung.db, id);
      datenGeaendert();
      router.back();
    } catch (err) {
      setFehler({ formular: fehlerText(err) });
      setSpeichert(false);
    }
  };
  const loeschen = () => {
    const frage = `Bescheinigung von ${e.arbeitgeber || 'diesem Arbeitgeber'} löschen?`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(frage)) loeschenWirklich();
      return;
    }
    Alert.alert(frage, 'Das lässt sich nicht rückgängig machen.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: loeschenWirklich },
    ]);
  };

  const sichtbar = zeilen.filter((z) => alleZeilen || z.wichtig);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {fehler.formular ? <Meldung text={fehler.formular} /> : null}
        {fehler.allgemein ? <Meldung text={fehler.allgemein} /> : null}
        {haushalt.personen.length > 1 ? (
          <Segment
            label="Person"
            optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: personName(haushalt, p.id) }))}
            wert={e.person}
            onChange={(p) => setze({ person: p })}
            farbe={farbe}
            fehler={fehler.person}
          />
        ) : null}
        <Segment
          label="Jahr"
          optionen={UNTERSTUETZTE_JAHRE.map((j) => ({ wert: String(j), titel: String(j) }))}
          wert={String(e.jahr)}
          onChange={(j) => setze({ jahr: Number(j) })}
          farbe={farbe}
          fehler={fehler.jahr}
        />
        <Feld label="Arbeitgeber" value={e.arbeitgeber} onChangeText={(t) => setze({ arbeitgeber: t })} maxLength={80} fehler={fehler.arbeitgeber} placeholder="Name laut Bescheinigung" />
        <T art="klein">Beträge in Euro, so wie sie auf der Bescheinigung stehen. Leere Zeilen einfach frei lassen.</T>
        {sichtbar.map((z) => (
          <Feld
            key={z.nr}
            label={`Zeile ${z.nr}: ${z.text}`}
            value={e.zeilen[z.nr] ?? ''}
            onChangeText={(t) => setze({ zeilen: { ...e.zeilen, [z.nr]: t } })}
            keyboardType="decimal-pad"
            placeholder="0,00"
            fehler={fehler.zeilen?.[z.nr]}
          />
        ))}
        {Object.entries(fehler.zeilen ?? {})
          .filter(([nr]) => !zeilen.some((z) => z.nr === nr))
          .map(([nr, t]) => (
            <Meldung key={nr} text={t} />
          ))}
        <Schalter titel="Alle Zeilen zeigen" wert={alleZeilen} onChange={setAlleZeilen} hinweis="Versorgungsbezüge, Abfindungen, steuerfreier Arbeitslohn und Weiteres." />
        {e.zeilen['3'] ? <T art="klein">Bruttoarbeitslohn: {formatEuro(parseEuroEingabe(e.zeilen['3']) ?? 0)}</T> : null}
        <Karte>
          <T art="klein">
            Die Zeilen 17 und 18 (Fahrtkostenzuschüsse, Jobticket) mindern später automatisch die Pendlerpauschale, Zeile 20
            die Reisekosten und Zeile 21 die doppelte Haushaltsführung. Das automatische Auslesen von Fotos oder PDF kommt in
            einer späteren Phase.
          </T>
        </Karte>
        <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} farbe={farbe} />
        <Knopf titel="Abbrechen" art="leise" onPress={() => router.back()} deaktiviert={speichert} />
        {id ? <Knopf titel="Bescheinigung löschen" art="sekundaer" farbe={f.seal} symbol="trash-2" onPress={loeschen} deaktiviert={speichert} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
