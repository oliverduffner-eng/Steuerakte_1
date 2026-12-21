/**
 * Lokale Benachrichtigungen einplanen (kein Push-Server, nichts verlässt das Gerät).
 * Bei jedem App-Start und nach jeder Änderung der Einstellungen werden alle Erinnerungen
 * dieser App gelöscht und nach src/domain/erinnerungen.ts neu geplant.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { SpeicherFehler } from '../db/schnittstelle';
import type { Erinnerung } from '../domain/erinnerungen';

let handlerGesetzt = false;
function handler() {
  if (handlerGesetzt) return;
  handlerGesetzt = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Fragt nach der Erlaubnis. false = abgelehnt. */
export async function erlaubnisAnfragen(): Promise<boolean> {
  if (Platform.OS === 'web') throw new SpeicherFehler('Erinnerungen gehen nur in der App auf dem Gerät, nicht in der Browser-Vorschau.');
  handler();
  const vorher = await Notifications.getPermissionsAsync();
  if (vorher.granted) return true;
  const r = await Notifications.requestPermissionsAsync();
  return r.granted;
}

/**
 * Plant die Erinnerungen neu. Ohne Erlaubnis wird nichts geplant und false zurückgegeben
 * (der ErinnerungenPlaner zeigt dann eine Meldung); es wird hier nicht erneut gefragt.
 */
export async function erinnerungenEinplanen(liste: readonly Erinnerung[]): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  handler();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (liste.length === 0) return true;
  const erlaubt = (await Notifications.getPermissionsAsync()).granted;
  if (!erlaubt) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('erinnerungen', { name: 'Erinnerungen', importance: Notifications.AndroidImportance.DEFAULT });
  }
  for (const e of liste) {
    const [j, m, d] = e.datum.split('-').map(Number);
    const [h, min] = e.uhrzeit.split(':').map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: e.id,
      content: { title: e.titel, body: e.text },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(j, m - 1, d, h, min), channelId: 'erinnerungen' },
    });
  }
  return true;
}
