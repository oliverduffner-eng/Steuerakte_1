/**
 * Einstellungen, Phase 1: Haushalt und Personen, Module, Papierkorb, Hinweise.
 * App-Sperre, Erinnerungen, Datensicherung und „alle Daten löschen“ folgen in Phase 6.
 */
import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { haushaltHatFehler, pruefeHaushalt, type HaushaltFehler } from '../domain/haushalt';
import type { Einkunftsart } from '../domain/typen';
import { speichereEinstellung, speichereHaushalt } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { entwurfAus, HaushaltFormular, haushaltAus } from '../ui/HaushaltFormular';
import { Karte, KeineBeratung, Knopf, Meldung, T } from '../ui/komponenten';
import { ModulAuswahl } from '../ui/ModulAuswahl';
import { useFarben } from '../ui/theme';

export default function Einstellungen() {
  const f = useFarben();
  const { umgebung, haushalt, einstellungen, neuLaden } = useApp();
  const [entwurf, setEntwurf] = useState(() => entwurfAus(haushalt));
  const [fehler, setFehler] = useState<HaushaltFehler>({});
  const [module, setModule] = useState<Einkunftsart[]>(einstellungen.aktiveModule);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState<'haushalt' | 'module' | null>(null);

  const haushaltSpeichern = async () => {
    setMeldung(null);
    const h = haushaltAus(entwurf);
    const fe = pruefeHaushalt(h, new Date().getFullYear());
    setFehler(fe);
    if (haushaltHatFehler(fe)) return;
    setSpeichert('haushalt');
    try {
      await speichereHaushalt(umgebung, h, new Date().getFullYear());
      await neuLaden();
      setMeldung({ text: 'Haushalt gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : String(e), art: 'fehler' });
    } finally {
      setSpeichert(null);
    }
  };

  const moduleSpeichern = async () => {
    setMeldung(null);
    if (module.length === 0) {
      setMeldung({ text: 'Bitte mindestens ein Modul wählen.', art: 'fehler' });
      return;
    }
    setSpeichert('module');
    try {
      await speichereEinstellung(umgebung.db, 'aktiveModule', module);
      await neuLaden();
      setMeldung({ text: 'Module gespeichert. Ausgeblendete Module behalten ihre Einträge.', art: 'info' });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : String(e), art: 'fehler' });
    } finally {
      setSpeichert(null);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            Haushalt und Personen
          </T>
          <HaushaltFormular entwurf={entwurf} setEntwurf={setEntwurf} fehler={fehler} />
          <Knopf titel="Haushalt speichern" symbol="check" onPress={haushaltSpeichern} beschaeftigt={speichert === 'haushalt'} />
        </Karte>

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            Module
          </T>
          <ModulAuswahl aktiv={module} setAktiv={setModule} />
          <Knopf titel="Module speichern" symbol="check" onPress={moduleSpeichern} beschaeftigt={speichert === 'module'} />
        </Karte>

        <Knopf titel="Jahreswerte und Quellen" art="sekundaer" symbol="book-open" onPress={() => router.push('/jahreswerte')} />
        <Knopf titel="Fristen" art="sekundaer" symbol="calendar" onPress={() => router.push('/fristen')} />
        <Knopf titel="Wiederkehrende Einträge" art="sekundaer" symbol="repeat" onPress={() => router.push('/serien')} />
        <Knopf titel="Papierkorb" art="sekundaer" symbol="trash-2" onPress={() => router.push('/papierkorb')} />

        <Karte>
          <T art="ueberschrift">Hinweise</T>
          <KeineBeratung />
          <T art="klein">
            Alle Daten bleiben auf diesem Gerät in einer lokalen Datenbank. Es gibt kein Konto und keine Übertragung an
            Dritte.
          </T>
          <T art="klein">
            App-Sperre, Erinnerungen, Datensicherung und „Alle Daten löschen“ kommen in einer späteren Phase.
          </T>
          <T art="klein">Version {Constants.expoConfig?.version ?? '–'}</T>
        </Karte>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
