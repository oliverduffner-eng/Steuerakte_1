/**
 * Einstellungen: Haushalt und Personen, Module, Datensicherung, Papierkorb, Hinweise.
 */
import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { formatDeutschesDatum } from '../domain/datum';
import { haushaltHatFehler, pruefeHaushalt, type HaushaltFehler } from '../domain/haushalt';
import type { Einkunftsart } from '../domain/typen';
import { speichereEinstellung, speichereHaushalt } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { entwurfAus, HaushaltFormular, haushaltAus } from '../ui/HaushaltFormular';
import { Karte, KeineBeratung, Knopf, Meldung, T } from '../ui/komponenten';
import { ModulAuswahl } from '../ui/ModulAuswahl';
import { sicherungEinspielen, sicherungErstellenUndTeilen, sicherungWaehlen, type GewaehlteSicherung } from '../ui/sicherungDateien';
import { useFarben } from '../ui/theme';

export default function Einstellungen() {
  const f = useFarben();
  const { umgebung, haushalt, einstellungen, neuLaden, datenGeaendert } = useApp();
  const [entwurf, setEntwurf] = useState(() => entwurfAus(haushalt));
  const [fehler, setFehler] = useState<HaushaltFehler>({});
  const [module, setModule] = useState<Einkunftsart[]>(einstellungen.aktiveModule);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState<'haushalt' | 'module' | 'sicherung' | 'wiederherstellen' | null>(null);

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

  const sicherungErstellen = async () => {
    setMeldung(null);
    setSpeichert('sicherung');
    try {
      const { fehlend, datei } = await sicherungErstellenUndTeilen(umgebung);
      await speichereEinstellung(umgebung.db, 'letzteSicherung', umgebung.jetzt());
      await neuLaden();
      setMeldung(
        fehlend.length
          ? { text: `Sicherung ${datei} erstellt. Achtung: ${fehlend.length} Belegdatei(en) fehlen auf dem Gerät und sind nicht enthalten.`, art: 'fehler' }
          : { text: `Sicherung ${datei} erstellt. Bewahre sie außerhalb des Geräts auf (z. B. iCloud Drive oder USB-Stick).`, art: 'info' },
      );
    } catch (e) {
      setMeldung({ text: `Sicherung fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`, art: 'fehler' });
    } finally {
      setSpeichert(null);
    }
  };

  const einspielen = async (g: GewaehlteSicherung) => {
    setSpeichert('wiederherstellen');
    try {
      const { automatischeSicherung } = await sicherungEinspielen(umgebung, g);
      datenGeaendert();
      await neuLaden();
      setMeldung({ text: `Sicherung eingespielt. Der vorherige Stand liegt zur Sicherheit als ${automatischeSicherung} im App-Speicher.`, art: 'info' });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : String(e), art: 'fehler' });
    } finally {
      setSpeichert(null);
    }
  };

  const wiederherstellen = async () => {
    setMeldung(null);
    let g: GewaehlteSicherung | null;
    try {
      g = await sicherungWaehlen(umgebung);
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : String(e), art: 'fehler' });
      return;
    }
    if (!g) return;
    const u = g.uebersicht;
    const text =
      `Sicherung vom ${formatDeutschesDatum(u.erstelltAm.slice(0, 10))}: ${u.buchungen} Einträge, ${u.belege} Belege.` +
      (u.fehlendeDateien.length ? ` ${u.fehlendeDateien.length} Belegdatei(en) fehlen in der Sicherung.` : '') +
      '\n\nAlle Daten in der App werden durch die Sicherung ersetzt. Der jetzige Stand wird vorher automatisch gesichert.';
    const gewaehlt = g;
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(text)) await einspielen(gewaehlt);
      return;
    }
    Alert.alert('Sicherung einspielen?', text, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Einspielen', style: 'destructive', onPress: () => void einspielen(gewaehlt) },
    ]);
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

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            Datensicherung
          </T>
          <T art="klein">
            Deine Daten liegen nur auf diesem Gerät. Geht es verloren oder wird die App gelöscht, sind sie weg. Erstelle
            deshalb regelmäßig eine Sicherung (eine ZIP-Datei mit allen Einträgen und Belegen) und speichere sie z. B. in
            iCloud Drive, in „Dateien“ oder auf einem USB-Stick.
          </T>
          <T art="textFett">
            {einstellungen.letzteSicherung
              ? `Letzte Sicherung: ${formatDeutschesDatum(einstellungen.letzteSicherung.slice(0, 10))}`
              : 'Noch keine Sicherung erstellt.'}
          </T>
          <Knopf titel="Sicherung erstellen" symbol="download" onPress={sicherungErstellen} beschaeftigt={speichert === 'sicherung'} deaktiviert={speichert !== null && speichert !== 'sicherung'} />
          <Knopf
            titel="Sicherung wiederherstellen"
            art="sekundaer"
            symbol="upload"
            onPress={wiederherstellen}
            beschaeftigt={speichert === 'wiederherstellen'}
            deaktiviert={speichert !== null && speichert !== 'wiederherstellen'}
            hinweis="Ersetzt alle Daten in der App durch die gewählte Sicherung. Der jetzige Stand wird vorher automatisch gesichert."
          />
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
          <T art="klein">Version {Constants.expoConfig?.version ?? '–'}</T>
        </Karte>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
