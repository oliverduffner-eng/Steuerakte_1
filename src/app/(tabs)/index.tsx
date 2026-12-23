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
import { hatBeleg, summenJeKategorie } from '../../domain/buchungen';
import { formatEuro } from '../../domain/geld';
import { kategorieAnzeige } from '../../domain/kategorien';
import type { Buchung, Einkunftsart, PersonenFilter } from '../../domain/typen';
import { useApp } from '../../ui/AppZustand';
import { useEingangskorb, useJahresdaten, useSteuerdaten } from '../../ui/daten';
import { SteuerKarte, WasFehltKarte } from '../../ui/SteuerKarte';
import { FristenKarte } from '../../ui/FristenKarte';
import { BetonteUeberschrift, DunkleKarte, Karte, KeineBeratung, Knopf, Meldung, T, Trennlinie } from '../../ui/komponenten';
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
  const zweiPersonen = haushalt.personen.length > 1;
  const name = (id: string) => haushalt.personen.find((p) => p.id === id)?.name ?? id;
  const jahrBuchungen = daten.buchungen.filter((b) => b.steuerjahr === jahr);
  // Belege im Mittelpunkt (Oli 23.12.2026): erfasste Ausgaben des Jahres, mit und ohne Beleg
  const eigene = jahrBuchungen.filter((b) => personFilter === 'beide' || b.person === personFilter || b.person === 'gemeinsam');
  const ausgaben = eigene.filter((b) => b.typ === 'ausgabe' && !b.rechner);
  const summeAusgaben = ausgaben.reduce((s, b) => s + b.betragCent, 0);
  const mitBeleg = ausgaben.filter((b) => hatBeleg(b)).length;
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

        <Karte>
          <T art="textFett">Tipp: Jeder Bon zählt</T>
          <T art="klein">
            Farbe, Werkzeug oder Material für die Mietwohnung, Fachbuch, Arbeitsschuhe, Handwerkerrechnung: gleich fotografieren, auch kleine
            Beträge. Bei gemischter Nutzung zählt nur der berufliche bzw. vermietete Anteil.
          </T>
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

        <KeineBeratung />

        {voll ? (
          <>
            {steuer.fehler ? <Meldung text={steuer.fehler} /> : null}
            <SteuerKarte daten={steuer.daten} haushalt={haushalt} jahr={jahr} personFilter={personFilter} />
            <WasFehltKarte daten={steuer.daten} haushalt={haushalt} jahr={jahr} aktiveModule={einstellungen.aktiveModule} />
            <FristenKarte />
            <Karte>
              <T art="ueberschrift" accessibilityRole="header">
                Einkünfte {jahr}
              </T>
              {personen.map((p, i) => (
                <View key={p.person} style={{ gap: 2 }}>
                  {i > 0 ? <Trennlinie /> : null}
                  {zweiPersonen ? <T art="textFett">{name(p.person)}</T> : null}
                  {aktiv('arbeitnehmer') || p.hatArbeitnehmer ? (
                    <Zeile titel="II Arbeitnehmer" cent={p.hatArbeitnehmer ? p.arbeitnehmer.einkuenfteCent : 0} farbe={akzent(f, 'arbeitnehmer').text} />
                  ) : null}
                  {aktiv('vuv') || p.vuvCent !== 0 ? <Zeile titel="III Vermietung" cent={p.vuvCent} farbe={akzent(f, 'vuv').text} /> : null}
                  {aktiv('par18') || p.par18.gewinnCent !== 0 ? <Zeile titel="IV §18 Gewinn" cent={p.par18.gewinnCent} farbe={akzent(f, 'par18').text} /> : null}
                  <Zeile titel="Summe der Einkünfte" cent={p.summeCent} fett />
                </View>
              ))}
              {zweiPersonen && personFilter === 'beide' ? (
                <>
                  <Trennlinie />
                  <Zeile titel={haushalt.veranlagung === 'zusammen' ? 'Zusammen (Zusammenveranlagung)' : 'Beide zusammen (nur zur Info)'} cent={e.summeCent} fett />
                </>
              ) : null}
              <T art="klein">Verluste werden mit positiven Einkünften verrechnet.</T>
            </Karte>
          </>
        ) : null}

        {aktiv('arbeitnehmer') ? (
          <ModulKarte modul="arbeitnehmer" titel="II Werbungskosten nach Kategorie" buchungen={jahrBuchungen} personFilter={personFilter} pfad="/arbeitnehmer" />
        ) : null}
        {aktiv('vuv') ? (
          <ModulKarte modul="vuv" titel="III Vermietung nach Kategorie" buchungen={jahrBuchungen} personFilter={personFilter} pfad="/vermietung" />
        ) : null}
        {aktiv('par18') ? (
          <ModulKarte modul="par18" titel="IV §18 nach Kategorie" buchungen={jahrBuchungen} personFilter={personFilter} pfad="/paragraf18" />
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

function ModulKarte({
  modul,
  titel,
  buchungen,
  personFilter,
  pfad,
}: {
  modul: Einkunftsart;
  titel: string;
  buchungen: Buchung[];
  personFilter: PersonenFilter;
  pfad: '/arbeitnehmer' | '/vermietung' | '/paragraf18';
}) {
  const f = useFarben();
  const farbe = akzent(f, modul).flaeche;
  const eigene = buchungen.filter(
    (b) => b.einkunftsart === modul && (personFilter === 'beide' || b.person === personFilter || b.person === 'gemeinsam'),
  );
  const ohneBeleg = eigene.filter((b) => !hatBeleg(b)).length;
  const einnahmen = summenJeKategorie(eigene.filter((b) => b.typ === 'einnahme'));
  const ausgaben = summenJeKategorie(eigene.filter((b) => b.typ === 'ausgabe'));
  const max = Math.max(1, ...[...einnahmen, ...ausgaben].map((k) => Math.abs(k.summeCent)));
  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift" accessibilityRole="header">
        {titel}
      </T>
      {eigene.length === 0 ? <T art="klein">Noch keine Einträge in diesem Jahr.</T> : null}
      {einnahmen.length > 0 ? <T art="textFett">Einnahmen</T> : null}
      {einnahmen.map((k) => (
        <Balken key={`e${k.kategorie}`} titel={kategorieAnzeige(modul, k.kategorie)} cent={k.summeCent} max={max} farbe={f.forest} />
      ))}
      {einnahmen.length > 0 && ausgaben.length > 0 ? <T art="textFett">Ausgaben</T> : null}
      {ausgaben.map((k) => (
        <Balken key={`a${k.kategorie}`} titel={kategorieAnzeige(modul, k.kategorie)} cent={k.summeCent} max={max} farbe={k.summeCent < 0 ? f.forest : farbe} />
      ))}
      {modul === 'vuv' && personFilter !== 'beide' && eigene.some((b) => b.person === 'gemeinsam') ? (
        <T art="klein">Bei Miteigentum zeigen die Balken die Beträge des ganzen Objekts.</T>
      ) : null}
      {ohneBeleg > 0 ? (
        <Knopf
          titel={`${ohneBeleg} ${ohneBeleg === 1 ? 'Eintrag' : 'Einträge'} ohne Beleg zeigen`}
          art="leise"
          symbol="alert-circle"
          onPress={() => router.push({ pathname: pfad, params: { filter: 'ohneBeleg', t: String(Date.now()) } })}
        />
      ) : null}
      <Knopf titel="Zu den Einträgen" art="leise" symbol="arrow-right" onPress={() => router.push(pfad)} />
    </Karte>
  );
}

function Balken({ titel, cent, max, farbe }: { titel: string; cent: number; max: number; farbe: string }) {
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <T style={{ flexShrink: 1 }}>{titel}</T>
        <T art="zahl" style={{ flexShrink: 0 }}>
          {formatEuro(cent)}
        </T>
      </View>
      <View style={{ height: 8, borderRadius: 2, width: `${Math.max(2, (Math.abs(cent) / max) * 100)}%`, backgroundColor: farbe }} />
    </View>
  );
}

function Zeile({ titel, cent, fett, farbe }: { titel: string; cent: number; fett?: boolean; farbe?: string }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <T art={fett ? 'textFett' : 'text'} farbe={farbe} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" farbe={cent < 0 ? f.seal : undefined} style={{ flexShrink: 0 }}>
        {formatEuro(cent)}
      </T>
    </View>
  );
}
