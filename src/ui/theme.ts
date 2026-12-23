/**
 * Farben und Schriften. Seit 22.12.2026 modernes Schema statt Papier/Braun (Olis Wunsch);
 * SPEC.md Abschnitt 12 ist entsprechend angepasst. Kontraste mindestens WCAG AA (4,5:1 für Text).
 */
import { useColorScheme } from 'react-native';
import type { Einkunftsart } from '../domain/typen';

export interface Farben {
  paper: string;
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
  dunkel: boolean;
}

// Modernes Farbschema (Olis Wunsch 22.12.2026: kein Braun, modern – Salbei, Anthrazit, dunkles Blau).
// Die Namen der Schlüssel (gold, forest …) bleiben aus technischen Gründen, die Werte sind neu.
// Alle Textfarben ≥ 4,5:1 auf Hintergrund und Karte, weiße Schrift auf jeder Akzentfläche ≥ 4,5:1.
const HELL: Farben = {
  paper: '#eaf1f8', // Hintergrund: helles, frisches Blau statt Grau (Olis Wunsch 23.12.2026)
  paperRaised: '#ffffff', // Karten
  ink: '#1f2428', // Anthrazit
  inkSoft: '#59626a',
  hairline: '#d6e0ea',
  gold: '#23507a', // Arbeitnehmer: dunkles Blau
  goldText: '#23507a',
  forest: '#4a7260', // Vermietung: Salbei
  slate: '#2d6870', // §18: Petrol
  plum: '#65588a', // Privat: gedecktes Violett
  seal: '#b0402c', // Warnungen, Ausgaben
  aufAkzent: '#ffffff',
  dunkel: false,
};

const DUNKEL: Farben = {
  paper: '#0f1722', // tiefes Nachtblau statt Grau
  paperRaised: '#182330',
  ink: '#e9ecea',
  inkSoft: '#a9b2b0',
  hairline: '#2b3848',
  gold: '#8fb6e0',
  goldText: '#8fb6e0',
  forest: '#9cc4ad',
  slate: '#86c2c9',
  plum: '#b8aedb',
  seal: '#f08b74',
  aufAkzent: '#0f1722',
  dunkel: true,
};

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
  titel: 'IBMPlexSans_600SemiBold', // moderne serifenlose Überschriften statt Fraunces
  text: 'IBMPlexSans_400Regular',
  textFett: 'IBMPlexSans_600SemiBold',
  zahl: 'IBMPlexMono_500Medium',
} as const;

/** Mindestgröße für Tippflächen (SPEC 12). */
export const TIPPFLAECHE = 44;
