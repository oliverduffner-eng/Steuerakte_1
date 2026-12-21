/** Vorauszahlungen je Quartal (Wunsch Oli, 20.12.2026): ESt, Soli, KiSt laut Vorauszahlungsbescheid. */
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { formatDeutschesDatum } from '../domain/datum';
import { vorauszahlungstermine } from '../domain/fristen';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import type { Zuordnung } from '../domain/typen';
import { ladeVorauszahlungen, speichereVorauszahlungen, summeVorauszahlungen, type Vorauszahlung } from '../db/vorauszahlungen';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

type Feldname = 'est' | 'soli' | 'kist';
type Entwurf = Record<1 | 2 | 3 | 4, Record<Feldname, string>>;
const QUARTALE = [1, 2, 3, 4] as const;

function leer(): Entwurf {
  return { 1: { est: '', soli: '', kist: '' }, 2: { est: '', soli: '', kist: '' }, 3: { est: '', soli: '', kist: '' }, 4: { est: '', soli: '', kist: '' } };
}

export default function VorauszahlungenSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const zusammen = haushalt?.veranlagung === 'zusammen' && haushalt.personen.length > 1;
  // Erst nach Laden des Haushalts steht fest, ob „gemeinsam“ der Standard ist.
  const [personWahl, setPersonWahl] = useState<Zuordnung | null>(null);
  const person: Zuordnung = personWahl ?? (zusammen ? 'gemeinsam' : 'A');
  const geladen = useRef<string>(JSON.stringify(leer()));
  const [alle, setAlle] = useState<Vorauszahlung[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf>(leer);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  useEffect(() => {
    let ab = false;
    ladeVorauszahlungen(umgebung.db, jahr)
      .then((l) => {
        if (ab) return;
        setAlle(l);
        const e = leer();
        for (const v of l.filter((x) => x.person === person)) {
          e[v.quartal] = { est: v.estCent ? centZuEingabe(v.estCent) : '', soli: v.soliCent ? centZuEingabe(v.soliCent) : '', kist: v.kistCent ? centZuEingabe(v.kistCent) : '' };
        }
        geladen.current = JSON.stringify(e);
        setEntwurf(e);
      })
      .catch((e) => !ab && setMeldung({ text: fehlerText(e), art: 'fehler' }));
    return () => {
      ab = true;
    };
  }, [umgebung.db, jahr, person]);

  if (!haushalt) return null;
  const termine = vorauszahlungstermine(jahr, haushalt.bundesland);

  const speichern = async () => {
    setMeldung(null);
    const liste: Vorauszahlung[] = [];
    for (const q of QUARTALE) {
      const w = (s: string) => (s.trim() === '' ? 0 : parseEuroEingabe(s));
      const est = w(entwurf[q].est);
      const soli = w(entwurf[q].soli);
      const kist = w(entwurf[q].kist);
      if (est === null || soli === null || kist === null) {
        setMeldung({ text: `Bitte die Beträge im ${q}. Quartal prüfen (z. B. 1.250,00).`, art: 'fehler' });
        return;
      }
      liste.push({ jahr, quartal: q, person, estCent: est, soliCent: soli, kistCent: kist });
    }
    setSpeichert(true);
    try {
      await speichereVorauszahlungen(umgebung.db, liste);
      geladen.current = JSON.stringify(entwurf);
      setAlle(await ladeVorauszahlungen(umgebung.db, jahr));
      datenGeaendert();
      setMeldung({ text: 'Vorauszahlungen gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const personWechseln = async (p: Zuordnung) => {
    if (JSON.stringify(entwurf) !== geladen.current && !(await bestaetige('Änderungen verwerfen?', 'Die Eingaben für diese Person sind noch nicht gespeichert.', 'Verwerfen'))) return;
    setPersonWahl(p);
  };

  const summe = summeVorauszahlungen(alle, person);
  const setze = (q: 1 | 2 | 3 | 4, k: Feldname, v: string) => setEntwurf({ ...entwurf, [q]: { ...entwurf[q], [k]: v } });

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Vorauszahlungen {jahr}</T>
        <T art="klein">Beträge laut Vorauszahlungsbescheid. Sie werden bei der Steuerberechnung (ab Phase 5) angerechnet.</T>
        {!zusammen && haushalt.personen.length > 1 ? (
          <Segment optionen={haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: p.name }))} wert={person} onChange={personWechseln} />
        ) : null}
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {QUARTALE.map((q, i) => (
          <Karte key={q}>
            <T art="textFett">
              {q}. Quartal · fällig {formatDeutschesDatum(termine[i].datum)}
            </T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Feld style={{ flex: 1 }} label="ESt" value={entwurf[q].est} onChangeText={(v) => setze(q, 'est', v)} keyboardType="decimal-pad" placeholder="0,00" />
              <Feld style={{ flex: 1 }} label="Soli" value={entwurf[q].soli} onChangeText={(v) => setze(q, 'soli', v)} keyboardType="decimal-pad" placeholder="0,00" />
              <Feld style={{ flex: 1 }} label="KiSt" value={entwurf[q].kist} onChangeText={(v) => setze(q, 'kist', v)} keyboardType="decimal-pad" placeholder="0,00" />
            </View>
          </Karte>
        ))}
        <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
        <T art="klein">
          Gespeichert im Jahr: ESt {formatEuro(summe.estCent)}, Soli {formatEuro(summe.soliCent)}, KiSt {formatEuro(summe.kistCent)}
        </T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
