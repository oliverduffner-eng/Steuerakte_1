/**
 * Plant beim App-Start und nach jeder Änderung der Einstellungen die lokalen Erinnerungen neu.
 * Ein Fehler wird einmal als Meldung gezeigt, nicht verschluckt.
 */
import { useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import { planeErinnerungen } from '../domain/erinnerungen';
import { heuteIso } from '../domain/datum';
import { useApp } from './AppZustand';
import { erinnerungenEinplanen } from './erinnerungen';

export function ErinnerungenPlaner() {
  const { einstellungen, haushalt } = useApp();
  const land = haushalt?.bundesland;
  const { erinnerungFristen, erinnerungVorauszahlungen, erinnerungBelege, mitSteuerberater } = einstellungen;
  useEffect(() => {
    if (!land || Platform.OS === 'web') return;
    const plan = planeErinnerungen(heuteIso(), land, {
      fristen: erinnerungFristen,
      vorauszahlungen: erinnerungVorauszahlungen,
      belege: erinnerungBelege,
      mitBerater: mitSteuerberater,
    });
    erinnerungenEinplanen(plan).catch((e) => {
      Alert.alert('Erinnerungen', `Die Erinnerungen konnten nicht geplant werden: ${e instanceof Error ? e.message : String(e)}`);
    });
  }, [land, erinnerungFristen, erinnerungVorauszahlungen, erinnerungBelege, mitSteuerberater]);
  return null;
}
