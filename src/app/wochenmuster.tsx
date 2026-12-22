/**
 * Wochenmuster mit Kalender (SPEC 8.3): Bürotage und Homeoffice-Tage je Person und Jahr zählen,
 * Pendler- und Homeoffice-Pauschale berechnen und als Jahreseinträge übernehmen.
 */
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import type { PersonId } from '../domain/typen';
import {
  berechneWochenmuster, MUSTER_VORLAGE, tageDesJahres, type Abwesenheit, type AbwesenheitArt, type TagArt, type TagAusnahme, type TagInfo, type Wochenmuster,
} from '../domain/wochenmuster';
import {
  ladeAbwesenheiten, ladeTagAusnahmen, ladeWochenmuster, loescheAbwesenheit, loescheWochenmuster, setzeTagAusnahme, speichereAbwesenheit, speichereWochenmuster, uebernehmeWochenmuster,
} from '../db/wochenmuster';
import { useApp } from '../ui/AppZustand';
import { fehlerText, useJahresdaten } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, KeineBeratung, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { akzent, TIPPFLAECHE, useFarben } from '../ui/theme';

const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WT_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const ART_TEXT: Record<TagArt, string> = { B: 'Büro', H: 'Homeoffice', F: 'frei' };
const NAECHSTE: Record<TagArt, TagArt> = { B: 'H', H: 'F', F: 'B' };
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

interface MusterEntwurf {
  id?: string;
  tage: string;
  km: string;
  ab: string;
  bis: string;
  keinAnderer: boolean;
  pkw: boolean;
}

