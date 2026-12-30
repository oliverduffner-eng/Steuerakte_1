/**
 * Formular: Eintrag anlegen, bearbeiten oder als Kopie anlegen (Duplizieren).
 * Parameter: einkunftsart, id (bearbeiten) oder vorlage (duplizieren),
 * optional typ und objekt (Vermietung) für neue Einträge.
 * Neue Einträge können als Serie (wiederkehrend) angelegt werden.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { bewirtungAnteil, bewirtungFuerKopie } from '../domain/bewirtung';
import { eigentumImJahr, hatFehler, pruefeBuchung, vuvZuordnung, type Fehlerliste } from '../domain/buchungen';
import { formatDeutschesDatum, heuteIso, parseDeutschesDatum, steuerjahrAusDatum, vortag } from '../domain/datum';
import {
  angesetzterBetragCent,
  centZuEingabe,
  formatEuro,
  formatProzent,
  parseEuroEingabe,
  parseProzentEingabe,
  VOLLER_ANTEIL,
} from '../domain/geld';
import { personName } from '../domain/haushalt';
import { istUnterstuetztesJahr, UNTERSTUETZTE_JAHRE } from '../domain/jahreswerte';
import { kategorieFinden, waehlbareKategorien } from '../domain/kategorien';
import { anteilNeuVorbelegen, anteilSchluessel, standardAnteil } from '../domain/schnell';
import { RHYTHMUS_TEXT } from '../domain/serien';
import type { Bewirtung, BuchungEingabe, Einkunftsart, Kind, Objekt, PersonId, Rhythmus, Typ, Zuordnung } from '../domain/typen';
import { zehnTageHinweis } from '../domain/zehnTage';
import { elsterText } from '../domain/elster';
import { gwgGrenzeBruttoCent, istUeberGwgGrenze } from '../domain/rechner';
import { ladeObjekte } from '../db/objekte';
import { ladeKinder } from '../db/modulV';
import { legeSerieAn } from '../db/serien';
import { ladeBeleg, ladeBelegeZuBuchung } from '../db/belege';
import type { Beleg } from '../domain/belege';
import { BelegLeiste } from '../ui/Belege';
import { BewirtungFelder, LEERE_BEWIRTUNG } from '../ui/BewirtungFelder';
import { frageBelegeMitLoeschen } from '../ui/loeschFrage';
import {
  aendereBuchung,
  duplikatVorlage,
  inPapierkorb,
  ladeBuchung,
  legeBuchungAn,
  speichereEinstellung,
  aendereNurBelege,
  rechnerHerkunft,
} from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { Rechenhilfe, rechenhilfeStart } from '../ui/Rechenhilfe';
import { DatumFeld } from '../ui/DatumFeld';
import { Feld, Karte, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { akzent, TIPPFLAECHE, useFarben } from '../ui/theme';

const EINKUNFTSARTEN: Einkunftsart[] = ['arbeitnehmer', 'vuv', 'par18', 'privat'];

/** Schlüssel für den gemerkten Anteil je Kategorie (Arbeitnehmer ohne Präfix, wie in Phase 1). */
const prozentEingabe = (hundertstel: number) => formatProzent(hundertstel).replace(' %', '');

interface Formular {
  typ: Typ;
  objektId: string;
  zuFreibetrag: '' | 'uebungsleiter' | 'ehrenamt';
  jaehrlichUeblich: boolean;
  wiederholen: boolean;
  rhythmus: Rhythmus;
  ende: string; // TT.MM.JJJJ oder leer
  steuerfrei: boolean; // in Phase 2 ohne Eingabefeld, bleibt beim Bearbeiten erhalten
  person: Zuordnung;
  kategorie: string;
  betrag: string;
  datum: string; // Eingabe TT.MM.JJJJ
  steuerjahr: number | null; // null = folgt dem Datum
  anteil: string;
  beschreibung: string;
  belegVerweis: string;
  /** Modul V: Kind (Kinderbetreuung, Schulgeld) */
  kindId: string;
  /** Modul V § 35a: Arbeitskosten (TT,CC), leer = nicht angegeben */
  arbeitskosten: string;
  /** Nur Kategorie „Bewirtung“ */
  bewirtung: Bewirtung;
}

