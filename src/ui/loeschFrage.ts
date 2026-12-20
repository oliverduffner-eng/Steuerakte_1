/** Frage beim Löschen eines Eintrags mit Belegen (SPEC 7): Belege mit in den Papierkorb? */
import { Alert, Platform } from 'react-native';

export type LoeschAntwort = 'nurEintrag' | 'mitBelegen' | 'abbrechen';

export function frageBelegeMitLoeschen(anzahl: number): Promise<LoeschAntwort> {
  if (anzahl === 0) return Promise.resolve('nurEintrag');
  const text = `Der Eintrag hat ${anzahl === 1 ? 'einen Beleg' : `${anzahl} Belege`}. Sollen die Belege mit in den Papierkorb? Belege, die noch zu anderen Einträgen gehören, bleiben in jedem Fall.`;
  if (Platform.OS === 'web') {
    // Nur Web-Vorschau: OK = mit Belegen, Abbrechen = nur Eintrag
    return Promise.resolve(globalThis.confirm?.(`${text}\n\nOK = mit Belegen, Abbrechen = nur den Eintrag`) ? 'mitBelegen' : 'nurEintrag');
  }
  return new Promise((fertig) =>
    Alert.alert('Belege auch löschen?', text, [
      { text: 'Abbrechen', style: 'cancel', onPress: () => fertig('abbrechen') },
      { text: 'Nur den Eintrag', onPress: () => fertig('nurEintrag') },
      { text: 'Mit Belegen', style: 'destructive', onPress: () => fertig('mitBelegen') },
    ], { cancelable: true, onDismiss: () => fertig('abbrechen') }),
  );
}
