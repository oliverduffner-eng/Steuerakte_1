/**
 * Übersicht (SPEC 6.3, Wunsch Oli 20.12.2026): voraussichtliche Erstattung oder Nachzahlung,
 * Grenz-, Durchschnitts- und persönlicher Steuersatz mit Erklärung, Vergleich der Veranlagungsformen,
 * „Was fehlt noch?“.
 */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { berechneSteuer, vergleicheVeranlagung, type Steuerdaten, type Steuerergebnis } from '../domain/berechnung/steuer';
import { wasFehltNoch, type FehltHinweis } from '../domain/berechnung/wasFehlt';
import { formatEuro, formatProzent } from '../domain/geld';
import { statusText } from '../domain/jahreswerte';
import type { Einkunftsart, Haushalt, PersonenFilter } from '../domain/typen';
import { InfoZeile, Karte, KeineBeratung, Knopf, T, Trennlinie } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

export function useSteuerErgebnis(daten: Steuerdaten | null, haushalt: Haushalt | null, jahr: number) {
  return useMemo(() => {
    if (!daten || !haushalt) return { ergebnisse: [] as Steuerergebnis[], vergleich: null, fehler: null as string | null };
    try {
      return { ergebnisse: berechneSteuer(daten, haushalt, jahr), vergleich: vergleicheVeranlagung(daten, haushalt, jahr), fehler: null };
    } catch (e) {
      return { ergebnisse: [], vergleich: null, fehler: `Die Steuer konnte nicht berechnet werden: ${e instanceof Error ? e.message : String(e)}` };
    }
  }, [daten, haushalt, jahr]);
}

/** Satz in Prozent mit einer Nachkommastelle („31,6 %“). */
export const satz = (hundertstel: number) => formatProzent(Math.round(hundertstel / 10) * 10);

export function ergebnisTitel(r: Steuerergebnis, h: Haushalt): string {
  if (r.splitting) return 'Zusammenveranlagung';
  return h.personen.length > 1 ? (h.personen.find((p) => p.id === r.personen[0])?.name ?? r.personen[0]) : '';
}

export function SteuerKarte({ daten, haushalt, jahr, personFilter }: { daten: Steuerdaten | null; haushalt: Haushalt; jahr: number; personFilter: PersonenFilter }) {
  const f = useFarben();
  const { ergebnisse, vergleich, fehler } = useSteuerErgebnis(daten, haushalt, jahr);
  const sichtbar = ergebnisse.filter((r) => r.splitting || personFilter === 'beide' || r.personen.includes(personFilter));
  return (
    <Karte akzentFarbe={f.ink}>
      <T art="ueberschrift" accessibilityRole="header">
        Steuer {jahr} (Schätzung)
      </T>
      {fehler ? <T farbe={f.seal}>{fehler}</T> : null}
      {!daten && !fehler ? <T art="klein">Wird berechnet …</T> : null}
      {sichtbar.map((r, i) => {
        const titel = ergebnisTitel(r, haushalt);
        const g = r.ergebnis.gesamtCent;
        const status = statusText(r.wertStatus);
        return (
          <View key={r.personen.join('')} style={{ gap: 6 }}>
            {i > 0 ? <Trennlinie /> : null}
            {titel ? <T art="textFett">{titel}</T> : null}
            <View accessible accessibilityLabel={`${g >= 0 ? 'Voraussichtliche Erstattung' : 'Voraussichtliche Nachzahlung'}: ${formatEuro(Math.abs(g))}`} style={{ gap: 2 }}>
              <T art="klein">{g >= 0 ? 'Voraussichtliche Erstattung' : 'Voraussichtliche Nachzahlung'}</T>
              <T art="titel" farbe={g >= 0 ? f.forest : f.seal}>
                {formatEuro(Math.abs(g))}
              </T>
            </View>
            <InfoZeile zu="Grenzsteuersatz" info={`Jeder weitere Euro, den du absetzt, spart dir etwa ${Math.round(r.grenzsteuersatz / 100)} Cent (Einkommensteuer, Soli und Kirchensteuer).`}>
              <SatzZeile titel="Grenzsteuersatz" wert={r.grenzsteuersatz} />
            </InfoZeile>
            <InfoZeile zu="Durchschnittssteuersatz" info={`Tarifliche Einkommensteuer geteilt durch das zu versteuernde Einkommen (${formatEuro(r.zveCent)}).`}>
              <SatzZeile titel="Durchschnittssteuersatz" wert={r.durchschnittssteuersatz} />
            </InfoZeile>
            <InfoZeile zu="persönlichem Steuersatz" info={`Einkommensteuer nach Ermäßigungen im Verhältnis zur Summe deiner Einkünfte (${formatEuro(r.summeEinkuenfteCent)}).`}>
              <SatzZeile titel="Persönlicher Steuersatz" wert={r.persoenlicherSteuersatz} />
            </InfoZeile>
            {status ? <T art="klein" farbe={f.goldText}>Rechenwerte: {status}.</T> : null}
          </View>
        );
      })}
      {vergleich ? (
        <>
          <Trennlinie />
          <InfoZeile zu="Veranlagungsformen"
            info={`Zusammen ${formatEuro(vergleich.zusammenCent)}, einzeln ${formatEuro(vergleich.einzelCent)} (Einkommensteuer, Soli, Kirchensteuer).${haushalt.veranlagung === 'einzel' ? ' Gewählt ist Einzelveranlagung (Einstellungen).' : ''} Aussagekräftig erst, wenn alles eingetragen ist.`}
          >
            <T art="textFett">
              {vergleich.vorteilZusammenCent > 0
                ? `Zusammen ${formatEuro(vergleich.vorteilZusammenCent)} günstiger`
                : vergleich.vorteilZusammenCent < 0
                  ? `Einzeln ${formatEuro(-vergleich.vorteilZusammenCent)} günstiger`
                  : 'Zusammen und einzeln gleich'}
            </T>
          </InfoZeile>
        </>
      ) : null}
      <Knopf titel="Rechenweg Schritt für Schritt" art="sekundaer" symbol="list" onPress={() => router.push('/steuer')} />
      <KeineBeratung />
    </Karte>
  );
}

