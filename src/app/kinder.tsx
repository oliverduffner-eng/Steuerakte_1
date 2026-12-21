/** Kinder (SPEC 5.4): für Kinderfreibetrag/Kindergeld, Kinderbetreuung, Schulgeld, Riester-Kinderzulage. */
import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { kindergeldMonateVorschlag } from '../domain/kinder';
import type { Kind, Zuordnung } from '../domain/typen';
import { ladeKinder, loescheKind, speichereKind } from '../db/modulV';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

interface Entwurf {
  id?: string;
  name: string;
  geburtsdatum: string;
  zuordnung: Zuordnung;
  monate: string;
  monateAlle: Record<number, number>;
  /** Monate sind ein Vorschlag aus dem Geburtsdatum, noch nicht gespeichert */
  vorschlag?: boolean;
}

export default function KinderSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const [kinder, setKinder] = useState<Kind[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const laden = useCallback(async () => {
    try {
      setKinder(await ladeKinder(umgebung.db));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db]);
  useEffect(() => {
    laden();
  }, [laden]);

  if (!haushalt) return null;
  const paar = haushalt.personen.length > 1;
  const zuordnungen: { wert: Zuordnung; titel: string }[] = paar
    ? [{ wert: 'gemeinsam', titel: 'Gemeinsam' }, ...haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: `nur ${p.name}` }))]
    : [];

  const neu = () => {
    setMeldung(null);
    setEntwurf({ name: '', geburtsdatum: '', zuordnung: paar ? 'gemeinsam' : 'A', monate: '', monateAlle: {} });
  };
  const bearbeiten = (k: Kind) => {
    setMeldung(null);
    setEntwurf({
      id: k.id,
      name: k.name,
      geburtsdatum: formatDeutschesDatum(k.geburtsdatum),
      zuordnung: k.zuordnung,
      monate: String(k.kindergeldMonate[jahr] ?? kindergeldMonateVorschlag(k.geburtsdatum, jahr)),
      vorschlag: k.kindergeldMonate[jahr] === undefined,
      monateAlle: k.kindergeldMonate,
    });
  };

  const speichern = async () => {
    if (!entwurf) return;
    const geb = parseDeutschesDatum(entwurf.geburtsdatum);
    if (!geb) return setMeldung({ text: 'Bitte das Geburtsdatum als TT.MM.JJJJ eingeben.', art: 'fehler' });
    const eingabe = entwurf.monate.trim() === '' ? String(kindergeldMonateVorschlag(geb, jahr)) : entwurf.monate.trim();
    const m = Number(eingabe);
    if (!/^\d{1,2}$/.test(eingabe) || m > 12) return setMeldung({ text: 'Monate mit Kindergeld: eine Zahl von 0 bis 12.', art: 'fehler' });
    setSpeichert(true);
    try {
      await speichereKind(umgebung, {
        id: entwurf.id,
        name: entwurf.name,
        geburtsdatum: geb,
        zuordnung: entwurf.zuordnung,
        kindergeldMonate: { ...entwurf.monateAlle, [jahr]: m },
      });
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Kind gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const loeschen = async () => {
    if (!entwurf?.id) return;
    if (!(await bestaetige('Kind löschen?', `${entwurf.name} wird mit allen Jahresangaben gelöscht.`, 'Löschen'))) return;
    try {
      await loescheKind(umgebung, entwurf.id);
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Kind gelöscht.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Kinder</T>
        <T art="klein">
          Für Kindergeld bzw. Kinderfreibetrag (die App wählt das Günstigere), Kinderbetreuungskosten und Schulgeld. Eintragen, für wie viele Monate in {jahr}{' '}
          Anspruch auf Kindergeld bestand.
        </T>
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {entwurf ? (
          <Karte>
            <T art="ueberschrift">{entwurf.id ? 'Kind bearbeiten' : 'Neues Kind'}</T>
            <Feld label="Name" value={entwurf.name} onChangeText={(v) => setEntwurf({ ...entwurf, name: v })} placeholder="z. B. Vorname" />
            <Feld label="Geburtsdatum" value={entwurf.geburtsdatum} onChangeText={(v) => setEntwurf({ ...entwurf, geburtsdatum: v })} placeholder="TT.MM.JJJJ" keyboardType="numbers-and-punctuation" />
            {paar ? <Segment label="Kind von" optionen={zuordnungen} wert={entwurf.zuordnung} onChange={(z) => setEntwurf({ ...entwurf, zuordnung: z })} /> : null}
            <Feld
              label={`Monate mit Kindergeld in ${jahr}`}
              value={entwurf.monate}
              onChangeText={(v) => setEntwurf({ ...entwurf, monate: v })}
              keyboardType="number-pad"
              placeholder="leer = aus dem Geburtsdatum"
              hinweis={`${entwurf.vorschlag ? 'Vorschlag aus dem Geburtsdatum, bitte prüfen und speichern. ' : ''}Im Geburtsjahr ab dem Geburtsmonat; über 18 nur in Ausbildung (§ 32 Abs. 4 EStG).`}
            />
            {entwurf.zuordnung !== 'gemeinsam' ? (
              <T art="klein">Der andere Elternteil gehört nicht zu diesem Haushalt: Die App rechnet mit dem halben Kinderfreibetrag und dem halben Kindergeld.</T>
            ) : null}
            <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
            <Knopf titel="Abbrechen" art="leise" onPress={() => setEntwurf(null)} />
            {entwurf.id ? <Knopf titel="Löschen" art="gefahr" symbol="trash-2" onPress={loeschen} /> : null}
          </Karte>
        ) : (
          <>
            {kinder.length === 0 ? <T>Noch keine Kinder angelegt.</T> : null}
            {kinder.map((k) => (
              <Pressable
                key={k.id}
                onPress={() => bearbeiten(k)}
                accessibilityRole="button"
                accessibilityLabel={`${k.name}, geboren ${formatDeutschesDatum(k.geburtsdatum)}, ${k.kindergeldMonate[jahr] ?? 'keine Angabe zu'} Monate Kindergeld. Bearbeiten`}
                style={{ minHeight: TIPPFLAECHE }}
              >
                <Karte>
                  <T art="textFett">{k.name}</T>
                  <T art="klein">
                    geboren {formatDeutschesDatum(k.geburtsdatum)} · {k.kindergeldMonate[jahr] === undefined ? `Monate für ${jahr} fehlen` : `${k.kindergeldMonate[jahr]} Monate Kindergeld ${jahr}`}
                    {paar ? ` · ${k.zuordnung === 'gemeinsam' ? 'gemeinsam' : `nur ${haushalt.personen.find((p) => p.id === k.zuordnung)?.name ?? k.zuordnung}`}` : ''}
                  </T>
                </Karte>
              </Pressable>
            ))}
            <View>
              <Knopf titel="Kind hinzufügen" symbol="plus" onPress={neu} />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
