/**
 * Anlagenverzeichnis (SPEC 8.3): Arbeitsmittel über der GWG-Grenze und Geräte der selbständigen
 * Tätigkeit, Abschreibung über die Nutzungsdauer laut AfA-Tabelle bzw. BMF-Schreiben.
 */
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { centZuEingabe, formatEuro, formatProzent, parseEuroEingabe, parseProzentEingabe } from '../domain/geld';
import { afaAnlage, GERAETEKLASSEN, gwgGrenzeBruttoCent, type Wirtschaftsgut } from '../domain/rechner';
import type { PersonId } from '../domain/typen';
import { erzeugeAfa, ladeWirtschaftsgueter, loescheWirtschaftsgut, speichereWirtschaftsgut } from '../db/anlagen';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { DatumFeld } from '../ui/DatumFeld';
import { Feld, Karte, KeineBeratung, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';

interface Entwurf {
  id?: string;
  einkunftsart: Wirtschaftsgut['einkunftsart'];
  person: PersonId;
  bezeichnung: string;
  art: string;
  datum: string;
  kosten: string;
  anteil: string;
  nd: string;
  begruendung: string;
  abgang: string;
}

export default function AnlagenSeite() {
  const f = useFarben();
  const p = useLocalSearchParams<{ bezeichnung?: string; kosten?: string; datum?: string; einkunftsart?: string; person?: string; anteil?: string }>();
  const { umgebung, haushalt, jahr, datenGeaendert, einstellungen } = useApp();
  const [liste, setListe] = useState<Wirtschaftsgut[]>([]);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const neu = (): Entwurf => ({
    einkunftsart: p.einkunftsart === 'par18' ? 'par18' : 'arbeitnehmer',
    person: p.person === 'B' ? 'B' : 'A',
    bezeichnung: p.bezeichnung ?? '',
    art: 'computer',
    datum: p.datum ? formatDeutschesDatum(p.datum) : '',
    kosten: p.kosten ? centZuEingabe(Number(p.kosten)) : '',
    anteil: p.anteil && /^\d+$/.test(p.anteil) ? formatProzent(Number(p.anteil)).replace(' %', '') : '100',
    nd: '1',
    begruendung: '',
    abgang: '',
  });
  const [entwurf, setEntwurf] = useState<Entwurf | null>(() => (p.bezeichnung || p.kosten ? neu() : null));

  const laden = useCallback(async () => {
    try {
      setListe(await ladeWirtschaftsgueter(umgebung.db));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );
  if (!haushalt) return null;

  const klasse = (id: string) => GERAETEKLASSEN.find((k) => k.id === id);
  const speichern = async () => {
    if (!entwurf || laeuft) return;
    const datum = parseDeutschesDatum(entwurf.datum);
    const abgang = entwurf.abgang.trim() ? parseDeutschesDatum(entwurf.abgang) : undefined;
    const kosten = parseEuroEingabe(entwurf.kosten);
    const anteil = parseProzentEingabe(entwurf.anteil);
    const nd = Number(entwurf.nd);
    if (!datum || abgang === null) return setMeldung({ text: 'Bitte die Daten als TT.MM.JJJJ eingeben.', art: 'fehler' });
    if (kosten === null || anteil === null) return setMeldung({ text: 'Bitte Kosten und Anteil prüfen.', art: 'fehler' });
    const vorschlag = klasse(entwurf.art)?.nutzungsdauerJahre;
    if (entwurf.art !== 'sonstiges' && vorschlag !== nd && !entwurf.begruendung.trim()) {
      return setMeldung({ text: `Die Nutzungsdauer weicht von ${vorschlag} Jahren laut AfA-Tabelle/BMF ab. Bitte eine Begründung eintragen.`, art: 'fehler' });
    }
    if (entwurf.art === 'sonstiges' && !entwurf.begruendung.trim()) {
      return setMeldung({ text: 'Bei „Sonstiges“ bitte die Nutzungsdauer begründen (z. B. Zeile der AfA-Tabelle).', art: 'fehler' });
    }
    setLaeuft(true);
    setMeldung(null);
    try {
      await speichereWirtschaftsgut(umgebung, {
        id: entwurf.id, einkunftsart: entwurf.einkunftsart, person: entwurf.person, bezeichnung: entwurf.bezeichnung, art: entwurf.art,
        anschaffungsdatum: datum, kostenCent: kosten, anteilProzent: anteil, nutzungsdauerJahre: nd, begruendung: entwurf.begruendung, ausgeschiedenAm: abgang,
      });
      setEntwurf(null);
      await laden();
      datenGeaendert();
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
      setLaeuft(false);
      return;
    }
    try {
      // Bereits erzeugte AfA-Jahre sofort nachziehen (E-49)
      const r = await erzeugeAfa(umgebung, undefined, 'anlagen');
      datenGeaendert();
      setMeldung({
        text: `Gespeichert.${r.geaendert ? ` ${r.geaendert} vorhandene AfA-Einträge angepasst.` : ''} Mit „AfA für ${jahr} erzeugen“ entsteht der Eintrag für ${jahr}.`,
        art: 'info',
      });
    } catch (e) {
      setMeldung({ text: `Gespeichert. Die vorhandenen AfA-Einträge konnten aber nicht angepasst werden: ${fehlerText(e)} Bitte „AfA erzeugen“ tippen.`, art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const loeschen = async (w: Wirtschaftsgut) => {
    if (laeuft) return;
    if (!(await bestaetige(`„${w.bezeichnung}“ löschen?`, 'Das Wirtschaftsgut wird aus dem Anlagenverzeichnis entfernt. Seine AfA-Einträge wandern in den Papierkorb.'))) return;
    setLaeuft(true);
    try {
      await loescheWirtschaftsgut(umgebung, w.id);
      await laden();
      datenGeaendert();
      setMeldung({ text: 'Gelöscht. Die zugehörigen AfA-Einträge liegen im Papierkorb.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const afaErzeugen = async () => {
    if (laeuft) return;
    setLaeuft(true);
    setMeldung(null);
    try {
      const r = await erzeugeAfa(umgebung, jahr, 'anlagen');
      datenGeaendert();
      setMeldung({ text: r.geaendert ? `${r.geaendert} AfA-Eintrag/Einträge angelegt oder aktualisiert.` : 'Die AfA-Einträge waren schon aktuell.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setLaeuft(false);
    }
  };

  const module = (['arbeitnehmer', 'par18'] as const).filter((m) => einstellungen.aktiveModule.includes(m));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="klein">
          Was über {formatEuro(gwgGrenzeBruttoCent(jahr))} brutto kostet, wird über die Nutzungsdauer abgeschrieben. Computer, Tablets, Peripherie und Software: 1 Jahr (BMF-Schreiben, Wahlrecht). Smartphones fallen nicht darunter, für sie gelten 5 Jahre.
        </T>
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {liste.map((w) => (
          <Karte key={w.id} akzentFarbe={akzent(f, w.einkunftsart).flaeche}>
            <T art="textFett">{w.bezeichnung}</T>
            <T art="klein">
              {formatDeutschesDatum(w.anschaffungsdatum)} · {formatEuro(w.kostenCent)} · {w.nutzungsdauerJahre} {w.nutzungsdauerJahre === 1 ? 'Jahr' : 'Jahre'} · Anteil {formatProzent(w.anteilProzent)}
              {haushalt.personen.length > 1 ? ` · ${haushalt.personen.find((x) => x.id === w.person)?.name}` : ''}
              {w.ausgeschiedenAm ? ` · ausgeschieden ${formatDeutschesDatum(w.ausgeschiedenAm)}` : ''}
            </T>
            <T art="klein">AfA {jahr}: {formatEuro(afaAnlage(w, jahr))} (davon beruflich {formatEuro(Math.round((afaAnlage(w, jahr) * w.anteilProzent) / 10000))})</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Knopf
                titel="Ändern"
                art="sekundaer"
                style={{ flex: 1 }}
                onPress={() =>
                  setEntwurf({
                    id: w.id, einkunftsart: w.einkunftsart, person: w.person, bezeichnung: w.bezeichnung, art: w.art, datum: formatDeutschesDatum(w.anschaffungsdatum),
                    kosten: centZuEingabe(w.kostenCent), anteil: formatProzent(w.anteilProzent).replace(' %', ''), nd: String(w.nutzungsdauerJahre), begruendung: w.begruendung,
                    abgang: w.ausgeschiedenAm ? formatDeutschesDatum(w.ausgeschiedenAm) : '',
                  })
                }
              />
              <Knopf titel="Löschen" art="leise" farbe={f.seal} style={{ flex: 1 }} onPress={() => loeschen(w)} />
            </View>
          </Karte>
        ))}
        {liste.length === 0 && !entwurf ? <T art="klein">Noch nichts im Anlagenverzeichnis.</T> : null}
        {entwurf ? (
          <Karte>
            <T art="ueberschrift">{entwurf.id ? 'Wirtschaftsgut ändern' : 'Neues Wirtschaftsgut'}</T>
            {module.length > 1 ? (
              <Segment
                optionen={[{ wert: 'arbeitnehmer' as const, titel: 'Arbeitnehmer' }, { wert: 'par18' as const, titel: '§ 18' }]}
                wert={entwurf.einkunftsart}
                onChange={(e) => setEntwurf({ ...entwurf, einkunftsart: e })}
              />
            ) : null}
            {haushalt.personen.length > 1 ? (
              <Segment optionen={haushalt.personen.map((x) => ({ wert: x.id, titel: x.name }))} wert={entwurf.person} onChange={(x) => setEntwurf({ ...entwurf, person: x })} />
            ) : null}
            <Feld label="Bezeichnung" value={entwurf.bezeichnung} onChangeText={(v) => setEntwurf({ ...entwurf, bezeichnung: v })} placeholder="z. B. Notebook" maxLength={80} />
            <T art="textFett">Art</T>
            {GERAETEKLASSEN.map((k) => (
              <Knopf
                key={k.id}
                titel={`${k.name} · ${k.nutzungsdauerJahre} J.`}
                art={entwurf.art === k.id ? 'primaer' : 'leise'}
                onPress={() => setEntwurf({ ...entwurf, art: k.id, nd: String(k.nutzungsdauerJahre) })}
                hinweis={k.quelle}
              />
            ))}
            <T art="klein">{klasse(entwurf.art)?.quelle}</T>
            <DatumFeld label="Anschaffungsdatum" value={entwurf.datum} onChange={(v) => setEntwurf({ ...entwurf, datum: v })} />
            <Feld label="Kosten brutto in Euro" value={entwurf.kosten} onChangeText={(v) => setEntwurf({ ...entwurf, kosten: v })} keyboardType="decimal-pad" />
            <Feld label="Beruflicher Anteil in %" value={entwurf.anteil} onChangeText={(v) => setEntwurf({ ...entwurf, anteil: v })} keyboardType="decimal-pad" />
            <Feld label="Nutzungsdauer in Jahren" value={entwurf.nd} onChangeText={(v) => setEntwurf({ ...entwurf, nd: v })} keyboardType="number-pad" />
            <Feld label="Begründung (nur bei abweichender Nutzungsdauer)" value={entwurf.begruendung} onChangeText={(v) => setEntwurf({ ...entwurf, begruendung: v })} />
            <Feld label="Ausgeschieden am (optional)" value={entwurf.abgang} onChangeText={(v) => setEntwurf({ ...entwurf, abgang: v })} placeholder="Verkauf, Defekt, Schenkung" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Knopf titel="Abbrechen" art="sekundaer" style={{ flex: 1 }} onPress={() => setEntwurf(null)} />
              <Knopf titel="Speichern" symbol="check" style={{ flex: 1 }} onPress={speichern} beschaeftigt={laeuft} />
            </View>
          </Karte>
        ) : (
          <Knopf titel="Wirtschaftsgut hinzufügen" symbol="plus" art="sekundaer" onPress={() => setEntwurf(neu())} />
        )}
        {liste.length > 0 ? <Knopf titel={`AfA für ${jahr} erzeugen`} symbol="refresh-cw" onPress={afaErzeugen} beschaeftigt={laeuft} /> : null}
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
