/**
 * Reiter I Übersicht (SPEC 6.1, 6.2): Jahresaufstellung je Person und Haushalt,
 * Einkünfte je Einkunftsart, Balkendiagramme nach Kategorie, Einträge ohne Beleg.
 * Steuerschätzung (6.3) mit Sätzen, Vergleich der Veranlagungsformen und „Was fehlt noch?“.
 */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { formatDeutschesDatum } from '../../domain/datum';
import { einkuenfteHaushalt } from '../../domain/berechnung/einkuenfte';
import { einkunftsartenUebersicht } from '../../domain/berechnung/einkunftsarten';
import { hatBeleg } from '../../domain/buchungen';
import { formatEuro } from '../../domain/geld';
import { kategorieAnzeige } from '../../domain/kategorien';
import type { Einkunftsart } from '../../domain/typen';
import { useApp } from '../../ui/AppZustand';
import { useEingangskorb, useJahresdaten, useSteuerdaten } from '../../ui/daten';
import { SteuerKarte, WasFehltKnopf } from '../../ui/SteuerKarte';
import { FristenKarte } from '../../ui/FristenKarte';
import { BetonteUeberschrift, DunkleKarte, InfoZeile, Karte, KeineBeratung, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, SCHRIFT, TIPPFLAECHE, useFarben } from '../../ui/theme';
import { useVollansicht } from '../../ui/variante';

const BEREICH: Record<Einkunftsart, string> = { arbeitnehmer: 'Arbeit', vuv: 'Vermietung', par18: 'Nebentätigkeit', privat: 'Privat' };

