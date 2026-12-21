/**
 * Erster Start (SPEC.md, Abschnitt 3): Haushalt und Personen, dann Module.
 * Die App-Sperre lässt sich unter Einstellungen einschalten.
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haushaltHatFehler, pruefeHaushalt, type HaushaltFehler } from '../domain/haushalt';
import type { Einkunftsart } from '../domain/typen';
import { speichereEinstellung, speichereHaushalt } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { entwurfAus, HaushaltFormular, haushaltAus } from '../ui/HaushaltFormular';
import { KeineBeratung, Knopf, Meldung, T } from '../ui/komponenten';
import { ModulAuswahl } from '../ui/ModulAuswahl';
import { useFarben } from '../ui/theme';

export default function Einrichtung() {
  const f = useFarben();
  const oben = useSafeAreaInsets().top;
  const { umgebung, haushalt, einstellungen, neuLaden } = useApp();
  const [schritt, setSchritt] = useState<1 | 2>(1);
  const [entwurf, setEntwurf] = useState(() => entwurfAus(haushalt));
  const [fehler, setFehler] = useState<HaushaltFehler>({});
  const [module, setModule] = useState<Einkunftsart[]>(einstellungen.aktiveModule);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const weiter = () => {
    const fe = pruefeHaushalt(haushaltAus(entwurf), new Date().getFullYear());
    setFehler(fe);
    if (!haushaltHatFehler(fe)) setSchritt(2);
  };

  const fertig = async () => {
    if (module.length === 0) {
      setMeldung('Bitte mindestens ein Modul wählen.');
      return;
    }
    setMeldung(null);
    setSpeichert(true);
    try {
      await speichereHaushalt(umgebung, haushaltAus(entwurf), new Date().getFullYear());
      await speichereEinstellung(umgebung.db, 'aktiveModule', module);
      await speichereEinstellung(umgebung.db, 'ersterStartErledigt', true);
      await neuLaden();
      router.replace('/');
    } catch (e) {
      setMeldung(e instanceof Error ? e.message : String(e));
      setSpeichert(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: oben + 24, gap: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 6 }}>
          <T art="klein">Schritt {schritt} von 2</T>
          <T art="titel" accessibilityRole="header">
            {schritt === 1 ? 'Willkommen in deiner Steuerakte' : 'Welche Einkünfte habt ihr?'}
          </T>
          <T>
            {schritt === 1
              ? 'Zuerst ein paar Angaben zum Haushalt. Alles bleibt auf diesem Gerät und lässt sich später in den Einstellungen ändern.'
              : 'Wähle die Bereiche, die du brauchst. Nicht gewählte Reiter werden ausgeblendet.'}
          </T>
        </View>
        {meldung ? <Meldung text={meldung} /> : null}

        {schritt === 1 ? (
          <>
            <HaushaltFormular entwurf={entwurf} setEntwurf={setEntwurf} fehler={fehler} />
            <Knopf titel="Weiter" symbol="arrow-right" onPress={weiter} />
          </>
        ) : (
          <>
            <ModulAuswahl aktiv={module} setAktiv={setModule} />
            <Knopf titel="Akte anlegen" symbol="check" onPress={fertig} beschaeftigt={speichert} />
            <Knopf titel="Zurück" art="leise" onPress={() => setSchritt(1)} deaktiviert={speichert} />
          </>
        )}
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
