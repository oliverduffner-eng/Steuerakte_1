/**
 * Objekt anlegen oder bearbeiten (Vermietung): Name, Art, Eigentumsanteile,
 * vermieteter Anteil, Kaufdaten (für die AfA ab Phase 4), Notiz, Archiv.
 */
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { centZuEingabe, formatProzent, parseEuroEingabe, parseProzentEingabe, VOLLER_ANTEIL } from '../domain/geld';
import { eigentumAbJahr } from '../domain/buchungen';
import type { Eigentumsanteil, Objekt, PersonId } from '../domain/typen';
import { objektHatFehler, pruefeObjekt, type ObjektFehler } from '../domain/vuv';
import { erzeugeAfa } from '../db/anlagen';
import { fehltFuerAfa } from '../domain/rechner';
import { ladeObjekte, loescheObjekt, speichereObjekt } from '../db/objekte';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { DatumFeld } from '../ui/DatumFeld';
import { AfaRechenweg, GebaeudeanteilHilfe } from '../ui/GebaeudeanteilHilfe';
import { Feld, Karte, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';

const prozent = (h: number) => formatProzent(h).replace(' %', '');

interface Entwurf {
  name: string;
  art: Objekt['art'];
  anteile: Partial<Record<PersonId, string>>; // leer = kein Eigentum
  vermietet: string;
  kaufdatum: string;
  verkauftAm: string;
  baujahr: string;
  kaufpreis: string;
  nebenkosten: string;
  gebaeudeanteil: string;
  quelle: NonNullable<Objekt['gebaeudeanteilQuelle']> | '';
  notiz: string;
  archiviert: boolean;
}

export default function ObjektSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'vuv').flaeche;
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const { umgebung, haushalt, datenGeaendert, jahr } = useApp();
  const [e, setE] = useState<Entwurf | null>(null);
  const [fehler, setFehler] = useState<ObjektFehler & { formular?: string }>({});
  const [speichert, setSpeichert] = useState(false);
  const [kaufOffen, setKaufOffen] = useState(false);
  const [altesEigentum, setAltesEigentum] = useState<string>('');
  // Gespeicherter Stand (für frühere Eigentumsanteile, die beim Speichern erhalten bleiben müssen)
  const [altesObjekt, setAltesObjekt] = useState<Objekt | null>(null);
  const [abJahrFrage, setAbJahrFrage] = useState<Omit<Objekt, 'id'> | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: id ? 'Objekt bearbeiten' : 'Neues Objekt' });
  }, [navigation, id]);

  useEffect(() => {
    (async () => {
      try {
        if (!id) {
          const einzig = haushalt?.personen.length === 1;
          setE({
            name: '', art: 'wohnung', anteile: einzig ? { A: '100' } : { A: '50', B: '50' }, vermietet: '100', kaufdatum: '', verkauftAm: '', baujahr: '',
            kaufpreis: '', nebenkosten: '', gebaeudeanteil: '', quelle: '', notiz: '', archiviert: false,
          });
          return;
        }
        const o = (await ladeObjekte(umgebung.db, true)).find((x) => x.id === id);
        if (!o) throw new Error('Das Objekt wurde nicht gefunden.');
        setAltesEigentum(JSON.stringify(o.eigentum));
        setAltesObjekt(o);
        const anteile: Entwurf['anteile'] = {};
        for (const x of o.eigentum) anteile[x.person] = prozent(x.anteilProzent);
        setE({
          name: o.name,
          art: o.art,
          anteile,
          vermietet: prozent(o.vermieteterAnteilProzent),
          kaufdatum: o.kaufdatum ? formatDeutschesDatum(o.kaufdatum) : '',
          verkauftAm: o.verkauftAm ? formatDeutschesDatum(o.verkauftAm) : '',
          baujahr: o.fertigstellungsjahr ? String(o.fertigstellungsjahr) : '',
          kaufpreis: o.kaufpreisCent !== undefined ? centZuEingabe(o.kaufpreisCent) : '',
          nebenkosten: o.anschaffungsnebenkostenCent !== undefined ? centZuEingabe(o.anschaffungsnebenkostenCent) : '',
          gebaeudeanteil: o.gebaeudeanteilProzent !== undefined ? prozent(o.gebaeudeanteilProzent) : '',
          quelle: o.gebaeudeanteilQuelle ?? '',
          notiz: o.notiz,
          archiviert: o.archiviert,
        });
        setKaufOffen(Boolean(o.kaufdatum || o.kaufpreisCent));
      } catch (err) {
        setFehler({ formular: fehlerText(err) });
      }
    })();
  }, [id, umgebung.db, haushalt]);

  if (!haushalt) return null;
  if (!e) {
    return (
      <View style={{ flex: 1, padding: 16, backgroundColor: f.paper }}>
        {fehler.formular ? <Meldung text={fehler.formular} /> : null}
      </View>
    );
  }
  const setze = (t: Partial<Entwurf>) => setE((alt) => (alt ? { ...alt, ...t } : alt));
  const aktuellesJahr = new Date().getFullYear();

  // Vorschau für Rechenweg und AfA-Plan: nur wenn alle Kaufdaten lesbar sind, ohne Fehlermeldungen
  const vorschau: Omit<Objekt, 'id'> | null = (() => {
    const kaufdatum = parseDeutschesDatum(e.kaufdatum.trim());
    const verkauftAm = e.verkauftAm.trim() ? parseDeutschesDatum(e.verkauftAm.trim()) : undefined;
    const baujahr = Number(e.baujahr.trim());
    const kaufpreis = parseEuroEingabe(e.kaufpreis.trim());
    const nebenkosten = e.nebenkosten.trim() ? parseEuroEingabe(e.nebenkosten.trim()) : 0;
    const gebaeude = parseProzentEingabe(e.gebaeudeanteil.trim());
    if (!kaufdatum || verkauftAm === null || !Number.isInteger(baujahr) || baujahr < 1000 || !kaufpreis || nebenkosten === null || !gebaeude) return null;
    return {
      name: e.name, art: e.art, eigentum: [], vermieteterAnteilProzent: VOLLER_ANTEIL, kaufdatum, verkauftAm: verkauftAm ?? undefined,
      fertigstellungsjahr: baujahr, kaufpreisCent: kaufpreis, anschaffungsnebenkostenCent: nebenkosten, gebaeudeanteilProzent: gebaeude,
      notiz: '', archiviert: false,
    };
  })();

  const objektAus = (): Omit<Objekt, 'id'> | null => {
    const lokal: typeof fehler = {};
    const eigentum: Eigentumsanteil[] = [];
    for (const p of haushalt.personen) {
      const t = (e.anteile[p.id] ?? '').trim();
      if (!t || t === '0') continue;
      const w = parseProzentEingabe(t);
      if (w === null) lokal.eigentum = 'Anteile bitte als Zahl zwischen 0,01 und 100 eingeben.';
      else eigentum.push({ person: p.id, anteilProzent: w });
    }
    const vermietet = parseProzentEingabe(e.vermietet);
    if (vermietet === null) lokal.vermieteterAnteil = 'Bitte einen Anteil zwischen 0,01 und 100 eingeben.';
    const kaufdatum = e.kaufdatum.trim() ? parseDeutschesDatum(e.kaufdatum) : undefined;
    if (kaufdatum === null) lokal.kauf = 'Kaufdatum bitte als TT.MM.JJJJ eingeben.';
    const verkauftAm = e.verkauftAm.trim() ? parseDeutschesDatum(e.verkauftAm) : undefined;
    if (verkauftAm === null) lokal.kauf = 'Verkaufsdatum bitte als TT.MM.JJJJ eingeben.';
    const baujahr = e.baujahr.trim() ? Number(e.baujahr.trim()) : undefined;
    if (baujahr !== undefined && !Number.isInteger(baujahr)) lokal.kauf = 'Baujahr bitte als Jahreszahl eingeben.';
    const kaufpreis = e.kaufpreis.trim() ? parseEuroEingabe(e.kaufpreis) : undefined;
    const nebenkosten = e.nebenkosten.trim() ? parseEuroEingabe(e.nebenkosten) : undefined;
    if (kaufpreis === null || nebenkosten === null) lokal.kauf = 'Beträge bitte als Zahl eingeben, z. B. 250.000,00.';
    const gebaeude = e.gebaeudeanteil.trim() ? parseProzentEingabe(e.gebaeudeanteil) : undefined;
    if (gebaeude === null) lokal.kauf = 'Gebäudeanteil bitte zwischen 0,01 und 100 eingeben.';
    if (objektHatFehler(lokal)) {
      setFehler(lokal);
      return null;
    }
    const o: Omit<Objekt, 'id'> = {
      name: e.name,
      art: e.art,
      eigentum,
      vermieteterAnteilProzent: vermietet!,
      kaufdatum: kaufdatum ?? undefined,
      fertigstellungsjahr: baujahr,
      kaufpreisCent: kaufpreis ?? undefined,
      anschaffungsnebenkostenCent: nebenkosten ?? undefined,
      gebaeudeanteilProzent: gebaeude ?? undefined,
      gebaeudeanteilQuelle: gebaeude ? e.quelle || 'kaufvertrag' : undefined,
      verkauftAm: verkauftAm ?? undefined,
      eigentumFrueher: altesObjekt?.eigentumFrueher ?? [],
      notiz: e.notiz,
      archiviert: e.archiviert,
    };
    const p = pruefeObjekt(o, haushalt, aktuellesJahr);
    if (objektHatFehler(p)) {
      setFehler(p);
      return null;
    }
    return o;
  };

  const speichern = () => {
    setFehler({});
    const o = objektAus();
    if (!o) return;
    if (id && altesObjekt && JSON.stringify(o.eigentum) !== altesEigentum) {
      // Anteile geändert: ab welchem Jahr? (E-32, Olis Entscheidung 21.12.2026)
      setAbJahrFrage(o);
      return;
    }
    speichernWirklich(o);
  };

  const mitAbJahr = (abJahr: number | null) => {
    setAbJahrFrage(null);
    // aktuellen Formularstand nehmen, damit spätere Eingaben nicht verloren gehen
    const o = objektAus();
    if (!o || !altesObjekt) return;
    if (JSON.stringify(o.eigentum) === altesEigentum) {
      speichernWirklich(o); // Anteile inzwischen zurückgesetzt: frühere Zeiträume unverändert lassen
      return;
    }
    speichernWirklich({ ...o, eigentumFrueher: eigentumAbJahr(altesObjekt, abJahr) });
  };

  const speichernWirklich = async (o: Omit<Objekt, 'id'>) => {
    setSpeichert(true);
    try {
      await speichereObjekt(umgebung, o, haushalt, aktuellesJahr, id);
      datenGeaendert();
    } catch (err) {
      setFehler({ formular: fehlerText(err) });
      setSpeichert(false);
      return;
    }
    try {
      // Bereits erzeugte AfA-Jahre an geänderte Kaufdaten anpassen (E-49)
      const r = await erzeugeAfa(umgebung, undefined, 'gebaeude');
      datenGeaendert();
      if (r.geaendert > 0) {
        Alert.alert(
          'AfA angepasst',
          fehltFuerAfa({ ...o, id: id ?? '' })
            ? 'Für die Gebäude-AfA fehlen Kaufdaten. Vorhandene AfA-Einträge dieses Objekts liegen jetzt im Papierkorb. Mit vollständigen Kaufdaten entstehen sie über „AfA erzeugen“ wieder.'
            : 'Die vorhandenen AfA-Einträge wurden an die neuen Daten angepasst.',
        );
      }
    } catch (err) {
      // Das Objekt ist gespeichert; nur die AfA-Anpassung fehlt. Nicht erneut speichern lassen (sonst doppelt).
      Alert.alert('AfA nicht angepasst', `Das Objekt ist gespeichert, aber die AfA-Einträge konnten nicht angepasst werden: ${fehlerText(err)} Bitte im Rechner auf „AfA erzeugen“ tippen.`);
    }
    router.back();
  };

  const loeschenWirklich = async () => {
    if (!id) return;
    setSpeichert(true);
    try {
      await loescheObjekt(umgebung.db, id);
      datenGeaendert();
      router.back();
    } catch (err) {
      setFehler({ formular: fehlerText(err) });
      setSpeichert(false);
    }
  };
  const loeschen = () => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('Objekt löschen?')) loeschenWirklich();
      return;
    }
    Alert.alert('Objekt löschen?', 'Das geht nur, wenn keine Einträge daran hängen.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: loeschenWirklich },
    ]);
  };

  const summe = haushalt.personen.reduce((s, p) => s + (parseProzentEingabe(e.anteile[p.id] ?? '') ?? 0), 0);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {fehler.formular ? <Meldung text={fehler.formular} /> : null}
        <Feld label="Name" value={e.name} onChangeText={(t) => setze({ name: t })} placeholder="z. B. Wohnung Musterstraße 1" maxLength={60} fehler={fehler.name} />
        <Segment
          label="Art"
          optionen={[
            { wert: 'wohnung' as const, titel: 'Wohnung' },
            { wert: 'haus' as const, titel: 'Haus' },
            { wert: 'sonstiges' as const, titel: 'Sonstiges' },
          ]}
          wert={e.art}
          onChange={(a) => setze({ art: a })}
          farbe={farbe}
        />

        <Karte>
          <T art="textFett">Wem gehört das Objekt?</T>
          {haushalt.personen.map((p) => (
            <Feld
              key={p.id}
              label={`Anteil ${p.name} in % (0 = kein Eigentum)`}
              value={e.anteile[p.id] ?? ''}
              onChangeText={(t) => setze({ anteile: { ...e.anteile, [p.id]: t } })}
              keyboardType="decimal-pad"
            />
          ))}
          <T art="klein">
            {summe < VOLLER_ANTEIL && summe > 0
              ? `Zusammen ${formatProzent(summe)}. Der Rest (${formatProzent(VOLLER_ANTEIL - summe)}) gehört Personen außerhalb der Akte; ihr Anteil wird nicht mitgerechnet.`
              : 'Beträge erfasst du immer für das ganze Objekt. Die App verteilt das Ergebnis nach diesen Anteilen.'}
          </T>
          {fehler.eigentum ? <T art="klein" farbe={f.seal}>{fehler.eigentum}</T> : null}
          {(altesObjekt?.eigentumFrueher ?? []).map((z, i, alle) => (
            <T key={z.bisJahr} art="klein">
              {i === 0 ? 'Frühere Anteile: ' : ''}bis {z.bisJahr}{' '}
              {z.eigentum.map((x) => `${haushalt.personen.find((p) => p.id === x.person)?.name ?? x.person} ${formatProzent(x.anteilProzent)}`).join(', ')}
              {i === alle.length - 1 ? `; die Anteile oben gelten ab ${z.bisJahr + 1}.` : ''}
            </T>
          ))}
        </Karte>

        <Feld
          label="Vermieteter Anteil in %"
          value={e.vermietet}
          onChangeText={(t) => setze({ vermietet: t })}
          keyboardType="decimal-pad"
          fehler={fehler.vermieteterAnteil}
          hinweis="100 %, wenn alles vermietet ist. Wohnst du selbst mit im Haus, z. B. nach Wohnfläche: 80 m² vermietet von 160 m² = 50 %. Wird bei neuen Ausgaben als Anteil vorgeschlagen."
        />

        <Schalter titel="Kaufdaten erfassen (für die Abschreibung)" wert={kaufOffen} onChange={setKaufOffen} hinweis="Die App berechnet daraus die AfA (Abschreibung)." />
        {kaufOffen ? (
          <Karte>
            <DatumFeld label="Kaufdatum (Übergang Nutzen und Lasten)" value={e.kaufdatum} onChange={(t) => setze({ kaufdatum: t })} farbe={farbe} />
            <Feld label="Baujahr (Fertigstellung)" value={e.baujahr} onChangeText={(t) => setze({ baujahr: t })} keyboardType="number-pad" placeholder="z. B. 1995" />
            <Feld label="Kaufpreis in Euro" value={e.kaufpreis} onChangeText={(t) => setze({ kaufpreis: t })} keyboardType="decimal-pad" />
            <Feld label="Anschaffungsnebenkosten in Euro" value={e.nebenkosten} onChangeText={(t) => setze({ nebenkosten: t })} keyboardType="decimal-pad" hinweis="Grunderwerbsteuer, Notar und Grundbuch für den Kauf, Makler." />
            <Feld label="Gebäudeanteil in %" value={e.gebaeudeanteil} onChangeText={(t) => setze({ gebaeudeanteil: t })} keyboardType="decimal-pad" hinweis="Nur das Gebäude wird abgeschrieben, nicht der Grund und Boden." />
            <Segment
              label="Woher stammt der Gebäudeanteil?"
              optionen={[
                { wert: 'kaufvertrag' as const, titel: 'Kaufvertrag' },
                { wert: 'bmf_arbeitshilfe' as const, titel: 'BMF-Arbeitshilfe' },
                { wert: 'gutachten' as const, titel: 'Gutachten' },
              ]}
              wert={(e.quelle || 'kaufvertrag') as NonNullable<Objekt['gebaeudeanteilQuelle']>}
              onChange={(q) => setze({ quelle: q })}
              farbe={farbe}
            />
            <GebaeudeanteilHilfe
              key={e.quelle || 'kaufvertrag'}
              quelle={(e.quelle || 'kaufvertrag') as NonNullable<Objekt['gebaeudeanteilQuelle']>}
              kaufpreis={e.kaufpreis}
              farbe={farbe}
              onUebernehmen={(t) => setze({ gebaeudeanteil: t })}
            />
            <DatumFeld
              label="Verkauft am (optional)"
              value={e.verkauftAm}
              onChange={(t) => setze({ verkauftAm: t })}
              farbe={farbe}
              hinweis="Übergang von Nutzen und Lasten. Die AfA endet im Verkaufsmonat (anteilig), spätere AfA-Einträge wandern in den Papierkorb."
            />
            {fehler.kauf ? <T art="klein" farbe={f.seal}>{fehler.kauf}</T> : null}
          </Karte>
        ) : fehler.kauf ? (
          <Meldung text={fehler.kauf} />
        ) : null}
        {kaufOffen && vorschau ? (
          <Karte akzentFarbe={farbe}>
            <AfaRechenweg objekt={vorschau} jahr={jahr} farbe={farbe} />
          </Karte>
        ) : null}

        <Feld label="Notiz" value={e.notiz} onChangeText={(t) => setze({ notiz: t })} multiline maxLength={500} />
        {id ? (
          <Schalter titel="Archiviert (z. B. verkauft)" wert={e.archiviert} onChange={(w) => setze({ archiviert: w })} hinweis="Archivierte Objekte erscheinen nur noch in Jahren mit Einträgen. Bei Verkauf bitte unter Kaufdaten das Verkaufsdatum eintragen (AfA bis zum Verkaufsmonat)." />
        ) : null}

        {abJahrFrage ? (
          <Karte akzentFarbe={farbe}>
            <T art="textFett" accessibilityRole="header">
              Ab wann gelten die neuen Anteile?
            </T>
            <T art="klein">Zum Beispiel nach einer Schenkung oder Heirat. Die früheren Anteile bleiben für die Jahre davor erhalten. Später gespeicherte Anteilswechsel werden durch die neuen Anteile ersetzt.</T>
            <Knopf titel={`Ab ${jahr}`} symbol="calendar" onPress={() => mitAbJahr(jahr)} farbe={farbe} />
            <Knopf titel="Für alle Jahre (Tippfehler korrigiert)" art="sekundaer" onPress={() => mitAbJahr(null)} farbe={farbe} />
            <Knopf titel="Abbrechen" art="leise" onPress={() => setAbJahrFrage(null)} />
            <T art="klein">Ein anderes Jahr: abbrechen, im Reiter Vermietung oben das Jahr wählen und erneut speichern.</T>
          </Karte>
        ) : null}
        <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} deaktiviert={!!abJahrFrage} farbe={farbe} />
        <Knopf titel="Abbrechen" art="leise" onPress={() => router.back()} deaktiviert={speichert} />
        {id ? <Knopf titel="Objekt löschen" art="sekundaer" farbe={f.seal} symbol="trash-2" onPress={loeschen} deaktiviert={speichert} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