export default function WochenmusterSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'arbeitnehmer').flaeche;
  const { umgebung, haushalt, jahr, personFilter, datenGeaendert } = useApp();
  const { daten } = useJahresdaten();
  const [person, setPerson] = useState<PersonId>(personFilter === 'B' ? 'B' : 'A');
  const [muster, setMuster] = useState<Wochenmuster[]>([]);
  const [abw, setAbw] = useState<Abwesenheit[]>([]);
  const [ausnahmen, setAusnahmen] = useState<TagAusnahme[]>([]);
  const [entwurf, setEntwurf] = useState<MusterEntwurf | null>(null);
  const [neueAbw, setNeueAbw] = useState({ von: '', bis: '', art: 'urlaub' as AbwesenheitArt });
  const [monat, setMonat] = useState(0);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  const laden = useCallback(async () => {
    try {
      const [m, a, t] = await Promise.all([ladeWochenmuster(umgebung.db), ladeAbwesenheiten(umgebung.db), ladeTagAusnahmen(umgebung.db, jahr)]);
      setMuster(m);
      setAbw(a);
      setAusnahmen(t);
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, jahr]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );

  const tage = useMemo(
    () => (haushalt ? tageDesJahres(jahr, person, haushalt.bundesland, muster, abw, ausnahmen) : []),
    [haushalt, jahr, person, muster, abw, ausnahmen],
  );
  const ergebnis = useMemo(() => berechneWochenmuster(jahr, tage), [jahr, tage]);
  if (!haushalt) return null;

  const tun = async (f: () => Promise<unknown>, erfolg?: string) => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      await f();
      await laden();
      if (erfolg) setMeldung({ text: erfolg, art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const musterSpeichern = () => {
    if (!entwurf) return;
    const ab = parseDeutschesDatum(entwurf.ab);
    const bis = entwurf.bis.trim() ? parseDeutschesDatum(entwurf.bis) : undefined;
    const km = entwurf.km.trim() === '' ? 0 : Number(entwurf.km.replace(',', '.'));
    if (!ab || bis === null) return setMeldung({ text: 'Bitte die Daten als TT.MM.JJJJ eingeben.', art: 'fehler' });
    if (!Number.isInteger(km)) return setMeldung({ text: 'Entfernung: bitte volle Kilometer (abgerundet).', art: 'fehler' });
    tun(async () => {
      await speichereWochenmuster(umgebung, { id: entwurf.id, person, gueltigAb: ab, gueltigBis: bis, tage: entwurf.tage, entfernungKm: km, keinAndererArbeitsplatz: entwurf.keinAnderer, eigenerPkw: entwurf.pkw });
      setEntwurf(null);
    }, 'Wochenmuster gespeichert.');
  };

  const abwSpeichern = () => {
    const von = parseDeutschesDatum(neueAbw.von);
    const bis = parseDeutschesDatum(neueAbw.bis || neueAbw.von);
    if (!von || !bis) return setMeldung({ text: 'Bitte die Daten als TT.MM.JJJJ eingeben.', art: 'fehler' });
    tun(async () => {
      await speichereAbwesenheit(umgebung, { person, von, bis, art: neueAbw.art });
      setNeueAbw({ von: '', bis: '', art: neueAbw.art });
    });
  };

  const tagTippen = (t: TagInfo) =>
    tun(async () => {
      // Tippen: Büro → Homeoffice → frei → Büro; zurück auf das Muster, wenn das wieder passt
      const neu = NAECHSTE[t.art];
      const ohneAusnahme = tageDesJahres(jahr, person, haushalt.bundesland, muster, abw, ausnahmen.filter((a) => !(a.person === person && a.datum === t.datum))).find((x) => x.datum === t.datum);
      await setzeTagAusnahme(umgebung.db, person, t.datum, ohneAusnahme?.art === neu ? null : neu);
    });

  const uebernehmen = () => {
    const los = () =>
      tun(async () => {
        await uebernehmeWochenmuster(umgebung, person, jahr, {
          fahrtCent: ergebnis.fahrtCent,
          homeofficeCent: ergebnis.homeofficeCent,
          beschreibungFahrt: ergebnis.beschreibungFahrt,
          beschreibungHomeoffice: ergebnis.beschreibungHomeoffice,
        });
        datenGeaendert();
      }, `Übernommen: Fahrtkosten ${formatEuro(ergebnis.fahrtCent)}, Homeoffice ${formatEuro(ergebnis.homeofficeCent)} (Einträge vom 31.12.${jahr}).`);
    const frage = `Für ${jahr} je einen Eintrag „Fahrtkosten“ und „Homeoffice“ anlegen bzw. aktualisieren?${vonHandText ? `\n\n${vonHandText}` : ''}`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(frage)) los();
      return;
    }
    Alert.alert('Ergebnis übernehmen', frage, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Übernehmen', onPress: los },
    ]);
  };

  const eigeneMuster = muster.filter((m) => m.person === person);
  const eigeneAbw = abw.filter((a) => a.person === person && a.von <= `${jahr}-12-31` && a.bis >= `${jahr}-01-01`);
  // Von Hand erfasste Fahrt-/Homeoffice-Einträge (nicht aus dem Wochenmuster): Gefahr der Doppelzählung
  const vonHand = daten.buchungen.filter(
    (b) => !b.geloeschtAm && !b.rechner && b.steuerjahr === jahr && b.einkunftsart === 'arbeitnehmer' && b.person === person && (b.kategorie === 'fahrt' || b.kategorie === 'homeoffice'),
  );
  const vonHandText = vonHand.length
    ? `Von Hand erfasst für ${jahr}: ${vonHand.map((b) => `${b.kategorie === 'fahrt' ? 'Fahrtkosten' : 'Homeoffice'} ${formatEuro(b.betragCent)}${b.beschreibung ? ` („${b.beschreibung}“)` : ''}`).join(', ')}. Diese Einträge zählen zusätzlich zum Wochenmuster. Lösche sie, wenn sie dieselben Tage betreffen.`
    : null;
  const monatTage = tage.filter((t) => Number(t.datum.slice(5, 7)) === monat + 1);
  const leerVorne = monatTage.length ? (new Date(Date.UTC(jahr, monat, 1)).getUTCDay() + 6) % 7 : 0;
  const zelleFarbe = (a: TagArt) => (a === 'B' ? farbe : a === 'H' ? f.slate : f.paperRaised);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Wochenmuster {jahr}</T>
        <T art="klein">
          Je Tag gibt es entweder die Pendlerpauschale (Büro) oder die Homeoffice-Pauschale. Feiertage in {haushalt.bundesland} und Abwesenheiten zählen nicht. Einzelne Tage stellst du im Kalender um.
        </T>
        {haushalt.personen.length > 1 ? (
          <Segment optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: p.name }))} wert={person} onChange={setPerson} farbe={farbe} />
        ) : null}
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}

        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Ergebnis {jahr}</T>
          <T>
            {ergebnis.buerotage} Bürotage · {ergebnis.homeofficeTage} Homeoffice-Tage
          </T>
          <T art="textFett">Pendlerpauschale {formatEuro(ergebnis.fahrtCent)}</T>
          <T art="klein">{ergebnis.rechenwegFahrt}</T>
          <T art="textFett">Homeoffice-Pauschale {formatEuro(ergebnis.homeofficeCent)}</T>
          <T art="klein">{ergebnis.rechenwegHomeoffice}</T>
          {ergebnis.buerotageOhneMuster ? (
            <Meldung
              art="fehler"
              text={`${ergebnis.buerotageOhneMuster} ${ergebnis.buerotageOhneMuster === 1 ? 'Bürotag liegt' : 'Bürotage liegen'} außerhalb jedes Musters und ${ergebnis.buerotageOhneMuster === 1 ? 'zählt' : 'zählen'} mit 0 km. Lege für diese Zeit ein Muster mit der Entfernung an.`}
            />
          ) : null}
          {vonHandText ? <Meldung art="info" text={vonHandText} /> : null}
          <Knopf titel="Als Einträge übernehmen" symbol="check" farbe={farbe} onPress={uebernehmen} deaktiviert={laeuft || eigeneMuster.length === 0} />
        </Karte>

        <Karte>
          <T art="ueberschrift">Muster</T>
          {eigeneMuster.length === 0 && !entwurf ? <T art="klein">Noch kein Wochenmuster. Lege eins an, z. B. 3 Tage Büro, 2 Tage Homeoffice.</T> : null}
          {eigeneMuster.map((m) => (
            <View key={m.id} style={{ gap: 4 }}>
              <T art="textFett">
                ab {formatDeutschesDatum(m.gueltigAb)}
                {m.gueltigBis ? ` bis ${formatDeutschesDatum(m.gueltigBis)}` : ''}
              </T>
              <T art="klein">
                {[...m.tage].map((c, i) => `${WT[i]} ${ART_TEXT[c as TagArt]}`).join(', ')} · {m.entfernungKm} km · {m.eigenerPkw ? 'eigener Pkw' : 'ohne eigenen Pkw'}
                {m.keinAndererArbeitsplatz ? ' · kein anderer Arbeitsplatz' : ''}
              </T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Knopf
                  titel="Ändern"
                  art="sekundaer"
                  style={{ flex: 1 }}
                  onPress={() => setEntwurf({ id: m.id, tage: m.tage, km: String(m.entfernungKm), ab: formatDeutschesDatum(m.gueltigAb), bis: m.gueltigBis ? formatDeutschesDatum(m.gueltigBis) : '', keinAnderer: m.keinAndererArbeitsplatz, pkw: m.eigenerPkw })}
                />
                <Knopf titel="Löschen" art="leise" farbe={f.seal} style={{ flex: 1 }} onPress={async () => {
                    if (await bestaetige('Muster löschen?', 'Das Wochenmuster wird endgültig gelöscht. Bereits übernommene Einträge bleiben, bis du erneut übernimmst.')) {
                      tun(() => loescheWochenmuster(umgebung.db, m.id), 'Muster gelöscht.');
                    }
                  }} />
              </View>
            </View>
          ))}
          {entwurf ? (
            <View style={{ gap: 12 }}>
              <T art="textFett">Wochentage (antippen zum Wechseln)</T>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {[...entwurf.tage].map((c, i) => (
                  <Pressable
                    key={i}
                    onPress={() => setEntwurf({ ...entwurf, tage: entwurf.tage.slice(0, i) + NAECHSTE[c as TagArt] + entwurf.tage.slice(i + 1) })}
                    accessibilityRole="button"
                    accessibilityLabel={`${WT_LANG[i]}: ${ART_TEXT[c as TagArt]}`}
                    accessibilityHint="Tippen wechselt zwischen Büro, Homeoffice und frei"
                    style={{ flex: 1, minHeight: TIPPFLAECHE + 12, borderRadius: 10, borderWidth: 1, borderColor: f.hairline, backgroundColor: zelleFarbe(c as TagArt), alignItems: 'center', justifyContent: 'center' }}
                  >
                    <T art="klein" farbe={c === 'F' ? f.ink : f.aufAkzent}>
                      {WT[i]}
                    </T>
                    <T art="textFett" farbe={c === 'F' ? f.ink : f.aufAkzent}>
                      {c === 'B' ? 'Büro' : c === 'H' ? 'HO' : '–'}
                    </T>
                  </Pressable>
                ))}
              </View>
              <Feld label="Einfache Entfernung in vollen km" value={entwurf.km} onChangeText={(v) => setEntwurf({ ...entwurf, km: v })} keyboardType="number-pad" placeholder="z. B. 25" hinweis="Kürzeste Straßenverbindung zur ersten Tätigkeitsstätte, angefangene km zählen nicht." />
              <Feld label="Gültig ab (TT.MM.JJJJ)" value={entwurf.ab} onChangeText={(v) => setEntwurf({ ...entwurf, ab: v })} />
              <Feld label="Gültig bis (optional)" value={entwurf.bis} onChangeText={(v) => setEntwurf({ ...entwurf, bis: v })} placeholder="leer = unbegrenzt" />
              <Schalter titel="Mit eigenem oder überlassenem Pkw" wert={entwurf.pkw} onChange={(w) => setEntwurf({ ...entwurf, pkw: w })} hinweis="Ohne Pkw (Bahn, Rad, Fahrgemeinschaft als Mitfahrer) höchstens 4.500 € im Jahr." />
              <Schalter
                titel="Mir steht dauerhaft kein anderer Arbeitsplatz zur Verfügung"
                wert={entwurf.keinAnderer}
                onChange={(w) => setEntwurf({ ...entwurf, keinAnderer: w })}
                hinweis="Nur dann gibt es die Homeoffice-Pauschale auch an Tagen mit Fahrt ins Büro (§ 4 Abs. 5 Satz 1 Nr. 6c Satz 2 EStG)."
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Knopf titel="Abbrechen" art="sekundaer" style={{ flex: 1 }} onPress={() => setEntwurf(null)} />
                <Knopf titel="Speichern" symbol="check" farbe={farbe} style={{ flex: 1 }} onPress={musterSpeichern} beschaeftigt={laeuft} />
              </View>
            </View>
          ) : (
            <Knopf
              titel="Neues Wochenmuster"
              symbol="plus"
              art="sekundaer"
              onPress={() => setEntwurf({ tage: MUSTER_VORLAGE, km: '', ab: formatDeutschesDatum(`${jahr}-01-01`), bis: '', keinAnderer: false, pkw: true })}
            />
          )}
        </Karte>

        <Karte>
          <T art="ueberschrift">Urlaub, Krankheit, sonstige Abwesenheit</T>
          {eigeneAbw.map((a) => (
            <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T style={{ flex: 1 }}>
                {formatDeutschesDatum(a.von)} – {formatDeutschesDatum(a.bis)} · {a.art === 'urlaub' ? 'Urlaub' : a.art === 'krank' ? 'krank' : 'sonstiges'}
              </T>
              <Knopf titel="Löschen" art="leise" farbe={f.seal} onPress={async () => {
                  if (await bestaetige('Abwesenheit löschen?', `${formatDeutschesDatum(a.von)} – ${formatDeutschesDatum(a.bis)} wird endgültig gelöscht.`)) tun(() => loescheAbwesenheit(umgebung.db, a.id));
                }} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld style={{ flex: 1 }} label="Von" value={neueAbw.von} onChangeText={(v) => setNeueAbw({ ...neueAbw, von: v })} placeholder="TT.MM.JJJJ" />
            <Feld style={{ flex: 1 }} label="Bis" value={neueAbw.bis} onChangeText={(v) => setNeueAbw({ ...neueAbw, bis: v })} placeholder="TT.MM.JJJJ" />
          </View>
          <Segment
            optionen={[
              { wert: 'urlaub' as AbwesenheitArt, titel: 'Urlaub' },
              { wert: 'krank' as AbwesenheitArt, titel: 'Krank' },
              { wert: 'sonstiges' as AbwesenheitArt, titel: 'Sonstiges' },
            ]}
            wert={neueAbw.art}
            onChange={(a) => setNeueAbw({ ...neueAbw, art: a })}
          />
          <Knopf titel="Abwesenheit hinzufügen" symbol="plus" art="sekundaer" onPress={abwSpeichern} deaktiviert={laeuft} />
        </Karte>

        <Karte>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Knopf titel="‹" beschriftung="Vormonat" art="leise" onPress={() => setMonat((monat + 11) % 12)} />
            <T art="ueberschrift">
              {MONATE[monat]} {jahr}
            </T>
            <Knopf titel="›" beschriftung="Nächster Monat" art="leise" onPress={() => setMonat((monat + 1) % 12)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {WT.map((w) => (
              <View key={w} style={{ width: `${100 / 7}%`, alignItems: 'center' }}>
                <T art="klein">{w}</T>
              </View>
            ))}
            {Array.from({ length: leerVorne }, (_, i) => (
              <View key={`l${i}`} style={{ width: `${100 / 7}%` }} />
            ))}
            {monatTage.map((t) => (
              <View key={t.datum} style={{ width: `${100 / 7}%`, padding: 2 }}>
                <Pressable
                  onPress={() => tagTippen(t)}
                  disabled={laeuft}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatDeutschesDatum(t.datum)}: ${ART_TEXT[t.art]}${t.feiertag ? `, ${t.feiertag}` : ''}${t.grund === 'abwesend' ? ', abwesend' : ''}${t.grund === 'ausnahme' ? ', umgestellt' : ''}`}
                  accessibilityHint="Tippen wechselt zwischen Büro, Homeoffice und frei"
                  style={{ minHeight: TIPPFLAECHE, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: zelleFarbe(t.art), borderWidth: t.grund === 'ausnahme' ? 2 : 1, borderColor: t.grund === 'ausnahme' ? f.seal : f.hairline }}
                >
                  <T art="textFett" farbe={t.art === 'F' ? (t.feiertag || t.grund === 'abwesend' ? f.seal : f.inkSoft) : f.aufAkzent}>
                    {Number(t.datum.slice(8))}
                  </T>
                </Pressable>
              </View>
            ))}
          </View>
          <T art="klein">Farbe: Büro gold, Homeoffice blau, frei hell. Rot umrandet = einzeln umgestellt, rote Zahl = Feiertag oder abwesend.</T>
        </Karte>
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
