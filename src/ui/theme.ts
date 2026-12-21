/**
 * Farben und Schriften (SPEC.md, Abschnitt 12). Hell nach SPEC, Dunkel als
 * abgeleitete Gegenstücke. Kontraste mindestens WCAG AA (4,5:1 für Text);
 * Gold ist als Textfarbe zu hell, deshalb gibt es `goldText`.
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

const HELL: Farben = {
  paper: '#edeee7',
  paperRaised: '#f7f6f1',
  ink: '#1c3336',
  inkSoft: '#4d6265',
  hairline: '#cac3ae',
  gold: '#976b29', // TODO Oli prüfen: etwas dunkler als SPEC (#9c6f2b), damit weiße Schrift auf Gold WCAG AA (4,5:1) erreicht
  goldText: '#7a5622',
  forest: '#3f6b4b',
  slate: '#34546e',
  plum: '#6b4a6e',
  seal: '#a13d2e',
  aufAkzent: '#ffffff',
  dunkel: false,
};

const DUNKEL: Farben = {
  paper: '#151c1c',
  paperRaised: '#1f2828',
  ink: '#e8e6dc',
  inkSoft: '#a7b4b2',
  hairline: '#3d4847',
  gold: '#d9ab62',
  goldText: '#d9ab62',
  forest: '#86b893',
  slate: '#93b3d1',
  plum: '#c09cc3',
  seal: '#e8846f',
  aufAkzent: '#151c1c',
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
  titel: 'Fraunces_600SemiBold',
  text: 'IBMPlexSans_400Regular',
  textFett: 'IBMPlexSans_600SemiBold',
  zahl: 'IBMPlexMono_500Medium',
} as const;

/** Mindestgröße für Tippflächen (SPEC 12). */
export const TIPPFLAECHE = 44;
