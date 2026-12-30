/**
 * Bewirtungsbeleg: Muster und Pflichtangaben (Oli 30.12.2026, E-82).
 * Texte und Grenzen kommen aus src/domain/bewirtung.ts und jahreswerte.ts.
 */
import React from 'react';
import { ScrollView, View } from 'react-native';
import { bewirtungPruefliste, type Pruefpunkt } from '../domain/bewirtung';
import { useApp } from '../ui/AppZustand';
import { Karte, KeineBeratung, T, Trennlinie } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function BewirtungSeite() {
  const f = useFarben();
  const { jahr } = useApp();
  const l = bewirtungPruefliste(jahr);
  const abNr = { rechnung: 1, eigene: 1 + l.rechnung.length, ueber: 1 + l.rechnung.length + l.eigene.length };

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }}>
      <T>
        Ein Geschäftsessen zählt zu {l.abzugText}, aber nur mit vollständigem Beleg. Er besteht aus zwei Teilen: der Rechnung des Restaurants und deinen eigenen Angaben.
      </T>

      <T art="ueberschrift" accessibilityRole="header">So sieht er aus</T>
      <Muster />

      <Liste titel="Muss das Restaurant aufdrucken" punkte={l.rechnung} ab={abNr.rechnung} />
      <Liste titel="Ergänzt du selbst" punkte={l.eigene} ab={abNr.eigene} />
      <Liste titel={`Zusätzlich über ${l.grenzeText}`} punkte={l.ueberGrenze} ab={abNr.ueber} />

      <Karte>
        <T art="textFett">So gehst du vor</T>
        <T>1. Bon vor dem Gehen prüfen. Über {l.grenzeText} deinen Namen und deine Anschrift vom Restaurant aufnehmen lassen.</T>
        <T>2. Anlass und Teilnehmer auf den Bon oder ein angeheftetes Blatt schreiben, mit Datum unterschreiben.</T>
        <T>3. Beides zusammen fotografieren, in der App unter „Bewirtung“ speichern. Den Papierbeleg aufheben, er verblasst schnell.</T>
      </Karte>

      <Karte>
        <T art="textFett">Gut zu wissen</T>
        <T art="klein">• Nur mit Kollegen oder eigenen Mitarbeitern aus beruflichem Anlass: voll abziehbar. Halte auch hier Rechnung, Anlass und Teilnehmer fest, damit du den beruflichen Anlass belegen kannst.</T>
        <T art="klein">• Restaurants stellen Rechnungen an Unternehmer über {l.grenzeText} nach und nach auf E-Rechnung um (spätestens ab 2028). Kommt eine als Datei, hebe die Datei selbst auf, nicht nur ein Foto oder einen Ausdruck.</T>
        <T art="klein">• Im Ausland gelten im Grundsatz dieselben Angaben. Gibt es dort keinen gedruckten Bon, notiere das auf dem Beleg.</T>
        <T art="klein">Grundlage: § 4 Abs. 5 Satz 1 Nr. 2 und Abs. 7 EStG, § 9 Abs. 5 EStG, § 14 UStG, § 33 UStDV, BMF-Schreiben vom 19.11.2025, BFH vom 19.06.2008, VI R 33/07.</T>
      </Karte>
      <KeineBeratung />
    </ScrollView>
  );
}

function Liste({ titel, punkte, ab }: { titel: string; punkte: Pruefpunkt[]; ab: number }) {
  return (
    <Karte>
      <T art="ueberschrift" accessibilityRole="header">{titel}</T>
      {punkte.map((p, i) => (
        <View key={p.titel} style={{ flexDirection: 'row', gap: 10 }} accessible accessibilityLabel={`${ab + i}. ${p.titel}. ${p.text}`}>
          <Nr n={ab + i} />
          <View style={{ flex: 1, gap: 2 }}>
            <T art="textFett">{p.titel}</T>
            <T art="klein">{p.text}</T>
          </View>
        </View>
      ))}
    </Karte>
  );
}

function Nr({ n }: { n: number }) {
  const f = useFarben();
  return (
    <View style={{ alignSelf: 'flex-start', minWidth: 26, minHeight: 26, borderRadius: 13, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: f.auswahl }}>
      <T art="klein" farbe={f.aufAuswahl}>{n}</T>
    </View>
  );
}

/** Zeile des Musters mit der Nummer der passenden Pflichtangabe. */
function Zeile({ n, links, rechts, fett }: { n?: number; links: string; rechts?: string; fett?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ minWidth: 28 }}>{n ? <Nr n={n} /> : null}</View>
      <T art={fett ? 'textFett' : 'klein'} style={{ flex: 1 }}>{links}</T>
      {rechts ? <T art={fett ? 'textFett' : 'klein'}>{rechts}</T> : null}
    </View>
  );
}

/** Erfundenes Beispiel. Nummern wie in den Listen darunter (über der Kleinbetragsgrenze, daher mit allen Angaben). */
function Muster() {
  const f = useFarben();
  return (
    <Karte style={{ borderColor: f.auswahl, borderWidth: 1.5 }}>
      <T art="klein" style={{ textAlign: 'center' }}>MUSTER, frei erfunden</T>
      <Zeile n={1} links={'Gasthaus Beispiel\nMusterweg 1, 12345 Musterstadt'} fett />
      <Zeile n={11} links="Steuernummer 000/000/00000" />
      <Zeile n={12} links="Rechnung Nr. 4711" />
      <Zeile n={2} links="Datum und Tag der Bewirtung" rechts="12.05.2026" />
      <Zeile n={10} links={'Rechnung an: Erika Beispiel\nBeispielstraße 5, 12345 Musterstadt'} />
      <Trennlinie />
      <Zeile n={3} links="4 × Menü 1" rechts="214,00 €" />
      <Zeile links="4 × Mineralwasser 0,75 l" rechts="35,70 €" />
      <Zeile links="4 × Hauswein 0,2 l" rechts="35,70 €" />
      <Trennlinie />
      <Zeile n={4} links="Gesamtbetrag" rechts="285,40 €" fett />
      <Zeile n={13} links="Speisen: netto 200,00 €" rechts="7 % USt 14,00 €" />
      <Zeile links="Getränke: netto 60,00 €" rechts="19 % USt 11,40 €" />
      <Zeile n={5} links="TSE: Transaktion 12345, Seriennummern, QR-Code" />
      <Trennlinie />
      <T art="textFett">Eigene Angaben</T>
      <Zeile n={6} links="Anlass: Besprechung Angebot Website mit Muster GmbH" />
      <Zeile n={7} links="Teilnehmer: Erika Beispiel (Gastgeberin), Max Muster, Mia Muster, Ali Beispiel" />
      <Zeile n={8} links="Trinkgeld, vom Restaurant quittiert" rechts="14,60 €" />
      <Zeile n={9} links="12.05.2026, Unterschrift Erika Beispiel" />
      <Trennlinie />
      <Zeile links="In der App eintragen" rechts="300,00 €" fett />
    </Karte>
  );
}
