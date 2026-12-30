/**
 * Schnellerfassung „Beleg im Mittelpunkt“ (Oli 23.12.2026): Foto → Betrag, Datum, Bereich, Kategorie → fertig.
 * Alles Weitere (Anteil ändern, Kind, Wiederholung, Rechenhilfen) über „Mehr Details“ im vollen Formular.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useNavigation } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import type { Beleg } from '../domain/belege';
import { formatDeutschesDatum, heuteIso, parseDeutschesDatum, steuerjahrAusDatum } from '../domain/datum';
import { formatEuro, parseEuroEingabe } from '../domain/geld';
import { personName } from '../domain/haushalt';
import { istUnterstuetztesJahr } from '../domain/jahreswerte';
import { kategorieFinden, waehlbareKategorien } from '../domain/kategorien';
import { schnellEingabe } from '../domain/schnell';
import type { Bewirtung, Einkunftsart, Objekt, Typ, Zuordnung } from '../domain/typen';
import { ladeObjekte } from '../db/objekte';
import { legeBuchungAn, speichereEinstellung } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { BelegLeiste } from '../ui/Belege';
import { BewirtungFelder, LEERE_BEWIRTUNG } from '../ui/BewirtungFelder';
import { fehlerText } from '../ui/daten';
import { DatumFeld } from '../ui/DatumFeld';
import { BetonteUeberschrift, Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { akzent, TIPPFLAECHE, useFarben } from '../ui/theme';

const BEREICHE: { id: Einkunftsart; titel: string }[] = [
  { id: 'arbeitnehmer', titel: 'Arbeit' },
  { id: 'vuv', titel: 'Vermietung' },
  { id: 'par18', titel: 'Nebentätigkeit' },
  { id: 'privat', titel: 'Privat' },
];
const KURZLISTE = 8;

export default function SchnellSeite() {
  const f = useFarben();
  const navigation = useNavigation();
  const { umgebung, haushalt, einstellungen, jahr, personFilter, datenGeaendert, neuLaden } = useApp();
  const bereiche = BEREICHE.filter((b) => einstellungen.aktiveModule.includes(b.id));
  const [ea, setEa] = useState<Einkunftsart>(bereiche[0]?.id ?? 'arbeitnehmer');
  const [typ, setTyp] = useState<Typ>('ausgabe');
  const [kategorie, setKategorie] = useState(() => {
    // Gemerkte Kategorie nur vorbelegen, wenn sie zur Ausgabe passt (z. B. nicht „Miete“ als Ausgabe)
    const start = bereiche[0]?.id ?? 'arbeitnehmer';
    const k = einstellungen.zuletztGewaehlteKategorie[start];
    return k && waehlbareKategorien(start, 'ausgabe').some((x) => x.id === k) ? k : '';
  });
  const [alleKategorien, setAlleKategorien] = useState(false);
  const [betrag, setBetrag] = useState('');
  const [datum, setDatum] = useState(formatDeutschesDatum(heuteIso()));
  const [person, setPerson] = useState<Zuordnung>(personFilter === 'B' ? 'B' : 'A');
  const [objektId, setObjektId] = useState('');
  const [beschreibung, setBeschreibung] = useState('');
  const [bewirtung, setBewirtung] = useState<Bewirtung>(LEERE_BEWIRTUNG);
  const [belege, setBelege] = useState<Beleg[]>([]);
  const [objekte, setObjekte] = useState<Objekt[]>([]);
  const [fehler, setFehler] = useState<string[]>([]);
  const [erfolg, setErfolg] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  // Sperre gegen Doppeltipp, bevor React neu zeichnet
  const sperre = useRef(false);
  const farbe = akzent(f, ea).flaeche;

  useEffect(() => {
    navigation.setOptions({ title: 'Beleg erfassen' });
  }, [navigation]);
  useEffect(() => {
    ladeObjekte(umgebung.db)
      .then((o) => {
        const aktiv = o.filter((x) => !x.archiviert);
        setObjekte(aktiv);
        if (aktiv.length === 1) setObjektId(aktiv[0].id);
      })
      .catch((e) => setFehler([fehlerText(e)]));
  }, [umgebung.db]);

  const typWirklich: Typ = ea === 'arbeitnehmer' ? 'ausgabe' : typ;
  const kategorien = useMemo(() => {
    const l = waehlbareKategorien(ea, typWirklich);
    const zuletzt = einstellungen.zuletztGewaehlteKategorie[ea];
    return zuletzt ? [...l.filter((k) => k.id === zuletzt), ...l.filter((k) => k.id !== zuletzt)] : l;
  }, [ea, typWirklich, einstellungen.zuletztGewaehlteKategorie]);
  const gewaehlt = kategorieFinden(ea, kategorie);
  const sichtbar = alleKategorien ? [...kategorien] : kategorien.slice(0, KURZLISTE);
  if (gewaehlt && !sichtbar.some((k) => k.id === gewaehlt.id)) sichtbar.push(gewaehlt);

  if (!haushalt) return null;
  const iso = parseDeutschesDatum(datum);
  const bewirtungJahr = iso && istUnterstuetztesJahr(steuerjahrAusDatum(iso)) ? steuerjahrAusDatum(iso) : jahr;
  const zweiPersonen = haushalt.personen.length > 1;
  const personOptionen: { wert: Zuordnung; titel: string }[] = [
    ...haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: p.name })),
    ...(ea === 'privat' && haushalt.veranlagung === 'zusammen' && zweiPersonen ? [{ wert: 'gemeinsam' as Zuordnung, titel: 'Gemeinsam' }] : []),
  ];

  const bereichWaehlen = (n: Einkunftsart) => {
    setEa(n);
    setTyp('ausgabe');
    setAlleKategorien(false);
    const z = einstellungen.zuletztGewaehlteKategorie[n];
    setKategorie(z && waehlbareKategorien(n, 'ausgabe').some((k) => k.id === z) ? z : '');
    if (n !== 'privat' && person === 'gemeinsam') setPerson('A');
  };

  const speichern = async (weiter: boolean) => {
    setFehler([]);
    setErfolg(null);
    if (!kategorie) {
      setFehler(['Bitte eine Kategorie antippen.']);
      return;
    }
    const r = schnellEingabe(
      { einkunftsart: ea, typ: typWirklich, kategorie, betragCent: parseEuroEingabe(betrag), datum: parseDeutschesDatum(datum), person, objektId: objektId || undefined, beschreibung, bewirtung },
      haushalt,
      objekte,
      einstellungen.zuletztGewaehlterAnteil,
    );
    if (!r.ok) {
      setFehler(r.fehler);
      return;
    }
    if (sperre.current) return;
    sperre.current = true;
    setSpeichert(true);
    try {
      await legeBuchungAn(umgebung, r.eingabe, haushalt, belege.map((b) => b.id));
      datenGeaendert();
    } catch (e) {
      setFehler([fehlerText(e)]);
      setSpeichert(false);
      sperre.current = false;
      return;
    }
    const text = `Gespeichert: ${gewaehlt?.anzeige ?? kategorie}, ${formatEuro(r.eingabe.betragCent)}${belege.length ? ', mit Beleg' : ', noch ohne Beleg'}.`;
    try {
      await speichereEinstellung(umgebung.db, 'zuletztGewaehlteKategorie', { ...einstellungen.zuletztGewaehlteKategorie, [ea]: kategorie });
      await neuLaden();
    } catch (e) {
      // Der Eintrag ist gespeichert; nur die Vorbelegung fürs nächste Mal fehlt. Sichtbar melden, hier bleiben.
      setSpeichert(false);
      sperre.current = false;
      setErfolg(text);
      setBelege([]);
      setBetrag('');
      setBeschreibung('');
      setBewirtung(LEERE_BEWIRTUNG);
      setFehler([`Die zuletzt gewählte Kategorie konnte nicht gemerkt werden: ${fehlerText(e)}`]);
      return;
    }
    setSpeichert(false);
    if (!weiter) {
      router.back();
      return;
    }
    sperre.current = false;
    setErfolg(text);
    setBelege([]);
    setBetrag('');
    setBeschreibung('');
    setBewirtung(LEERE_BEWIRTUNG);
  };

  const details = () => {
    if (sperre.current) return;
    router.replace({
      pathname: '/buchung',
      // Alles Eingegebene mitnehmen, auch alle Fotos
      params: {
        einkunftsart: ea,
        typ: typWirklich,
        person,
        ...(objektId ? { objekt: objektId } : {}),
        ...(belege.length ? { beleg: belege.map((b) => b.id).join(',') } : {}),
        ...(betrag ? { betrag } : {}),
        ...(datum ? { datum } : {}),
        ...(kategorie ? { kategorie } : {}),
        ...(beschreibung ? { notiz: beschreibung } : {}),
        ...(gewaehlt?.mitBewirtung ? { kreis: bewirtung.kreis, anlass: bewirtung.anlass, teilnehmer: bewirtung.teilnehmer } : {}),
      },
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <BetonteUeberschrift vor="Neuer" betont="Beleg" />
        {erfolg ? <Meldung text={`${erfolg} Nächster Beleg?`} art="info" /> : null}

        <Karte>
          <T art="textFett">1. Foto oder PDF</T>
          <BelegLeiste belege={belege} setBelege={setBelege} farbe={farbe} />
          {belege.length === 0 ? <T art="klein">Ohne Foto geht es auch; den Beleg kannst du später ergänzen.</T> : null}
        </Karte>

        <Karte>
          <T art="textFett">2. Betrag und Datum</T>
          <Feld label="Betrag in Euro" value={betrag} onChangeText={setBetrag} keyboardType="decimal-pad" placeholder="z. B. 49,90" />
          <DatumFeld label="Datum (bezahlt am)" value={datum} onChange={setDatum} farbe={farbe} />
        </Karte>

        <Karte akzentFarbe={farbe}>
          <T art="textFett">3. Wofür?</T>
          {bereiche.length > 1 ? (
            <Segment label="Bereich" optionen={bereiche.map((b) => ({ wert: b.id, titel: b.titel }))} wert={ea} onChange={bereichWaehlen} />
          ) : null}
          {ea === 'vuv' || ea === 'par18' ? (
            <Segment
              optionen={[
                { wert: 'ausgabe' as Typ, titel: 'Ausgabe' },
                { wert: 'einnahme' as Typ, titel: 'Einnahme' },
              ]}
              wert={typ}
              onChange={(t) => {
                setTyp(t);
                setKategorie('');
              }}
            />
          ) : null}
          {ea === 'vuv' ? (
            objekte.length === 0 ? (
              <View style={{ gap: 6 }}>
                <T art="klein">Für Vermietung brauchst du zuerst ein Objekt.</T>
                <Knopf titel="Objekt anlegen" art="sekundaer" symbol="home" farbe={farbe} onPress={() => router.push('/objekt')} />
              </View>
            ) : objekte.length > 1 ? (
              <Segment label="Objekt" optionen={objekte.map((o) => ({ wert: o.id, titel: o.name }))} wert={objektId} onChange={setObjektId} />
            ) : (
              <T art="klein">Objekt: {objekte[0].name}</T>
            )
          ) : zweiPersonen ? (
            <Segment label="Wer hat bezahlt?" optionen={personOptionen} wert={person} onChange={setPerson} />
          ) : null}
          <T art="textFett">Kategorie</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Kategorie">
            {sichtbar.map((k) => {
              const aktiv = k.id === kategorie;
              return (
                <Pressable
                  key={k.id}
                  onPress={() => setKategorie(k.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: aktiv, checked: aktiv }}
                  accessibilityLabel={k.anzeige}
                  style={{
                    minHeight: TIPPFLAECHE,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    justifyContent: 'center',
                    borderColor: aktiv ? f.auswahl : f.hairline,
                    backgroundColor: aktiv ? f.auswahl : 'transparent',
                  }}
                >
                  <T art="textFett" farbe={aktiv ? f.aufAuswahl : f.ink}>
                    {k.anzeige}
                  </T>
                </Pressable>
              );
            })}
          </View>
          {kategorien.length > KURZLISTE ? (
            <Knopf titel={alleKategorien ? 'Weniger zeigen' : `Alle ${kategorien.length} Kategorien`} art="leise" symbol={alleKategorien ? 'chevron-up' : 'chevron-down'} onPress={() => setAlleKategorien(!alleKategorien)} />
          ) : null}
          {gewaehlt ? <T art="klein">{gewaehlt.wasGehoertDazu}</T> : null}
          {gewaehlt?.warnung ? <T art="klein" farbe={f.seal}>{gewaehlt.warnung}</T> : null}
          {gewaehlt?.mitBewirtung ? <BewirtungFelder wert={bewirtung} onChange={setBewirtung} betragCent={parseEuroEingabe(betrag)} jahr={bewirtungJahr} /> : null}
          <Feld label="Notiz (optional)" value={beschreibung} onChangeText={setBeschreibung} placeholder="z. B. Farbe Wohnzimmer" />
        </Karte>

        {fehler.length ? <Meldung text={fehler.join(' ')} /> : null}
        <Knopf titel="Speichern" symbol="check" onPress={() => speichern(false)} beschaeftigt={speichert} style={{ minHeight: 56 }} />
        <Knopf titel="Speichern und nächster Beleg" art="sekundaer" symbol="plus" onPress={() => speichern(true)} deaktiviert={speichert} />
        <Pressable onPress={details} disabled={speichert} accessibilityState={{ disabled: speichert }} accessibilityRole="button" accessibilityHint="Öffnet das vollständige Formular mit Anteil, Wiederholung und Rechenhilfen" style={{ minHeight: TIPPFLAECHE, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
          <Feather name="sliders" size={18} color={f.inkSoft} />
          <T art="textFett" farbe={f.inkSoft}>Mehr Details (volles Formular)</T>
        </Pressable>
        {belege.length ? (
          <T art="klein">Brichst du ab, bleibt das Foto im Eingangskorb und geht nicht verloren.</T>
        ) : null}
        <T art="klein">
          {gewaehlt?.mitBewirtung
            ? 'Der abziehbare Anteil der Bewirtung ist gesetzlich festgelegt.'
            : `Angesetzt wird ${ea === 'vuv' ? 'der vermietete Anteil des Objekts' : 'der zuletzt für diese Kategorie gewählte Anteil (sonst 100 %)'}; ändern über „Mehr Details“.`}
        </T>
        {zweiPersonen && ea !== 'vuv' ? <T art="klein">Gezählt für: {personName(haushalt, person)}</T> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