export default function Uebersicht() {
  const f = useFarben();
  const voll = useVollansicht();
  const { einstellungen, personFilter, haushalt, jahr, serienFehler } = useApp();
  const { daten, fehler } = useJahresdaten();
  const eingangskorb = useEingangskorb();
  const steuer = useSteuerdaten();
  if (!haushalt) return null;
  const aktiv = (m: Einkunftsart) => einstellungen.aktiveModule.includes(m);
  const e = einkuenfteHaushalt(daten, haushalt, jahr);
  const personen = e.jePerson.filter((p) => personFilter === 'beide' || p.person === personFilter);
  const jahrBuchungen = daten.buchungen.filter((b) => b.steuerjahr === jahr);
  // Belege im Mittelpunkt (Oli 23.12.2026): erfasste Ausgaben des Jahres, mit und ohne Beleg
  const eigene = jahrBuchungen.filter((b) => personFilter === 'beide' || b.person === personFilter || b.person === 'gemeinsam');
  const ausgaben = eigene.filter((b) => b.typ === 'ausgabe' && !b.rechner);
  const summeAusgaben = ausgaben.reduce((s, b) => s + b.betragCent, 0);
  const mitBeleg = ausgaben.filter((b) => hatBeleg(b)).length;
  const arten = einkunftsartenUebersicht(daten, haushalt, jahr, personFilter, (['arbeitnehmer', 'vuv', 'par18'] as const).filter((m) => aktiv(m)));
  const zuletzt = [...eigene].sort((x, y) => y.erstelltAm.localeCompare(x.erstelltAm)).slice(0, 5);

  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="I" titel="Übersicht" akzentFarbe={f.ink} mitEinstellungen />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        {fehler ? <Meldung text={fehler} /> : null}
        {serienFehler.map((t) => (
          <Meldung key={t} text={`Wiederkehrender Eintrag: ${t}`} />
        ))}

        <DunkleKarte style={{ gap: 12 }}>
          <BetonteUeberschrift vor="Deine" betont="Belege" nach={String(jahr)} aufDunkel />
          <View accessible accessibilityLabel={`Belegsumme der Ausgaben ${jahr}, brutto vor Anteilen: ${formatEuro(summeAusgaben)}`}>
            <T art="klein" farbe={f.aufNachtblau}>Belegsumme Ausgaben (brutto, vor Anteilen)</T>
            <T art="zahlGross" farbe={f.aufNachtblau} style={{ fontSize: 44, lineHeight: 52 }}>
              {formatEuro(summeAusgaben)}
            </T>
          </View>
          <HellZeile titel="Einträge mit Beleg" wert={`${mitBeleg} von ${ausgaben.length}`} />
          <HellZeile titel="Ohne Beleg" wert={String(ausgaben.length - mitBeleg)} warnung={ausgaben.length - mitBeleg > 0} />
          <HellZeile titel="Fotos im Eingangskorb" wert={eingangskorb === null ? '–' : String(eingangskorb)} />
          <Knopf titel="Beleg erfassen" symbol="camera" onPress={() => router.push('/schnell')} style={{ minHeight: 56 }} />
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Pressable onPress={() => router.push('/belege')} accessibilityRole="button" style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}>
              <T art="textFett" farbe={f.champagnerText} style={{ textDecorationLine: 'underline' }}>Eingangskorb und alle Belege</T>
            </Pressable>
          </View>
        </DunkleKarte>

        {voll ? <WasFehltKnopf daten={steuer.daten} haushalt={haushalt} jahr={jahr} aktiveModule={einstellungen.aktiveModule} /> : null}

        <Karte>
          <InfoZeile zu="Tipp" info="Farbe, Werkzeug oder Material für die Mietwohnung, Fachbuch, Arbeitsschuhe, Handwerkerrechnung: gleich fotografieren, auch kleine Beträge. Bei gemischter Nutzung zählt nur der berufliche bzw. vermietete Anteil.">
            <T art="textFett">Tipp: Jeder Bon zählt. Gleich fotografieren.</T>
          </InfoZeile>
        </Karte>

        {zuletzt.length ? (
          <View style={{ gap: 8 }}>
            <BetonteUeberschrift betont="Zuletzt" nach="erfasst" art="ueberschrift" />
            <Karte style={{ gap: 0, paddingVertical: 6 }}>
              {zuletzt.map((b, i) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.push({ pathname: '/buchung', params: { einkunftsart: b.einkunftsart, id: b.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${kategorieAnzeige(b.einkunftsart, b.kategorie)}, ${BEREICH[b.einkunftsart]}, ${formatEuro(b.betragCent)}${hatBeleg(b) ? ', mit Beleg' : ', ohne Beleg'}`}
                  style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: f.hairline, paddingVertical: 8 }}
                >
                  <Feather name={hatBeleg(b) ? 'check-circle' : 'alert-circle'} size={20} color={hatBeleg(b) ? f.betont : f.seal} />
                  <View style={{ flex: 1 }}>
                    <T art="textFett" numberOfLines={1}>{b.beschreibung || kategorieAnzeige(b.einkunftsart, b.kategorie)}</T>
                    <T art="klein">
                      {formatDeutschesDatum(b.datum)} · {BEREICH[b.einkunftsart]}
                    </T>
                  </View>
                  <T art="zahl" farbe={b.typ === 'einnahme' ? f.forest : undefined}>{formatEuro(b.betragCent)}</T>
                </Pressable>
              ))}
            </Karte>
          </View>
        ) : null}

        <Knopf titel={`Jahresliste ${jahr} mit Belegen exportieren`} art="sekundaer" symbol="share" onPress={() => router.push('/export')} />

        {/* In der Vollansicht steht der Hinweis in der Steuerkarte */}
        {voll ? null : <KeineBeratung />}

        {voll ? (
          <>
            {steuer.fehler ? <Meldung text={steuer.fehler} /> : null}
            <SteuerKarte daten={steuer.daten} haushalt={haushalt} jahr={jahr} personFilter={personFilter} />
            <FristenKarte />
          </>
        ) : null}

        {arten.length ? (
          <View style={{ gap: 8 }}>
            <BetonteUeberschrift vor="Deine" betont="Einkünfte" nach={String(jahr)} art="ueberschrift" />
            {arten.map((z) => (
              <EinkunftsartKnopf
                key={z.art}
                roemisch={z.roemisch}
                titel={z.titel}
                unter={voll ? `${z.paragraf} · Einkünfte` : `${z.paragraf} · nach Kategorie`}
                betragCent={voll ? z.einkuenfteCent : null}
                farbe={akzent(f, z.art).flaeche}
                onPress={() => router.push({ pathname: '/einkuenfte', params: { art: z.art } })}
              />
            ))}
            {voll ? (
              <EinkunftsartKnopf
                roemisch="Σ"
                titel="Gesamt"
                unter="Summe der Einkünfte"
                betragCent={personen.reduce((s, p) => s + p.summeCent, 0)}
                farbe={f.ink}
                onPress={() => router.push('/einkuenfte')}
              />
            ) : null}
          </View>
        ) : null}

        {voll ? <Knopf titel="Leitfaden: Was kann ich absetzen?" art="sekundaer" symbol="book-open" onPress={() => router.push('/leitfaden')} /> : null}
        <Knopf titel="Wiederkehrende Einträge" art="sekundaer" symbol="repeat" onPress={() => router.push('/serien')} />
        <Knopf titel="Papierkorb" art="leise" symbol="trash-2" onPress={() => router.push('/papierkorb')} />
      </ScrollView>
    </View>
  );
}

function HellZeile({ titel, wert, warnung }: { titel: string; wert: string; warnung?: boolean }) {
  const f = useFarben();
  return (
    <View
      style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', paddingTop: 8 }}
      accessible
      accessibilityLabel={`${titel}: ${wert}`}
    >
      <T farbe={f.aufNachtblau}>{titel}</T>
      <T art="zahl" farbe={warnung ? f.champagnerText : f.aufNachtblau} style={{ fontFamily: SCHRIFT.titel }}>
        {wert}
      </T>
    </View>
  );
}


function EinkunftsartKnopf({
  roemisch,
  titel,
  unter,
  betragCent,
  farbe,
  onPress,
}: {
  roemisch: string;
  titel: string;
  unter: string;
  betragCent: number | null;
  farbe: string;
  onPress: () => void;
}) {
  const f = useFarben();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${titel}, ${unter}${betragCent !== null ? `: ${formatEuro(betragCent)}` : ''}`}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 18,
        backgroundColor: f.paperRaised,
        borderLeftWidth: 6,
        borderLeftColor: farbe,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <T art="ueberschrift" farbe={farbe} style={{ minWidth: 36 }}>
        {roemisch}
      </T>
      <View style={{ flex: 1 }}>
        <T art="textFett">{titel}</T>
        <T art="klein">{unter}</T>
      </View>
      {betragCent !== null ? (
        <T art="zahl" farbe={betragCent < 0 ? f.seal : undefined} style={{ fontFamily: SCHRIFT.titel }}>
          {formatEuro(betragCent)}
        </T>
      ) : null}
      <Feather name="chevron-right" size={20} color={f.inkSoft} />
    </Pressable>
  );
}
