/**
 * Farben und Schriften. Seit 23.12.2026 Design Nr. 1 „Champagner & Nachtblau“ (Olis Wahl, E-78;
 * vorher Papier/Braun, Blau, Depot-Cockpit). SPEC.md Abschnitt 12 ist entsprechend angepasst.
 * Kontraste mindestens WCAG AA (4,5:1 für Text).
 */
import { useColorScheme } from 'react-native';
import type { Einkunftsart } from '../domain/typen';

export interface Farben {
  paper: string;
  /** Kartenfläche und Eingabefelder */
  paperRaised: string;
  ink: string;
  inkSoft: string;
  hairline: string;
  gold: string;
  goldText: string;
  forest: string;
  slate: string;
  plum: string;
  seal: string;
  /** Text auf Akzentflächen (Knöpfe) */
  aufAkzent: string;
  /** Nachtblau: dunkle Kopfkarte (aktive Auswahl siehe `auswahl`) */
  nachtblau: string;
  aufNachtblau: string;
  /** Champagner: Hauptknöpfe */
  champagner: string;
  aufChampagner: string;
  /** Gold: hervorgehobene Wörter in Überschriften (auf hellem Grund) */
  betont: string;
  /** Champagner als Text auf Nachtblau */
  champagnerText: string;
  /** Aktive Auswahl (Pillen, Schalter): hell Nachtblau, dunkel Champagner – Abstand zum Grund ≥ 3:1 (WCAG 1.4.11) */
  auswahl: string;
  aufAuswahl: string;
  dunkel: boolean;
}

// Design Nr. 1 „Champagner & Nachtblau“ (Oli 23.12.2026, E-78): warmes Elfenbein als Hintergrund,
// Nachtblau für Text, Kopfkarte und (hell) Auswahl, Champagner für Hauptknöpfe, Gold für hervorgehobene Wörter.
// Bewusst kein Braun: Flächen bleiben hell bzw. nachtblau, Gold nur für einzelne Wörter.
// Die Namen der Akzent-Schlüssel (gold, forest …) bleiben aus technischen Gründen.
// Alle Textfarben ≥ 4,5:1 auf Hintergrund und Karte (Test in __tests__/theme.test.ts).
const HELL: Farben = {
  paper: '#faf6ec',
  paperRaised: '#ffffff',
  ink: '#14213d',
  inkSoft: '#525a6b',
  hairline: '#e2dfd7',
  gold: '#23507a', // Arbeitnehmer: dunkles Blau
  goldText: '#23507a',
  forest: '#3f6b55', // Vermietung: Salbei
  slate: '#2d6870', // §18: Petrol
  plum: '#65588a', // Privat
  seal: '#b0362a', // Warnungen, Ausgaben
  aufAkzent: '#ffffff',
  nachtblau: '#14213d',
  aufNachtblau: '#ffffff',
  champagner: '#e9d29b',
  aufChampagner: '#14213d',
  betont: '#8a6a1f',
  champagnerText: '#e9d29b',
  auswahl: '#14213d',
  aufAuswahl: '#ffffff',
  dunkel: false,
};

// Dunkelmodus: tiefes Nachtblau als Grund, Kopfkarte etwas heller als die Karten, damit sie sich abhebt.
const DUNKEL: Farben = {
  paper: '#0b1222',
  paperRaised: '#172238',
  ink: '#f4efe2',
  inkSoft: '#aab1c0',
  hairline: '#2a3550',
  gold: '#8fb6e0',
  goldText: '#8fb6e0',
  forest: '#9cc4ad',
  slate: '#86c2c9',
  plum: '#b8aedb',
  seal: '#f08b74',
  aufAkzent: '#0b1222',
  nachtblau: '#24365e',
  aufNachtblau: '#f4efe2',
  champagner: '#e9d29b',
  aufChampagner: '#14213d',
  betont: '#e9d29b',
  champagnerText: '#e9d29b',
  auswahl: '#e9d29b',
  aufAuswahl: '#14213d',
  dunkel: true,
};

export const FARBEN = { HELL, DUNKEL };

export function useFarben(): Farben {
  return useColorScheme() === 'dark' ? DUNKEL : HELL;
}

/** Akzent je Modul: für Flächen/Linien und für Text. */
export function akzent(f: Farben, modul: Einkunftsart | 'uebersicht'): { flaeche: string; text: string } {
  switch (modul) {
    case 'arbeitnehmer':
      return { flaeche: f.dunkel ? f.gold : f.goldText, text: f.goldText };
    case 'vuv':
      return { flaeche: f.forest, text: f.forest };
    case 'par18':
      return { flaeche: f.slate, text: f.slate };
    case 'privat':
      return { flaeche: f.plum, text: f.plum };
    default:
      return { flaeche: f.ink, text: f.ink };
  }
}

export const SCHRIFT = {
  titel: 'SpaceGrotesk_700Bold', // breite, markante Überschriften (Design Nr. 1 „Champagner & Nachtblau“)
  text: 'Inter_400Regular',
  textFett: 'Inter_600SemiBold',
  zahl: 'SpaceGrotesk_600SemiBold',
} as const;

/** Mindestgröße für Tippflächen (SPEC 12). */
export const TIPPFLAECHE = 44;
