/**
 * Einkünfte je Einkunftsart (Wunsch Oli 23.12.2026, E-79): Einnahmen, Werbungskosten bzw.
 * Betriebsausgaben und Einkünfte, darunter die Beträge nach Kategorie. Ohne `art`: alle Arten und Gesamt.
 */
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { einkuenfteHaushalt } from '../domain/berechnung/einkuenfte';
import { EINKUNFTSART_INFO, einkunftsartenUebersicht, type Einkunftsart3 } from '../domain/berechnung/einkunftsarten';
import { useApp } from '../ui/AppZustand';
import { useJahresdaten } from '../ui/daten';
import { ModulKarte, Zeile } from '../ui/Einkuenfte';
import { InfoZeile, Karte, KeineBeratung, Meldung, T, Trennlinie } from '../ui/komponenten';
import { akzent, useFarben } from '../ui/theme';
import { useVollansicht } from '../ui/variante';

const PFAD: Record<Einkunftsart3, '/arbeitnehmer' | '/vermietung' | '/paragraf18'> = { arbeitnehmer: '/arbeitnehmer', vuv: '/vermietung', par18: '/paragraf18' };
const ARTEN: Einkunftsart3[] = ['arbeitnehmer', 'vuv', 'par18'];

export default function EinkuenfteSeite() {
  const f = useFarben();
  const voll = useVollansicht();
  const navigation = useNavigation();
  const { art } = useLocalSearchParams<{ art?: string }>();
  const { haushalt, jahr, personFilter, einstellungen } = useApp();
  const { daten, fehler } = useJahresdaten();
  const eine = ARTEN.find((a) => a === art);
  useEffect(() => {
    navigation.setOptions({ title: eine ? `${EINKUNFTSART_INFO[eine].titel} ${jahr}` : `Einkünfte ${jahr} gesamt` });
  }, [navigation, eine, jahr]);
  if (!haushalt) return null;
  const arten = eine ? [eine] : ARTEN.filter((a) => einstellungen.aktiveModule.includes(a));
  const zeilen = einkunftsartenUebersicht(daten, haushalt, jahr, personFilter, arten);
  const jahrBuchungen = daten.buchungen.filter((b) => b.steuerjahr === jahr && !b.geloeschtAm);
  const e = einkuenfteHaushalt(daten, haushalt, jahr);
  const personen = e.jePerson.filter((p) => personFilter === 'beide' || p.person === personFilter);
  const zwei = haushalt.personen.length > 1;
  const name = (id: string) => haushalt.personen.find((p) => p.id === id)?.name ?? id;

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      {voll
        ? zeilen.map((z) => (
            <Karte key={z.art} akzentFarbe={akzent(f, z.art).flaeche}>
              <T art="ueberschrift" accessibilityRole="header" farbe={akzent(f, z.art).text}>
                {z.roemisch} {z.titel}
              </T>
              <T art="klein">{z.paragraf}</T>
              <Zeile titel={z.einnahmenTitel} cent={z.einnahmenCent} />
              <Zeile titel={`− ${z.abzugTitel}`} cent={z.abzugCent} />
              <Trennlinie />
              <Zeile titel="= Einkünfte" cent={z.einkuenfteCent} fett />
              {z.hinweis ? <T art="klein">{z.hinweis}</T> : null}
            </Karte>
          ))
        : null}
      {eine ? (
        <ModulKarte modul={eine} titel="Nach Kategorie" buchungen={jahrBuchungen} personFilter={personFilter} pfad={PFAD[eine]} />
      ) : voll ? (
        <Karte>
          <InfoZeile zu="Summe der Einkünfte" info="Verluste einer Einkunftsart werden mit positiven Einkünften verrechnet (§ 2 Abs. 3 EStG). Bei Einzelveranlagung ist die Summe beider Personen nur zur Information.">
            <T art="ueberschrift" accessibilityRole="header">
              Summe der Einkünfte
            </T>
          </InfoZeile>
          {personen.map((p, i) => (
            <View key={p.person} style={{ gap: 2 }}>
              {i > 0 ? <Trennlinie /> : null}
              <Zeile titel={zwei ? name(p.person) : 'Summe'} cent={p.summeCent} fett={!zwei} />
            </View>
          ))}
          {zwei && personFilter === 'beide' ? (
            <>
              <Trennlinie />
              <Zeile titel={haushalt.veranlagung === 'zusammen' ? 'Zusammen (Zusammenveranlagung)' : 'Beide zusammen (nur zur Info)'} cent={e.summeCent} fett />
            </>
          ) : null}
        </Karte>
      ) : null}
      <KeineBeratung />
    </ScrollView>
  );
}
