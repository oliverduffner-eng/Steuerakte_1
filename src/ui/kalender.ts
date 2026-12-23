/**
 * Termin in den eigenen Kalender übernehmen (Wunsch Oli 23.12.2026). Öffnet das Kalender-Fenster des
 * Geräts; der Nutzer sieht den Termin und speichert ihn selbst. Nichts verlässt das Gerät über die App.
 * Legacy-API, weil die neue Kalender-API in Expo Go noch nicht verfügbar ist.
 */
import * as Kalender from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import { SpeicherFehler } from '../db/schnittstelle';

/** Android meldet nicht, ob gespeichert wurde („geoeffnet“). */
export type KalenderErgebnis = 'gespeichert' | 'abgebrochen' | 'geoeffnet';

/** Ganztägiger Termin am Tag `datum` (YYYY-MM-DD) mit Erinnerung eine Woche und einen Tag vorher, jeweils 9 Uhr (iOS; Android übernimmt die Erinnerungen nicht). */
export async function inKalenderEintragen(titel: string, datum: string, notiz: string): Promise<KalenderErgebnis> {
  if (Platform.OS === 'web') throw new SpeicherFehler('Kalender-Einträge gehen nur in der App auf dem Gerät, nicht in der Browser-Vorschau.');
  if (!(await Kalender.isAvailableAsync())) throw new SpeicherFehler('Auf diesem Gerät ist kein Kalender verfügbar.');
  // Bis iOS 16 braucht das Kalender-Fenster die Kalender-Erlaubnis, ab iOS 17 nicht mehr
  if (Platform.OS === 'ios' && Number(String(Platform.Version).split('.')[0]) < 17) {
    const erlaubt = await Kalender.requestCalendarPermissionsAsync();
    if (!erlaubt.granted) throw new SpeicherFehler('Der Zugriff auf den Kalender ist nicht erlaubt. Du kannst ihn in den Geräte-Einstellungen erlauben.');
  }
  const [j, m, d] = datum.split('-').map(Number);
  const start = new Date(j, m - 1, d);
  const r = await Kalender.createEventInCalendarAsync({
    title: titel,
    startDate: start,
    endDate: start,
    allDay: true,
    notes: notiz,
    alarms: [{ relativeOffset: -(7 * 24 - 9) * 60 }, { relativeOffset: -(24 - 9) * 60 }],
  });
  return r.action === 'saved' ? 'gespeichert' : r.action === 'done' ? 'geoeffnet' : 'abgebrochen';
}
