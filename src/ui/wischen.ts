/**
 * Zuordnung der Wischrichtung zur Aktion (SPEC §3: links = löschen, rechts = duplizieren).
 *
 * react-native-gesture-handler 3.x meldet in onSwipeableOpen die Richtung der
 * Fingerbewegung: Nach rechts wischen öffnet die linken Aktionen und meldet
 * "right" (ReanimatedSwipeable: toValue > 0 ? RIGHT : LEFT).
 */
export type WischAktion = 'duplizieren' | 'loeschen';

export function wischAktion(richtung: 'left' | 'right'): WischAktion {
  return richtung === 'right' ? 'duplizieren' : 'loeschen';
}
