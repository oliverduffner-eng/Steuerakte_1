/**
 * Farben und Schriften. Seit 23.12.2026 nach Olis Vorlage „Depot-Cockpit“ (vorher Papier/Braun, dann Blau);
 * SPEC.md Abschnitt 12 ist entsprechend angepasst. Kontraste mindestens WCAG AA (4,5:1 für Text).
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
  /** Anthrazit: dunkle Kopfkarte, aktive Auswahl (Vorlage Depot-Cockpit, Oli 23.12.2026) */
  anthrazit: string;
  aufAnthrazit: string;
  /** Neon-Limette: Hauptknöpfe */
  limette: string;
  aufLimette: string;
  /** Oliv: hervorgehobene Wörter in Überschriften */
  oliv: string;
  /** Limette als Text auf Anthrazit */
  limetteText: string;
  dunkel: boolean;
}

// Gestaltung nach Olis Vorlage „Depot-Cockpit“ (23.12.2026, E-77): kühler, sehr heller Hintergrund,
// Anthrazit für Kopfkarte und Auswahl, Limette für Hauptknöpfe, Oliv für hervorgehobene Wörter.
// Die Namen der Akzent-Schlüssel (gold, forest …) bleiben aus technischen Gründen.
// Alle Textfarben ≥ 4,5:1 auf Hintergrund und Karte (Test in __tests__/theme.test.ts).
const HELL: Farben = {
  paper: '#eef0f3',
  paperRaised: '#ffffff',
  ink: '#2b3038',
  inkSoft: '#5a616b',
  hairline: '#d3d8de',
  gold: '#23507a', // Arbeitnehmer: dunkles Blau
  goldText: '#23507a',
  forest: '#3f6b55', // Vermietung: Salbei
  slate: '#2d6870', // §18: Petrol
  plum: '#65588a', // Privat
  seal: '#b0362a', // Warnungen, Ausgaben
  aufAkzent: '#ffffff',
  anthrazit: '#383d45',
  aufAnthrazit: '#f1f3f5',
  limette: '#d4f53c',
  aufLimette: '#1f2410',
  oliv: '#4c6a00',
  limetteText: '#d4f53c',
  dunkel: false,
};

const DUNKEL: Farben = {
  paper: '#16181c',
  paperRaised: '#22262c',
  ink: '#eceef1',
  inkSoft: '#a6adb7',
  hairline: '#3a4049',
  gold: '#8fb6e0',
  goldText: '#8fb6e0',
  forest: '#9cc4ad',
  slate: '#86c2c9',
  plum: '#b8aedb',
  seal: '#f08b74',
  aufAkzent: '#16181c',
  anthrazit: '#2c3139',
  aufAnthrazit: '#eceef1',
  limette: '#d4f53c',
  aufLimette: '#1f2410',
  oliv: '#c2e05a',
  limetteText: '#d4f53c',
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
  titel: 'SpaceGrotesk_700Bold', // breite, markante Überschriften (Vorlage Depot-Cockpit)
  text: 'Inter_400Regular',
  textFett: 'Inter_600SemiBold',
  zahl: 'SpaceGrotesk_600SemiBold',
} as const;

/** Mindestgröße für Tippflächen (SPEC 12). */
export const TIPPFLAECHE = 44;
