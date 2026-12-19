import React from 'react';
import { View } from 'react-native';
import type { Einkunftsart } from '../domain/typen';
import { Schalter } from './komponenten';

const MODULE: { id: Einkunftsart; titel: string; hinweis: string }[] = [
  { id: 'arbeitnehmer', titel: 'II Arbeitnehmer', hinweis: 'Lohn und Werbungskosten (Anlage N)' },
  { id: 'vuv', titel: 'III Vermietung', hinweis: 'Vermietete Wohnung oder Haus (Anlage V)' },
  { id: 'par18', titel: 'IV §18 EStG', hinweis: 'Selbständige Nebentätigkeit (Anlage S, EÜR)' },
  { id: 'privat', titel: 'V Privat', hinweis: 'Sonderausgaben, Belastungen, Kinder, Kapitalerträge' },
];

export function ModulAuswahl({
  aktiv,
  setAktiv,
}: {
  aktiv: Einkunftsart[];
  setAktiv: (m: Einkunftsart[]) => void;
}) {
  return (
    <View style={{ gap: 4 }}>
      {MODULE.map((m) => (
        <Schalter
          key={m.id}
          titel={m.titel}
          hinweis={m.hinweis}
          wert={aktiv.includes(m.id)}
          onChange={(w) =>
            setAktiv(w ? MODULE.map((x) => x.id).filter((id) => id === m.id || aktiv.includes(id)) : aktiv.filter((x) => x !== m.id))
          }
        />
      ))}
    </View>
  );
}