function SatzZeile({ titel, wert }: { titel: string; wert: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${satz(wert)}`}>
      <T style={{ flexShrink: 1 }}>{titel}</T>
      <T art="zahl">{satz(wert)}</T>
    </View>
  );
}

/** Auffälliger Knopf „Was fehlt noch?“ für die Übersicht (Wunsch Oli 23.12.2026): öffnet die Liste. */
export function WasFehltKnopf({ daten, haushalt, jahr, aktiveModule }: { daten: Steuerdaten | null; haushalt: Haushalt; jahr: number; aktiveModule: readonly Einkunftsart[] }) {
  const f = useFarben();
  const liste = useMemo<FehltHinweis[]>(() => (daten ? wasFehltNoch(daten, haushalt, jahr, aktiveModule) : []), [daten, haushalt, jahr, aktiveModule]);
  if (!daten) return null;
  const wichtig = liste.filter((h) => h.art === 'wichtig').length;
  const tipps = liste.length - wichtig;
  const farbe = wichtig ? f.seal : liste.length ? f.goldText : f.forest;
  const titel = liste.length === 0 ? 'Nichts Offensichtliches offen' : `Was fehlt noch? ${liste.length} ${liste.length === 1 ? 'Punkt' : 'Punkte'}`;
  const unter = liste.length === 0 ? 'Gut gemacht!' : [wichtig ? `${wichtig} wichtig` : '', tipps ? `${tipps} ${tipps === 1 ? 'Tipp' : 'Tipps'}` : ''].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.push('/was-fehlt')}
      accessibilityRole="button"
      accessibilityLabel={`${titel}. ${unter}`}
      accessibilityHint="Öffnet die Liste"
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 18,
        borderWidth: 2,
        borderColor: farbe,
        backgroundColor: f.paperRaised,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: farbe, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={liste.length ? 'alert-triangle' : 'check'} size={22} color={f.aufAkzent} />
      </View>
      <View style={{ flex: 1 }}>
        <T art="textFett">{titel}</T>
        <T art="klein">{unter}</T>
      </View>
      {liste.length ? <Feather name="chevron-right" size={22} color={f.inkSoft} /> : null}
    </Pressable>
  );
}

export function WasFehltKarte({ daten, haushalt, jahr, aktiveModule }: { daten: Steuerdaten | null; haushalt: Haushalt; jahr: number; aktiveModule: readonly Einkunftsart[] }) {
  const f = useFarben();
  const liste = useMemo<FehltHinweis[]>(() => (daten ? wasFehltNoch(daten, haushalt, jahr, aktiveModule) : []), [daten, haushalt, jahr, aktiveModule]);
  if (!daten) return null;
  return (
    <Karte>
      <T art="ueberschrift" accessibilityRole="header">
        Was fehlt noch?
      </T>
      {liste.length === 0 ? <T art="klein">Nichts Offensichtliches. Gut gemacht!</T> : null}
      {liste.map((h) => {
        const farbe = h.art === 'wichtig' ? f.seal : f.goldText;
        const inhalt = (
          <View style={{ flexDirection: 'row', gap: 10, borderLeftWidth: 4, borderLeftColor: farbe, paddingLeft: 10, paddingVertical: 6 }}>
            <Feather name={h.art === 'wichtig' ? 'alert-triangle' : 'info'} size={20} color={farbe} />
            <View style={{ flex: 1, gap: 2 }}>
              <T art="textFett" farbe={h.art === 'wichtig' ? f.seal : undefined}>{h.art === 'wichtig' ? 'Wichtig' : 'Tipp'}</T>
              <T>{h.text}</T>
              <T art="klein">{h.fundstelle}</T>
            </View>
            {h.ziel ? <Feather name="chevron-right" size={20} color={f.inkSoft} /> : null}
          </View>
        );
        return h.ziel ? (
          <Pressable
            key={h.id}
            onPress={() => router.push(h.ziel!)}
            accessibilityRole="button"
            accessibilityLabel={`${h.art === 'wichtig' ? 'Wichtig' : 'Tipp'}: ${h.text}`}
            accessibilityHint="Öffnet die passende Seite"
            style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}
          >
            {inhalt}
          </Pressable>
        ) : (
          <View key={h.id} accessible accessibilityLabel={`${h.art === 'wichtig' ? 'Wichtig' : 'Tipp'}: ${h.text}`}>
            {inhalt}
          </View>
        );
      })}
    </Karte>
  );
}
