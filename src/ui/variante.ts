/**
 * Zwei Versionen aus einem Code (Oli 23.12.2026): Die schlanke Beleg-Version entsteht beim Bauen mit
 * EXPO_PUBLIC_VARIANTE=belege (eas.json, Profil „belege“) und zeigt nur Erfassen, Liste und Export.
 * In der Vollversion lässt sich dieselbe schlanke Ansicht unter Einstellungen wählen.
 */
import { useApp } from './AppZustand';

export const NUR_BELEGE_VERSION = process.env.EXPO_PUBLIC_VARIANTE === 'belege';

/** true, wenn Steuerberechnung, Rechner, Lohnsteuerbescheinigung usw. gezeigt werden. */
export function useVollansicht(): boolean {
  const { einstellungen } = useApp();
  return !NUR_BELEGE_VERSION && einstellungen.ansicht !== 'belege';
}
