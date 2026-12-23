import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { useApp } from '../../ui/AppZustand';
import { T } from '../../ui/komponenten';
import { akzent, SCHRIFT, useFarben } from '../../ui/theme';
import type { Einkunftsart } from '../../domain/typen';

const REITER: { name: string; roemisch: string; titel: string; kurz?: string; modul: Einkunftsart | 'uebersicht' }[] = [
  { name: 'index', roemisch: 'I', titel: 'Belege', modul: 'uebersicht' },
  { name: 'einkommen', roemisch: 'Σ', titel: 'Einkünfte', modul: 'uebersicht' },
  { name: 'arbeitnehmer', roemisch: 'II', titel: 'Arbeitnehmer', kurz: 'Arbeit', modul: 'arbeitnehmer' },
  { name: 'vermietung', roemisch: 'III', titel: 'Vermietung', modul: 'vuv' },
  { name: 'paragraf18', roemisch: 'IV', titel: '§18 EStG', modul: 'par18' },
  { name: 'privat', roemisch: 'V', titel: 'Privat', modul: 'privat' },
];

export default function TabsLayout() {
  const f = useFarben();
  const { einstellungen, haushalt } = useApp();
  if (!einstellungen.ersterStartErledigt || !haushalt) return <Redirect href="/einrichtung" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: f.paper, borderTopColor: f.hairline },
        tabBarActiveTintColor: f.ink,
        tabBarInactiveTintColor: f.inkSoft,
        tabBarLabelStyle: { fontFamily: SCHRIFT.text, fontSize: 11 },
      }}
    >
      {REITER.map((r) => {
        const sichtbar = r.modul === 'uebersicht' || einstellungen.aktiveModule.includes(r.modul);
        const farbe = akzent(f, r.modul).text;
        return (
          <Tabs.Screen
            key={r.name}
            name={r.name}
            options={{
              href: sichtbar ? undefined : null,
              title: r.kurz ?? r.titel,
              tabBarAccessibilityLabel: `Reiter ${r.roemisch}, ${r.titel}`,
              tabBarIcon: ({ focused }) => (
                <T
                  style={{ fontFamily: SCHRIFT.titel, fontSize: 18, lineHeight: 22 }}
                  farbe={focused ? farbe : f.inkSoft}
                  allowFontScaling={false}
                >
                  {r.roemisch}
                </T>
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}
