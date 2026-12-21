/**
 * Rechner (SPEC 8.3): Ergebnis ansehen, dann als Eintrag speichern.
 * Kontoführung, Telefon/Internet, Verpflegung, AfA aus Anlagenverzeichnis und Objekten.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { formatEuro, parseEuroEingabe } from '../domain/geld';
import { kontofuehrung, telefonPauschal, verpflegung } from '../domain/rechner';
import type { BuchungEingabe, PersonId } from '../domain/typen';
import { erzeugeAfa } from '../db/anlagen';
import { legeBuchungAn } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { Feld, Karte, KeineBeratung, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';

function zahl(s: string): number {
  const t = s.trim();
  return t === '' ? 0 : /^\d+$/.test(t) ? Number(t) : NaN;
}

export default function RechnerSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer').flaeche;
  const { umgebung, haushalt, jahr, personFilter, datenGeaendert } = useApp();
  const [person, setPerson] = useState<PersonId>(personFilter === 'B' ? 'B' : 'A');
  const [tel, setTel] = useState({ betrag: '', monate: '12' });
  const [vp, setVp] = useState({ tage8h: '', anAbreise: '', tage24h: '', fruehstueck: '', mittag: '', abend: '' });
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  if (!haushalt) return null;

  const eingabe = (kategorie: string, betragCent: number, beschreibung: string): BuchungEingabe => ({
    einkunftsart: 'arbeitnehmer', person, typ: 'ausgabe', datum: `${jahr}-12-31`, steuerjahr: jahr, kategorie, betragCent,
    anteilProzent: 10000, steuerfrei: false, beschreibung, belegVerweis: '',
  });

  const speichern = async (e: BuchungEingabe) => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      await legeBuchungAn(umgebung, e, haushalt);
      datenGeaendert();
      setMeldung({ text: `Gespeichert: ${e.beschreibung}, ${formatEuro(e.betragCent)} (31.12.${jahr}).`, art: 'info' });
    } catch (err) {
      setMeldung({ text: fehlerText(err), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const afa = async () => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const r = await erzeugeAfa(umgebung, jahr);
      datenGeaendert();
      setMeldung({
        text: `${r.geaendert === 0 ? 'Die AfA-Einträge waren schon aktuell.' : `${r.geaendert} AfA-Eintrag/Einträge für ${jahr} angelegt oder aktualisiert.`}${r.ohneDaten.length ? ` Ohne Kaufdaten keine Gebäude-AfA: ${r.ohneDaten.join(', ')}.` : ''}`,
        art: 'info',
      });
    } catch (err) {
      setMeldung({ text: fehlerText(err), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const ko = kontofuehrung(jahr);
  const telCent = parseEuroEingabe(tel.betrag || '0');
  const telMonate = zahl(tel.monate);
  let telErg: ReturnType<typeof telefonPauschal> | null = null;
  let telFehler: string | null = null;
  try {
    if (tel.betrag.trim() && telCent === null) telFehler = 'Bitte den Betrag als Zahl eingeben, z. B. 49,99.';
    else if (telCent && telCent > 0) telErg = telefonPauschal(jahr, telCent, telMonate);
  } catch (e) {
    telFehler = fehlerText(e);
  }
  let vpErg: ReturnType<typeof verpflegung> | null = null;
  let vpFehler: string | null = null;
  try {
    const t = { tage8h: zahl(vp.tage8h), anAbreise: zahl(vp.anAbreise), tage24h: zahl(vp.tage24h), fruehstueck: zahl(vp.fruehstueck), mittag: zahl(vp.mittag), abend: zahl(vp.abend) };
    if (t.tage8h + t.anAbreise + t.tage24h > 0 || Object.values(t).some((x) => Number.isNaN(x))) vpErg = verpflegung(jahr, t);
  } catch (e) {
    vpFehler = fehlerText(e);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Rechner {jahr}</T>
        {haushalt.personen.length > 1 ? (
          <Segment optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: p.name }))} wert={person} onChange={setPerson} farbe={farbe} />
        ) : null}
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}

        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Kontoführung</T>
          <T art="klein">Ohne Nachweis erkennt das Finanzamt {formatEuro(ko.betragCent)} im Jahr an (Verwaltungspraxis).</T>
          <Knopf titel={`${formatEuro(ko.betragCent)} als Eintrag speichern`} farbe={farbe} symbol="check" onPress={() => speichern(eingabe('konto', ko.betragCent, ko.beschreibung))} deaktiviert={laeuft} />
        </Karte>

        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Telefon und Internet</T>
          <T art="klein">Ohne Einzelnachweis 20 % der Rechnung, höchstens 20 € im Monat. Ein höherer beruflicher Anteil geht mit Aufzeichnung über drei Monate.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 2 }} label="Rechnung je Monat" value={tel.betrag} onChangeText={(v) => setTel({ ...tel, betrag: v })} keyboardType="decimal-pad" placeholder="z. B. 49,99" />
            <Feld style={{ flex: 1 }} label="Monate" value={tel.monate} onChangeText={(v) => setTel({ ...tel, monate: v })} keyboardType="number-pad" />
          </View>
          {telFehler ? <Meldung text={telFehler} /> : null}
          {telErg ? <T art="klein">{telErg.rechenweg}</T> : null}
          <Knopf titel={telErg ? `${formatEuro(telErg.betragCent)} speichern` : 'Speichern'} farbe={farbe} symbol="check" deaktiviert={!telErg || laeuft} onPress={() => telErg && speichern(eingabe('telefon', telErg.betragCent, telErg.beschreibung))} />
        </Karte>

        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Verpflegung bei Dienstreisen</T>
          <T art="klein">Tage mit mehr als 8 Stunden weg von Wohnung und erster Tätigkeitsstätte, An- und Abreisetage mehrtägiger Reisen, volle 24-Stunden-Tage. Gestellte Mahlzeiten kürzen. Bei doppelter Haushaltsführung nur die ersten drei Monate.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="> 8 Std." value={vp.tage8h} onChangeText={(v) => setVp({ ...vp, tage8h: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="An/Ab" value={vp.anAbreise} onChangeText={(v) => setVp({ ...vp, anAbreise: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="24 Std." value={vp.tage24h} onChangeText={(v) => setVp({ ...vp, tage24h: v })} keyboardType="number-pad" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="Frühstück" value={vp.fruehstueck} onChangeText={(v) => setVp({ ...vp, fruehstueck: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Mittag" value={vp.mittag} onChangeText={(v) => setVp({ ...vp, mittag: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Abend" value={vp.abend} onChangeText={(v) => setVp({ ...vp, abend: v })} keyboardType="number-pad" />
          </View>
          {vpFehler ? <Meldung text={vpFehler} /> : null}
          {vpErg ? <T art="klein">{vpErg.rechenweg}</T> : null}
          <Knopf titel={vpErg ? `${formatEuro(vpErg.betragCent)} speichern` : 'Speichern'} farbe={farbe} symbol="check" deaktiviert={!vpErg || vpErg.betragCent === 0 || laeuft} onPress={() => vpErg && speichern(eingabe('reisekosten', vpErg.betragCent, vpErg.beschreibung))} />
        </Karte>

        <Karte>
          <T art="ueberschrift">Abschreibungen (AfA)</T>
          <T art="klein">Arbeitsmittel über 952 € (brutto) und Geräte der selbständigen Tätigkeit stehen im Anlagenverzeichnis. Gebäude-AfA kommt aus den Kaufdaten der Objekte. Ein Tipp legt die AfA-Einträge für {jahr} an oder bringt sie auf den neuesten Stand.</T>
          <Knopf titel={`AfA für ${jahr} erzeugen`} symbol="refresh-cw" onPress={afa} beschaeftigt={laeuft} />
          <Knopf titel="Anlagenverzeichnis" art="sekundaer" symbol="list" onPress={() => router.push('/anlagen')} />
        </Karte>
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
