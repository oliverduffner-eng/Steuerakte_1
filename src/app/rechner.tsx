/**
 * Rechner (SPEC 8.3): Ergebnis ansehen, dann als Eintrag speichern.
 * Kontoführung, Telefon/Internet, Verpflegung, AfA aus Anlagenverzeichnis und Objekten.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { formatEuro, parseEuroEingabe } from '../domain/geld';
import { gwgGrenzeBruttoCent, kontofuehrung, telefonPauschal, verpflegung } from '../domain/rechner';
import type { BuchungEingabe, PersonId } from '../domain/typen';
import { erzeugeAfa } from '../db/anlagen';
import { legeBuchungAn } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { fehlerText, useJahresdaten } from '../ui/daten';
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
  const [vp, setVp] = useState({ tage8h: '', anAbreise: '', tage24h: '', kF: '', kM: '', kA: '', gF: '', gM: '', gA: '' });
  const [vpArt, setVpArt] = useState<'reisekosten' | 'dhh'>('reisekosten');
  const { daten } = useJahresdaten();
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

  const afa = async (bereich: 'anlagen' | 'gebaeude') => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const r = await erzeugeAfa(umgebung, jahr, bereich);
      datenGeaendert();
      setMeldung({
        text: `${r.geaendert === 0 ? 'Die AfA-Einträge waren schon aktuell.' : `${r.geaendert} AfA-Eintrag/Einträge angelegt oder aktualisiert (${jahr} und Jahre, für die es schon AfA gab).`}${r.ohneDaten.length ? ` Ohne Kaufdaten keine Gebäude-AfA: ${r.ohneDaten.join(', ')}.` : ''}`,
        art: 'info',
      });
    } catch (err) {
      setMeldung({ text: fehlerText(err), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const ko = kontofuehrung(jahr);
  const kontoSchon = daten.buchungen.filter(
    (b) => !b.geloeschtAm && b.steuerjahr === jahr && b.einkunftsart === 'arbeitnehmer' && b.kategorie === 'konto' && b.person === person,
  );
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
    const t = {
      tage8h: zahl(vp.tage8h),
      anAbreise: zahl(vp.anAbreise),
      tage24h: zahl(vp.tage24h),
      mahlzeitenKurz: { fruehstueck: zahl(vp.kF), mittag: zahl(vp.kM), abend: zahl(vp.kA) },
      mahlzeiten24h: { fruehstueck: zahl(vp.gF), mittag: zahl(vp.gM), abend: zahl(vp.gA) },
    };
    const alle = Object.values(vp).map(zahl);
    if (t.tage8h + t.anAbreise + t.tage24h > 0 || alle.some((x) => Number.isNaN(x))) vpErg = verpflegung(jahr, t);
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
          {kontoSchon.length ? (
            <Meldung art="info" text={`Für ${jahr} gibt es schon ${kontoSchon.length === 1 ? 'einen Kontoführungs-Eintrag' : `${kontoSchon.length} Kontoführungs-Einträge`} (${formatEuro(kontoSchon.reduce((s, b) => s + b.betragCent, 0))}). Die Pauschale gibt es nur einmal im Jahr.`} />
          ) : null}
          <Knopf titel={kontoSchon.length ? 'Schon gespeichert' : `${formatEuro(ko.betragCent)} als Eintrag speichern`} farbe={farbe} symbol="check" onPress={() => speichern(eingabe('konto', ko.betragCent, ko.beschreibung))} deaktiviert={laeuft || kontoSchon.length > 0} />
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
          <T art="ueberschrift">Verpflegungsmehraufwand</T>
          <Segment
            optionen={[{ wert: 'reisekosten', titel: 'Dienstreise' }, { wert: 'dhh', titel: 'Doppelter Haushalt' }]}
            wert={vpArt}
            onChange={setVpArt}
            farbe={farbe}
          />
          <T art="klein">
            {vpArt === 'dhh'
              ? 'Nur für die ersten drei Monate am neuen Beschäftigungsort (§ 9 Abs. 4a Satz 12 EStG). Volle Tage am Beschäftigungsort zählen als 24-Stunden-Tage.'
              : 'Tage mit mehr als 8 Stunden weg von Wohnung und erster Tätigkeitsstätte, An- und Abreisetage mehrtägiger Reisen, volle 24-Stunden-Tage.'}
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="> 8 Std." value={vp.tage8h} onChangeText={(v) => setVp({ ...vp, tage8h: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="An/Ab" value={vp.anAbreise} onChangeText={(v) => setVp({ ...vp, anAbreise: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="24 Std." value={vp.tage24h} onChangeText={(v) => setVp({ ...vp, tage24h: v })} keyboardType="number-pad" />
          </View>
          <T art="klein">Gestellte Mahlzeiten an kurzen Tagen (über 8 Std., An-/Abreise), Anzahl:</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="Frühstück" value={vp.kF} onChangeText={(v) => setVp({ ...vp, kF: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Mittag" value={vp.kM} onChangeText={(v) => setVp({ ...vp, kM: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Abend" value={vp.kA} onChangeText={(v) => setVp({ ...vp, kA: v })} keyboardType="number-pad" />
          </View>
          <T art="klein">Gestellte Mahlzeiten an 24-Stunden-Tagen, Anzahl:</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="Frühstück" value={vp.gF} onChangeText={(v) => setVp({ ...vp, gF: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Mittag" value={vp.gM} onChangeText={(v) => setVp({ ...vp, gM: v })} keyboardType="number-pad" />
            <Feld style={{ flex: 1 }} label="Abend" value={vp.gA} onChangeText={(v) => setVp({ ...vp, gA: v })} keyboardType="number-pad" />
          </View>
          <T art="klein">Die Kürzung ist je Tag auf die Tagespauschale begrenzt. Gab es an einem kurzen Tag zwei oder mehr Mahlzeiten, rechne diesen Tag getrennt, dann stimmt die Begrenzung genau.</T>
          {vpFehler ? <Meldung text={vpFehler} /> : null}
          {vpErg ? <T art="klein">{vpErg.rechenweg}</T> : null}
          <Knopf titel={vpErg ? `${formatEuro(vpErg.betragCent)} speichern` : 'Speichern'} farbe={farbe} symbol="check" deaktiviert={!vpErg || vpErg.betragCent === 0 || laeuft} onPress={() => vpErg && speichern(eingabe(vpArt, vpErg.betragCent, vpArt === 'dhh' ? `${vpErg.beschreibung} (doppelte Haushaltsführung)` : vpErg.beschreibung))} />
        </Karte>

        <Karte akzentFarbe={akzent(f, 'arbeitnehmer').flaeche}>
          <T art="ueberschrift">AfA Arbeitsmittel (Arbeitnehmer, §18)</T>
          <T art="klein">Arbeitsmittel über {formatEuro(gwgGrenzeBruttoCent(jahr))} (brutto) und Geräte der selbständigen Tätigkeit aus dem Anlagenverzeichnis. Ein Tipp legt nur diese AfA-Einträge für {jahr} an oder bringt sie auf den neuesten Stand; die Vermietung bleibt unberührt.</T>
          <Knopf titel={`AfA Arbeitsmittel ${jahr} erzeugen`} symbol="refresh-cw" onPress={() => afa('anlagen')} beschaeftigt={laeuft} farbe={akzent(f, 'arbeitnehmer').flaeche} />
          <Knopf titel="Anlagenverzeichnis" art="sekundaer" symbol="list" onPress={() => router.push('/anlagen')} />
        </Karte>
        <Karte akzentFarbe={akzent(f, 'vuv').flaeche}>
          <T art="ueberschrift">AfA Gebäude (Vermietung)</T>
          <T art="klein">Gebäude-AfA aus den Kaufdaten der Objekte. Ein Tipp legt nur diese AfA-Einträge für {jahr} an; Arbeitsmittel bleiben unberührt.</T>
          <Knopf titel={`Gebäude-AfA ${jahr} erzeugen`} symbol="refresh-cw" onPress={() => afa('gebaeude')} beschaeftigt={laeuft} farbe={akzent(f, 'vuv').flaeche} />
        </Karte>
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