export default function BuchungSeite() {
  const f = useFarben();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{
    einkunftsart?: string; id?: string; vorlage?: string; typ?: string; objekt?: string; beleg?: string;
    /** Übergabe aus der Schnellerfassung („Mehr Details“) */
    anlass?: string; teilnehmer?: string; kreis?: string;
    betrag?: string; datum?: string; kategorie?: string; person?: string; notiz?: string;
    /** Anteil in %, z. B. „100“, wenn der Betrag schon anteilig gerechnet ist (Arbeitszimmer-Vergleich) */
    anteil?: string;
  }>();
  const einkunftsart: Einkunftsart = EINKUNFTSARTEN.includes(params.einkunftsart as Einkunftsart)
    ? (params.einkunftsart as Einkunftsart)
    : 'arbeitnehmer';
  const bearbeitenId = typeof params.id === 'string' ? params.id : undefined;
  const vorlageId = typeof params.vorlage === 'string' ? params.vorlage : undefined;
  const { umgebung, haushalt, einstellungen, jahr, personFilter, datenGeaendert, neuLaden } = useApp();
  const farbe = akzent(f, einkunftsart).flaeche;
  const mitTyp = einkunftsart === 'vuv' || einkunftsart === 'par18';
  const [objekte, setObjekte] = useState<Objekt[]>([]);
  const [belege, setBelege] = useState<Beleg[]>([]);
  const anfangBelege = useRef<string>('');

  const [form, setForm] = useState<Formular | null>(null);
  const [ladeFehler, setLadeFehler] = useState<string | null>(null);
  const [fehler, setFehler] = useState<Fehlerliste & { formular?: string }>({});
  const [speichert, setSpeichert] = useState(false);
  const [katOffen, setKatOffen] = useState(false);
  const [jahrOffen, setJahrOffen] = useState(false);
  const [endeFehler, setEndeFehler] = useState<string | undefined>(undefined);
  const anfang = useRef<string>('');
  const geladenBewirtung = useRef(false);
  const [kinder, setKinder] = useState<Kind[]>([]);
  // Automatisch erzeugter Eintrag (Wochenmuster, AfA): nur Belege änderbar
  const [rechner, setRechner] = useState<string | null>(null);
  const letzteHilfeBeschreibung = useRef<string>('');
  // Nach Speichern/Löschen erst neu rendern (Sperre gegen Verwerfen aufheben), dann navigieren.
  const [abschluss, setAbschluss] = useState<null | 'zurueck' | 'kopie' | 'aktion'>(null);
  // Vom Verwerfen-Dialog freigegebene Navigation (z. B. Wischgeste); wird erst nach Aufheben der Sperre ausgeführt.
  const freigegebeneAktion = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);
  // Immer die aktuelle Abbrechen-Funktion (die Kopfzeile wird nicht bei jeder Eingabe neu gesetzt).
  const abbrechenRef = useRef<() => void>(() => {});

  // Formular vorbelegen
  useEffect(() => {
    let ab = false;
    (async () => {
      try {
        const alleObjekte = einkunftsart === 'vuv' ? await ladeObjekte(umgebung.db, true) : [];
        if (einkunftsart === 'privat') {
          const k = await ladeKinder(umgebung.db);
          if (!ab) setKinder(k);
        }
        if (!ab) setObjekte(alleObjekte);
        const quelleId = bearbeitenId ?? vorlageId;
        // Belege: beim Bearbeiten die verknüpften, aus dem Eingangskorb („als Eintrag erfassen“) den gewählten.
        const startBelege = bearbeitenId
          ? await ladeBelegeZuBuchung(umgebung.db, bearbeitenId)
          : typeof params.beleg === 'string'
            ? (await Promise.all(params.beleg.split(',').filter(Boolean).map((id) => ladeBeleg(umgebung.db, id)))).filter((b): b is Beleg => b !== null && !b.geloeschtAm)
            : [];
        if (!ab) {
          anfangBelege.current = startBelege.map((b) => b.id).join(',');
          setBelege(startBelege);
        }
        if (quelleId) {
          const b = await ladeBuchung(umgebung.db, quelleId);
          if (!b) throw new Error('Der Eintrag wurde nicht gefunden.');
          if (!bearbeitenId && b.rechner) throw new Error('Automatisch erzeugte Einträge (Wochenmuster, AfA) lassen sich nicht kopieren, sonst zählen sie doppelt.');
          const v = bearbeitenId ? duplikatVorlage(b) : bewirtungFuerKopie(duplikatVorlage(b));
          geladenBewirtung.current = !!v.bewirtung;
          const start: Formular = {
            typ: v.typ,
            objektId: v.objektId ?? '',
            zuFreibetrag: v.zuFreibetrag ?? '',
            jaehrlichUeblich: !!v.jaehrlichUeblich,
            wiederholen: false,
            rhythmus: 'monatlich',
            ende: '',
            steuerfrei: v.steuerfrei,
            person: v.person,
            kategorie: v.kategorie,
            betrag: centZuEingabe(v.betragCent),
            datum: formatDeutschesDatum(v.datum),
            steuerjahr: v.steuerjahr !== steuerjahrAusDatum(v.datum) ? v.steuerjahr : null,
            anteil: prozentEingabe(v.anteilProzent),
            beschreibung: v.beschreibung,
            belegVerweis: v.belegVerweis,
            kindId: v.kindId ?? '',
            arbeitskosten: v.arbeitskostenCent !== undefined ? centZuEingabe(v.arbeitskostenCent) : '',
            bewirtung: v.bewirtung ?? LEERE_BEWIRTUNG,
          };
          if (!ab) {
            anfang.current = JSON.stringify(start);
            if (bearbeitenId && b.rechner) setRechner(b.rechner);
            setForm(start);
          }
        } else {
          const heute = heuteIso();
          const typ: Typ = einkunftsart === 'arbeitnehmer' ? 'ausgabe' : params.typ === 'einnahme' ? 'einnahme' : 'ausgabe';
          const kat = typeof params.kategorie === 'string' ? params.kategorie : einstellungen.zuletztGewaehlteKategorie[einkunftsart];
          const katGueltig = kat && waehlbareKategorien(einkunftsart, typ).some((k) => k.id === kat) ? kat : '';
          const aktive = alleObjekte.filter((o) => !o.archiviert);
          const objektId =
            typeof params.objekt === 'string' && alleObjekte.some((o) => o.id === params.objekt)
              ? params.objekt
              : aktive.length === 1
                ? aktive[0].id
                : '';
          const person: Zuordnung =
            params.person === 'A' || params.person === 'B' || params.person === 'gemeinsam' ? params.person : personFilter === 'B' ? 'B' : 'A';
          const start: Formular = {
            typ,
            objektId,
            zuFreibetrag: '',
            jaehrlichUeblich: false,
            wiederholen: false,
            rhythmus: 'monatlich',
            ende: '',
            steuerfrei: false,
            person,
            kategorie: katGueltig,
            betrag: typeof params.betrag === 'string' ? params.betrag : '',
            // Im laufenden Jahr: heute. In einem anderen Jahr: Datum bewusst eingeben lassen.
            datum: typeof params.datum === 'string' ? params.datum : Number(heute.slice(0, 4)) === jahr ? formatDeutschesDatum(heute) : '',
            steuerjahr: null,
            anteil:
              typeof params.anteil === 'string' && /^\d{1,3}$/.test(params.anteil) && Number(params.anteil) <= 100
                ? params.anteil
                : prozentEingabe(standardAnteil(einkunftsart, typ, katGueltig, alleObjekte.find((o) => o.id === objektId), einstellungen.zuletztGewaehlterAnteil)),
            beschreibung: typeof params.notiz === 'string' ? params.notiz : '',
            belegVerweis: '',
            kindId: '',
            arbeitskosten: '',
            bewirtung: {
              kreis: params.kreis === 'kollegen' ? 'kollegen' : 'geschaeftlich',
              anlass: typeof params.anlass === 'string' ? params.anlass : '',
              teilnehmer: typeof params.teilnehmer === 'string' ? params.teilnehmer : '',
            },
          };
          if (!ab) {
            // Aus der Schnellerfassung übernommene Angaben gelten als ungespeicherte Änderung (Abbrechen fragt nach)
            const ausSchnell = [params.betrag, params.datum, params.kategorie, params.notiz, params.anlass, params.teilnehmer].some((x) => typeof x === 'string' && x !== '');
            anfang.current = ausSchnell ? '' : JSON.stringify(start);
            setForm(start);
          }
        }
      } catch (e) {
        if (!ab) setLadeFehler(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      ab = true;
    };
    // nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    navigation.setOptions({
      title: bearbeitenId ? 'Eintrag bearbeiten' : vorlageId ? 'Kopie anlegen' : 'Neuer Eintrag',
      // Als Modal hat iOS keinen Zurück-Pfeil; daher immer ein sichtbares „Abbrechen“.
      headerLeft: () => (
        <Pressable
          onPress={() => abbrechenRef.current()}
          disabled={speichert}
          accessibilityState={{ disabled: speichert }}
          accessibilityRole="button"
          accessibilityLabel="Abbrechen"
          hitSlop={8}
          style={{ minHeight: TIPPFLAECHE, justifyContent: 'center', paddingHorizontal: 8 }}
        >
          <T art="textFett" farbe={f.ink}>
            Abbrechen
          </T>
        </Pressable>
      ),
    });
  }, [navigation, bearbeitenId, vorlageId, f.ink, speichert]);

  const geaendert =
    form !== null && (JSON.stringify(form) !== anfang.current || belege.map((b) => b.id).join(',') !== anfangBelege.current);
  /** Fragt, ob ungespeicherte Änderungen verworfen werden sollen; bei Ja wird `weiter` ausgeführt. */
  const frageVerwerfen = (weiter: () => void) => {
    if (Platform.OS === 'web') {
      // Alert.alert zeigt im Browser nichts an (nur Web-Vorschau).
      if (globalThis.confirm?.('Änderungen verwerfen? Der Eintrag ist noch nicht gespeichert.')) weiter();
      return;
    }
    Alert.alert('Änderungen verwerfen?', 'Der Eintrag ist noch nicht gespeichert.', [
      { text: 'Weiter bearbeiten', style: 'cancel' },
      { text: 'Verwerfen', style: 'destructive', onPress: weiter },
    ]);
  };
  // Abbrechen: ohne Änderungen sofort zurück, sonst erst fragen. Das Zurückgehen läuft über `abschluss`,
  // damit die Sperre vor der Navigation sicher aufgehoben ist (sonst reagierte der Knopf auf dem iPad nicht).
  const abbrechen = () => {
    if (speichert) return;
    if (abschluss === 'zurueck') {
      // Zurückgehen hing (sollte nicht vorkommen): erneut versuchen statt toter Knopf
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    if (!geaendert) {
      setAbschluss('zurueck');
      return;
    }
    frageVerwerfen(() => setAbschluss('zurueck'));
  };
  abbrechenRef.current = abbrechen;
  // Wischgeste, Android-Zurück usw.: dieselbe Frage; die gewünschte Navigation erst nach dem Neuzeichnen ausführen.
  const sperreAufheben = usePreventRemove(geaendert && abschluss === null, ({ data }) => {
    frageVerwerfen(() => {
      freigegebeneAktion.current = data.action;
      setAbschluss('aktion');
    });
  });

  const navigiert = useRef(false);
  useEffect(() => {
    if (abschluss === null || navigiert.current) return;
    navigiert.current = true;
    // Nach Speichern/Löschen: Sperre ausdrücklich aufheben, dann navigieren.
    sperreAufheben();
    if (abschluss === 'zurueck') {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }
    if (abschluss === 'aktion' && freigegebeneAktion.current) {
      navigation.dispatch(freigegebeneAktion.current);
      freigegebeneAktion.current = null;
    }
    if (abschluss === 'kopie' && bearbeitenId) {
      router.replace({ pathname: '/buchung', params: { einkunftsart, vorlage: bearbeitenId } });
    }
  }, [abschluss, bearbeitenId, einkunftsart, sperreAufheben, navigation]);

  if (ladeFehler) {
    return (
      <View style={{ flex: 1, padding: 16, gap: 16, backgroundColor: f.paper }}>
        <Meldung text={ladeFehler} />
        <Knopf titel="Schließen" onPress={() => router.back()} />
      </View>
    );
  }
  if (!form || !haushalt) return <View style={{ flex: 1, backgroundColor: f.paper }} />;

  const setze = (teil: Partial<Formular>) => setForm((alt) => (alt ? { ...alt, ...teil } : alt));
  const isoDatum = parseDeutschesDatum(form.datum);
  const jahrAusDatum = isoDatum ? steuerjahrAusDatum(isoDatum) : null;
  const steuerjahr = form.steuerjahr ?? jahrAusDatum;
  const betragCent = parseEuroEingabe(form.betrag);
  // Pendler- und Homeoffice-Pauschale: Betrag direkt aus Tagen × km berechnen (Olis Wunsch 21.12.2026)
  const pauschalHilfe = einkunftsart === 'arbeitnehmer' && !rechner && (form.kategorie === 'fahrt' || form.kategorie === 'homeoffice');
  const arbeitskostenCent = form.arbeitskosten.trim() ? parseEuroEingabe(form.arbeitskosten) : null;
  const kategorie = kategorieFinden(einkunftsart, form.kategorie);
  // Bewirtung: der Anteil ist gesetzlich festgelegt und wird nicht eingegeben
  const bewirtungJahr = steuerjahr !== null && istUnterstuetztesJahr(steuerjahr) ? steuerjahr : jahr;
  const anteilWert = kategorie?.mitBewirtung ? bewirtungAnteil(form.bewirtung.kreis, bewirtungJahr) : parseProzentEingabe(form.anteil);
  const typ = form.typ;
  const kategorien = waehlbareKategorien(einkunftsart, typ);
  const objekt = objekte.find((o) => o.id === form.objektId);
  const neu = !bearbeitenId && !vorlageId;
  const endeIso = form.ende.trim() ? parseDeutschesDatum(form.ende) : undefined;
  const zehnTage = isoDatum && !form.wiederholen ? zehnTageHinweis(isoDatum, form.kategorie, form.steuerjahr) : null;

  const eingabe = (): BuchungEingabe | null => {
    const lokal: typeof fehler = {};
    if (!isoDatum) lokal.datum = 'Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).';
    if (betragCent === null) lokal.betragCent = 'Bitte einen Betrag eingeben, z. B. 49,90.';
    if (anteilWert === null) lokal.anteilProzent = 'Bitte einen Anteil zwischen 0,01 und 100 eingeben.';
    if (kategorie?.mitArbeitskosten && form.arbeitskosten.trim() && arbeitskostenCent === null) lokal.arbeitskostenCent = 'Bitte die Arbeitskosten als Betrag eingeben, z. B. 250,00.';
    if (kategorie?.mitKind && !form.kindId) lokal.kindId = kinder.length ? 'Bitte das Kind wählen.' : 'Lege zuerst unter V Privat → Kinder ein Kind an.';
    if (form.wiederholen && form.steuerjahr !== null) {
      lokal.steuerjahr = 'Bei wiederkehrenden Einträgen folgt das Steuerjahr immer dem Datum.';
    }
    if (form.wiederholen && endeIso === null) setEndeFehler('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).');
    else if (form.wiederholen && endeIso && isoDatum && endeIso < isoDatum) setEndeFehler('Das Ende muss nach dem ersten Termin liegen.');
    else setEndeFehler(undefined);
    if (form.wiederholen && (endeIso === null || (endeIso && isoDatum && endeIso < isoDatum))) lokal.formular = 'Bitte das Ende der Wiederholung prüfen.';
    if (hatFehler(lokal)) {
      setFehler(lokal);
      return null;
    }
    const person: Zuordnung = einkunftsart === 'vuv' ? (objekt ? vuvZuordnung(objekt) : 'A') : form.person;
    const e: BuchungEingabe = {
      einkunftsart,
      person,
      objektId: einkunftsart === 'vuv' ? form.objektId || undefined : undefined,
      zuFreibetrag: einkunftsart === 'par18' && typ === 'ausgabe' && form.zuFreibetrag ? form.zuFreibetrag : undefined,
      jaehrlichUeblich: einkunftsart === 'vuv' && form.kategorie === 'erhaltung' && form.jaehrlichUeblich ? true : undefined,
      kindId: kategorie?.mitKind && form.kindId ? form.kindId : undefined,
      arbeitskostenCent: kategorie?.mitArbeitskosten && form.arbeitskosten.trim() && arbeitskostenCent !== null ? arbeitskostenCent : undefined,
      bewirtung: kategorie?.mitBewirtung ? form.bewirtung : undefined,
      typ,
      datum: isoDatum!,
      steuerjahr: steuerjahr!,
      kategorie: form.kategorie,
      betragCent: betragCent!,
      anteilProzent: typ === 'einnahme' ? VOLLER_ANTEIL : anteilWert!,
      steuerfrei: form.steuerfrei,
      beschreibung: form.beschreibung,
      belegVerweis: form.belegVerweis,
    };
    const p = pruefeBuchung(e, haushalt, objekte);
    if (hatFehler(p)) {
      setFehler(p);
      return null;
    }
    return e;
  };

  const speichern = async () => {
    setFehler({});
    if (bearbeitenId && rechner) {
      if (JSON.stringify(form) !== anfang.current) {
        setFehler({ formular: `Dieser Eintrag stammt aus ${rechnerHerkunft(rechner)}. Ändere Betrag und Daten dort; hier kannst du nur Belege anhängen oder lösen.` });
        return;
      }
      setSpeichert(true);
      try {
        const vorher = anfangBelege.current ? anfangBelege.current.split(',') : [];
        const ids = belege.map((b) => b.id);
        await aendereNurBelege(umgebung, bearbeitenId, { dazu: ids.filter((id) => !vorher.includes(id)), weg: vorher.filter((id) => !ids.includes(id)) });
      } catch (err) {
        setFehler({ formular: err instanceof Error ? err.message : String(err) });
        setSpeichert(false);
        return;
      }
      datenGeaendert();
      setAbschluss('zurueck');
      return;
    }
    const e = eingabe();
    if (!e) return;
    setSpeichert(true);
    try {
      const belegIds = belege.map((b) => b.id);
      if (bearbeitenId) {
        // Nur die Änderung übertragen: Verknüpfungen, die das Formular nicht kennt (z. B. Belege im Papierkorb), bleiben.
        const vorher = anfangBelege.current ? anfangBelege.current.split(',') : [];
        await aendereBuchung(umgebung, bearbeitenId, e, haushalt, {
          dazu: belegIds.filter((id) => !vorher.includes(id)),
          weg: vorher.filter((id) => !belegIds.includes(id)),
        });
      }
      else if (form.wiederholen) {
        const { datum, steuerjahr: _sj, ...vorlage } = e;
        const r = await legeSerieAn(
          umgebung,
          { vorlage, rhythmus: form.rhythmus, tagImMonat: Number(datum.slice(8, 10)), beginn: datum, ende: endeIso ?? undefined },
          haushalt,
          heuteIso(),
          belegIds,
        );
        if (r.erzeugt === 0 && Platform.OS !== 'web') {
          Alert.alert(
            'Wiederkehrender Eintrag angelegt',
            `Der erste Eintrag entsteht automatisch am ersten Termin.${belegIds.length ? ' Die Belege liegen im Eingangskorb. Ordne sie dem ersten Eintrag zu, sobald er da ist.' : ''}`,
          );
        }
      } else await legeBuchungAn(umgebung, e, haushalt, belegIds);
    } catch (err) {
      setFehler({ formular: err instanceof Error ? err.message : String(err) });
      setSpeichert(false);
      return;
    }
    datenGeaendert();
    // Zuletzt gewählte Kategorie und Anteil merken (Komfort). Scheitert das, ist der Eintrag trotzdem gespeichert.
    try {
      await speichereEinstellung(umgebung.db, 'zuletztGewaehlteKategorie', {
        ...einstellungen.zuletztGewaehlteKategorie,
        [einkunftsart]: e.kategorie,
      });
      if (!e.bewirtung) {
        await speichereEinstellung(umgebung.db, 'zuletztGewaehlterAnteil', {
          ...einstellungen.zuletztGewaehlterAnteil,
          [anteilSchluessel(einkunftsart, e.kategorie)]: e.anteilProzent,
        });
      }
      await neuLaden();
    } catch (err) {
      Alert.alert(
        'Hinweis',
        `Der Eintrag ist gespeichert. Nur die zuletzt gewählte Kategorie konnte nicht gemerkt werden: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
    setAbschluss('zurueck');
  };

  const loeschen = async () => {
    if (!bearbeitenId) return;
    const antwort = await frageBelegeMitLoeschen(belege.length);
    if (antwort === 'abbrechen') return;
    setSpeichert(true);
    try {
      await inPapierkorb(umgebung, bearbeitenId, antwort === 'mitBelegen');
    } catch (err) {
      setFehler({ formular: err instanceof Error ? err.message : String(err) });
      setSpeichert(false);
      return;
    }
    datenGeaendert();
    setAbschluss('zurueck');
  };

  const duplizieren = () => {
    if (!bearbeitenId) return;
    if (geaendert) {
      setFehler({ formular: 'Bitte zuerst speichern oder die Änderungen verwerfen, dann duplizieren.' });
      return;
    }
    setAbschluss('kopie');
  };

  const personOptionen = [
    ...haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: personName(haushalt, p.id) })),
    // Modul V: gemeinsame Ausgaben (z. B. Spenden, Handwerker) nur bei Zusammenveranlagung
    ...(einkunftsart === 'privat' && haushalt.veranlagung === 'zusammen' && haushalt.personen.length > 1 ? [{ wert: 'gemeinsam' as Zuordnung, titel: 'Gemeinsam' }] : []),
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {fehler.formular ? <Meldung text={fehler.formular} /> : null}
        {rechner ? <Meldung art="info" text={`Automatisch erzeugt aus ${rechnerHerkunft(rechner)}. Betrag und Daten änderst du dort; hier kannst du Belege anhängen.`} /> : null}

        {mitTyp ? (
          <Segment
            label="Art"
            optionen={[
              { wert: 'einnahme' as Typ, titel: 'Einnahme' },
              { wert: 'ausgabe' as Typ, titel: 'Ausgabe' },
            ]}
            wert={typ}
            onChange={(t) => {
              if (t === typ) return;
              setze({ typ: t, kategorie: '', zuFreibetrag: '', anteil: prozentEingabe(standardAnteil(einkunftsart, t, '', objekt, einstellungen.zuletztGewaehlterAnteil)) });
            }}
            farbe={farbe}
          />
        ) : null}

        {einkunftsart === 'vuv' ? (
          <View style={{ gap: 6 }}>
            <T art="textFett">Objekt</T>
            {objekte.filter((o) => !o.archiviert || o.id === form.objektId).length === 0 ? (
              <Meldung text="Bitte zuerst im Reiter Vermietung ein Objekt anlegen." />
            ) : (
              objekte
                .filter((o) => !o.archiviert || o.id === form.objektId)
                .map((o) => {
                  const aktiv = o.id === form.objektId;
                  return (
                    <Pressable
                      key={o.id}
                      onPress={() =>
                        setze({
                          objektId: o.id,
                          ...(neu && typ === 'ausgabe' && o.id !== form.objektId
                            ? { anteil: prozentEingabe(standardAnteil(einkunftsart, typ, form.kategorie, o, einstellungen.zuletztGewaehlterAnteil)) }
                            : {}),
                        })
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ selected: aktiv, checked: aktiv }}
                      accessibilityLabel={`Objekt ${o.name}`}
                      style={{
                        minHeight: TIPPFLAECHE,
                        padding: 12,
                        borderWidth: aktiv ? 2 : 1,
                        borderRadius: 10,
                        borderColor: aktiv ? farbe : fehler.objektId ? f.seal : f.hairline,
                        backgroundColor: f.paperRaised,
                      }}
                    >
                      <T art="textFett">{o.name}{o.archiviert ? ' (archiviert)' : ''}</T>
                      <T art="klein">{eigentumText(o, haushalt, steuerjahr ?? jahr)}</T>
                    </Pressable>
                  );
                })
            )}
            {fehler.objektId ? <T art="klein" farbe={f.seal}>{fehler.objektId}</T> : null}
            {fehler.person ? <T art="klein" farbe={f.seal}>{fehler.person}</T> : null}
          </View>
        ) : personOptionen.length > 1 ? (
          <Segment
            label="Person"
            optionen={personOptionen}
            wert={form.person}
            onChange={(p) => setze({ person: p })}
            farbe={farbe}
            fehler={fehler.person}
          />
        ) : fehler.person ? (
          <Meldung text={fehler.person} />
        ) : null}

        {pauschalHilfe ? null : (
          <Feld
            label="Betrag in Euro (laut Beleg)"
            value={form.betrag}
            onChangeText={(t) => setze({ betrag: t })}
            keyboardType="decimal-pad"
            placeholder="0,00"
            autoFocus={!bearbeitenId && !vorlageId}
            fehler={fehler.betragCent}
          />
        )}

        {/* Kategorie */}
        <View style={{ gap: 6 }}>
          <T art="textFett">Kategorie – zum Auswählen antippen</T>
          <Pressable
            onPress={() => setKatOffen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel={`Kategorie: ${kategorie?.anzeige ?? 'nicht gewählt'}`}
            accessibilityHint="Öffnet die Liste der Kategorien"
            accessibilityState={{ expanded: katOffen }}
            style={{
              minHeight: TIPPFLAECHE,
              borderWidth: 1.5,
              borderRadius: 10,
              padding: 12,
              borderColor: fehler.kategorie ? f.seal : farbe,
              backgroundColor: f.paperRaised,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <T style={{ flex: 1 }}>{kategorie?.anzeige ?? 'Bitte wählen …'}</T>
            <T art="klein" farbe={farbe}>
              {katOffen ? 'Schließen' : 'Liste'}
            </T>
            <Feather name={katOffen ? 'chevron-up' : 'chevron-down'} size={22} color={farbe} />
          </Pressable>
          {fehler.kategorie ? <T art="klein" farbe={f.seal}>{fehler.kategorie}</T> : null}
          {kategorie && !katOffen ? <T art="klein">Was gehört dazu? {kategorie.wasGehoertDazu}</T> : null}
          {kategorie?.warnung && !katOffen ? <Meldung text={kategorie.warnung} /> : null}
          {kategorie && !katOffen && elsterText(einkunftsart, kategorie.id, steuerjahr ?? jahr) ? (
            <T art="klein">In der Erklärung: {elsterText(einkunftsart, kategorie.id, steuerjahr ?? jahr, kategorie.mitBewirtung ? form.bewirtung.kreis : undefined)}</T>
          ) : null}
          {kategorie && !katOffen ? (
            <Pressable onPress={() => router.push({ pathname: '/leitfaden', params: { abschnitt: einkunftsart } })} accessibilityRole="link" style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}>
              <T art="klein" farbe={f.ink} style={{ textDecorationLine: 'underline' }}>
                Tipps im Leitfaden
              </T>
            </Pressable>
          ) : null}
          {katOffen ? (
            <View style={{ gap: 6 }}>
              {kategorien.map((k) => {
                const aktiv = k.id === form.kategorie;
                return (
                  <Pressable
                    key={k.id}
                    onPress={() => {
                      // Neuer Eintrag: Anteil der gewählten Kategorie (zuletzt genutzt, bei Vermietung der
                      // vermietete Anteil des Objekts, sonst 100 %), damit kein Anteil einer anderen Kategorie hängen bleibt.
                      const neuerAnteil = prozentEingabe(standardAnteil(einkunftsart, typ, k.id, objekt, einstellungen.zuletztGewaehlterAnteil));
                      setze({
                        kategorie: k.id,
                        ...(k.mitBewirtung ? { wiederholen: false } : {}),
                        ...(anteilNeuVorbelegen({ neu, vonBewirtung: !!kategorie?.mitBewirtung, geladenBewirtung: geladenBewirtung.current }) && k.id !== form.kategorie ? { anteil: neuerAnteil } : {}),
                      });
                      setKatOffen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: aktiv, checked: aktiv }}
                    accessibilityLabel={`${k.anzeige}. ${k.wasGehoertDazu}`}
                    style={{
                      minHeight: TIPPFLAECHE,
                      padding: 12,
                      borderWidth: aktiv ? 2 : 1,
                      borderRadius: 10,
                      borderColor: aktiv ? farbe : f.hairline,
                      backgroundColor: f.paperRaised,
                      gap: 2,
                    }}
                  >
                    <T art="textFett">{k.anzeige}</T>
                    <T art="klein" numberOfLines={3}>
                      {k.wasGehoertDazu}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        {einkunftsart === 'par18' && typ === 'ausgabe' ? (
          <Segment
            label="Gehört die Ausgabe zu steuerfreien Einnahmen?"
            optionen={[
              { wert: '' as Formular['zuFreibetrag'], titel: 'Nein' },
              { wert: 'uebungsleiter' as Formular['zuFreibetrag'], titel: 'Übungsleiter' },
              { wert: 'ehrenamt' as Formular['zuFreibetrag'], titel: 'Ehrenamt' },
            ]}
            wert={form.zuFreibetrag}
            onChange={(z) => setze({ zuFreibetrag: z })}
            farbe={farbe}
            fehler={fehler.zuFreibetrag}
          />
        ) : null}
        {einkunftsart === 'par18' && typ === 'ausgabe' && form.zuFreibetrag ? (
          <T art="klein">
            Ausgaben für eine steuerfreie Tätigkeit wirken nur, soweit sie die steuerfreien Einnahmen übersteigen (§ 3 Nr. 26
            Satz 2 und Nr. 26a Satz 3 EStG). Die App rechnet das im Reiter Einkünfte aus.
          </T>
        ) : null}

        {kategorie?.mitKind ? (
          kinder.length ? (
            <Segment
              label="Für welches Kind?"
              optionen={kinder.map((k) => ({ wert: k.id, titel: k.name }))}
              wert={form.kindId}
              onChange={(k) => setze({ kindId: k })}
              farbe={farbe}
              fehler={fehler.kindId}
            />
          ) : (
            <Meldung text="Lege zuerst unter V Privat → Kinder ein Kind an. Ohne Kind zählt der Betrag nicht." />
          )
        ) : null}

        {kategorie?.mitBewirtung ? (
          <BewirtungFelder wert={form.bewirtung} onChange={(bewirtung) => setze({ bewirtung })} betragCent={betragCent} jahr={bewirtungJahr} fehler={fehler.bewirtung ?? fehler.anteilProzent} />
        ) : null}

        {kategorie?.mitArbeitskosten ? (
          <Feld
            label="Davon Arbeits-, Fahrt- und Maschinenkosten in Euro"
            value={form.arbeitskosten}
            onChangeText={(t) => setze({ arbeitskosten: t })}
            keyboardType="decimal-pad"
            placeholder="laut Rechnung"
            fehler={fehler.arbeitskostenCent}
            hinweis="Nur dieser Teil zählt für § 35a, Material nicht. Bar bezahlte Rechnungen zählen gar nicht: bitte überweisen."
          />
        ) : null}

        {einkunftsart === 'vuv' && form.kategorie === 'erhaltung' ? (
          <Schalter
            titel="Jährlich übliche Erhaltungsarbeit"
            wert={form.jaehrlichUeblich}
            onChange={(w) => setze({ jaehrlichUeblich: w })}
            hinweis="Zum Beispiel Wartung der Heizung. Zählt nicht zur 15-%-Grenze in den ersten drei Jahren nach dem Kauf (§ 6 Abs. 1 Nr. 1a Satz 2 EStG)."
          />
        ) : null}

        {!bearbeitenId && (einkunftsart === 'arbeitnehmer' || einkunftsart === 'par18') && form.kategorie === 'arbeitsmittel' && betragCent !== null && istUeberGwgGrenze(steuerjahr ?? jahr, betragCent) ? (
          <Karte>
            <T art="klein">
              Über {formatEuro(gwgGrenzeBruttoCent(steuerjahr ?? jahr))} (GWG-Grenze brutto) wird das Gerät über die Nutzungsdauer abgeschrieben, nicht auf einmal. Lege es stattdessen im Anlagenverzeichnis an; die App erzeugt dann jedes Jahr die AfA.
            </T>
            <Knopf
              titel="Ins Anlagenverzeichnis"
              art="sekundaer"
              farbe={farbe}
              onPress={() =>
                router.replace({
                  pathname: '/anlagen',
                  params: {
                    bezeichnung: form.beschreibung,
                    kosten: String(betragCent),
                    datum: isoDatum ?? '',
                    einkunftsart,
                    person: form.person === 'B' ? 'B' : 'A',
                    anteil: anteilWert !== null ? String(anteilWert) : '',
                  },
                })
              }
            />
          </Karte>
        ) : null}

        {pauschalHilfe ? (
          <Rechenhilfe
            key={form.kategorie}
            art={form.kategorie === 'homeoffice' ? 'homeoffice' : 'fahrt'}
            start={rechenhilfeStart(form.beschreibung)}
            land={haushalt.bundesland}
            jahr={steuerjahr ?? jahr}
            farbe={farbe}
            uebernehmen={(betrag, beschreibung) =>
              {
                // Beschreibung nur ersetzen, wenn sie leer ist oder noch von der Rechenhilfe stammt.
                const ersetzen =
                  form.beschreibung.trim() === '' ||
                  form.beschreibung === letzteHilfeBeschreibung.current ||
                  /^(Pendlerpauschale \d+ km × \d+ Tage( \(ohne Pkw\))?|Homeoffice-Pauschale \d+ Tage)$/.test(form.beschreibung);
                letzteHilfeBeschreibung.current = beschreibung;
                if (betrag === null) {
                  // Eingabe gelöscht oder ungültig: keinen veralteten Betrag stehen lassen
                  setze({ betrag: '' });
                  return;
                }
                setze({ betrag: centZuEingabe(betrag), anteil: '100', ...(ersetzen ? { beschreibung } : {}) });
              }
            }
          />
        ) : null}
        {pauschalHilfe ? (
          <Feld
            label="Betrag in Euro (berechnet, änderbar)"
            value={form.betrag}
            onChangeText={(t) => setze({ betrag: t })}
            keyboardType="decimal-pad"
            placeholder="0,00"
            fehler={fehler.betragCent}
          />
        ) : null}

        {/* Datum und Steuerjahr */}
        <View style={{ gap: 8 }}>
          <DatumFeld label="Datum (bezahlt am)" value={form.datum} onChange={(t) => setze({ datum: t })} fehler={fehler.datum} farbe={farbe} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Knopf titel="Heute" art="sekundaer" onPress={() => setze({ datum: formatDeutschesDatum(heuteIso()) })} />
            <Knopf titel="Gestern" art="sekundaer" onPress={() => setze({ datum: formatDeutschesDatum(vortag(heuteIso())) })} />
          </View>
          <Pressable
            onPress={() => setJahrOffen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel={`Zählt für Steuerjahr ${steuerjahr ?? 'unbekannt'}. Ändern`}
            style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}
          >
            <T art="klein">
              Zählt für Steuerjahr {steuerjahr ?? '–'}
              {form.steuerjahr !== null ? ' (von Hand geändert)' : ''} · <T art="klein" farbe={f.ink} style={{ textDecorationLine: 'underline' }}>ändern</T>
            </T>
          </Pressable>
          {fehler.steuerjahr ? <T art="klein" farbe={f.seal}>{fehler.steuerjahr}</T> : null}
          {zehnTage ? (
            <Karte>
              <T art="klein">{zehnTage.text}</T>
              <Knopf titel={zehnTage.knopf} art="sekundaer" onPress={() => setze({ steuerjahr: zehnTage.vorschlagJahr })} farbe={farbe} />
            </Karte>
          ) : null}
          {jahrOffen ? (
            <Karte>
              <T art="klein">
                Normalerweise zählt eine Ausgabe in dem Jahr, in dem du sie bezahlt hast (§ 11 EStG). Ausnahme zum
                Beispiel: regelmäßig wiederkehrende Zahlungen kurz vor oder nach dem Jahreswechsel (10-Tage-Regel).
              </T>
              <Segment
                optionen={[
                  { wert: 'auto', titel: 'Wie Datum' },
                  ...UNTERSTUETZTE_JAHRE.map((j) => ({ wert: String(j), titel: String(j) })),
                ]}
                wert={form.steuerjahr === null ? 'auto' : String(form.steuerjahr)}
                onChange={(w) => setze({ steuerjahr: w === 'auto' ? null : Number(w) })}
                farbe={farbe}
              />
            </Karte>
          ) : null}
        </View>

        {typ === 'ausgabe' && einkunftsart !== 'privat' && !kategorie?.mitBewirtung ? (
          <Feld
            label={einkunftsart === 'vuv' ? 'Vermieteter Anteil in %' : einkunftsart === 'par18' ? 'Betrieblicher Anteil in %' : 'Beruflicher Anteil in %'}
            value={form.anteil}
            onChangeText={(t) => setze({ anteil: t })}
            keyboardType="decimal-pad"
            fehler={fehler.anteilProzent}
            hinweis={
              anteilWert !== null && anteilWert < VOLLER_ANTEIL && betragCent !== null
                ? `Angesetzt werden ${formatEuro(angesetzterBetragCent(betragCent, anteilWert))}.`
                : einkunftsart === 'vuv'
                  ? `Kosten für das ganze Haus nur mit dem vermieteten Teil ansetzen${
                      objekt && objekt.vermieteterAnteilProzent < VOLLER_ANTEIL ? ` (für dieses Objekt hinterlegt: ${formatProzent(objekt.vermieteterAnteilProzent)})` : ''
                    }. Kosten nur für die vermietete Wohnung: 100 %.`
                  : 'Bei privater Mitnutzung nur den beruflichen Teil angeben.'
            }
          />
        ) : null}

        {neu && !kategorie?.mitBewirtung ? (
          <View style={{ gap: 8 }}>
            <Schalter
              titel="Wiederholt sich regelmäßig"
              wert={form.wiederholen}
              onChange={(w) => setze({ wiederholen: w, ...(w ? { steuerjahr: null } : {}) })}
              hinweis="Zum Beispiel Miete, Darlehenszinsen, Versicherung, Abo. Die App legt die Einträge selbst an."
            />
            {form.wiederholen ? (
              <Karte>
                <Segment
                  label="Wie oft?"
                  optionen={(Object.keys(RHYTHMUS_TEXT) as Rhythmus[]).map((r) => ({ wert: r, titel: RHYTHMUS_TEXT[r] }))}
                  wert={form.rhythmus}
                  onChange={(r) => setze({ rhythmus: r })}
                  farbe={farbe}
                />
                <DatumFeld label="Endet am (leer lassen, wenn offen)" value={form.ende} onChange={(t) => setze({ ende: t })} fehler={endeFehler} farbe={farbe} />
                <T art="klein">
                  {isoDatum
                    ? `Erster Termin: ${formatDeutschesDatum(isoDatum)}, dann ${RHYTHMUS_TEXT[form.rhythmus]} am ${Number(isoDatum.slice(8, 10))}. (in kürzeren Monaten am Monatsletzten). Einträge bis heute entstehen sofort, spätere beim Öffnen der App.`
                    : 'Das Datum oben ist der erste Termin.'}
                </T>
              </Karte>
            ) : null}
          </View>
        ) : null}

        <Feld
          label="Beschreibung"
          value={form.beschreibung}
          onChangeText={(t) => setze({ beschreibung: t })}
          placeholder={einkunftsart === 'vuv' ? 'z. B. Miete März, Heizungsreparatur' : einkunftsart === 'par18' ? 'z. B. Rechnung Nr. 12' : einkunftsart === 'privat' ? 'z. B. Spende Tierheim, Malerrechnung' : 'z. B. Fachbuch Arbeitsrecht'}
          maxLength={500}
          fehler={fehler.beschreibung}
        />
        <BelegLeiste belege={belege} setBelege={setBelege} farbe={farbe} />
        <Feld
          label="Wo liegt das Original? (optional)"
          value={form.belegVerweis}
          onChangeText={(t) => setze({ belegVerweis: t })}
          placeholder="z. B. Ordner Steuer 2026, Mail vom 3. März"
          maxLength={500}
          fehler={fehler.belegVerweis}
        />

        <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} farbe={farbe} />
        <Knopf titel="Abbrechen" art="leise" onPress={abbrechen} deaktiviert={speichert} />
        {bearbeitenId ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {rechner ? null : <Knopf titel="Duplizieren" art="sekundaer" symbol="copy" onPress={duplizieren} style={{ flex: 1 }} deaktiviert={speichert} />}
            <Knopf titel="Löschen" art="sekundaer" farbe={f.seal} symbol="trash-2" onPress={loeschen} style={{ flex: 1 }} deaktiviert={speichert} hinweis="Legt den Eintrag in den Papierkorb" />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function eigentumText(o: Objekt, h: { personen: { id: PersonId; name: string }[] }, jahr: number): string {
  const eigentum = eigentumImJahr(o, jahr);
  const teile = eigentum.map((e) => `${h.personen.find((p) => p.id === e.person)?.name ?? e.person} ${formatProzent(e.anteilProzent)}`);
  const summe = eigentum.reduce((s, e) => s + e.anteilProzent, 0);
  if (summe < VOLLER_ANTEIL) teile.push(`Andere ${formatProzent(VOLLER_ANTEIL - summe)}`);
  return teile.join(' · ');
}
