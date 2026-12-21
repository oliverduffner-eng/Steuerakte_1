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
  const { erinnerungFristen, erinnerungVorauszahlungen, erinnerungBelege, erinnerungSicherung, letzteSicherung, mitSteuerberater } = einstellungen;
  useEffect(() => {
    if (!land || Platform.OS === 'web') return;
    const plan = planeErinnerungen(heuteIso(), land, {
      fristen: erinnerungFristen,
      vorauszahlungen: erinnerungVorauszahlungen,
      belege: erinnerungBelege,
      mitBerater: mitSteuerberater,
      sicherung: erinnerungSicherung,
      letzteSicherung: letzteSicherung?.slice(0, 10) ?? null,
    });
    erinnerungenEinplanen(plan)
      .then((ok) => {
        if (!ok) {
          Alert.alert('Erinnerungen', 'Mitteilungen sind für die Steuerakte nicht erlaubt, deshalb kommen keine Erinnerungen. Erlaube sie in den Geräte-Einstellungen unter „Mitteilungen“ oder schalte die Erinnerungen in der App aus.');
        }
      })
      .catch((e) => {
        Alert.alert('Erinnerungen', `Die Erinnerungen konnten nicht geplant werden: ${e instanceof Error ? e.message : String(e)}`);
      });
  }, [land, erinnerungFristen, erinnerungVorauszahlungen, erinnerungBelege, erinnerungSicherung, letzteSicherung, mitSteuerberater]);
  return null;
}
