/**
 * Reiter I Belege (Oli 23.12.2026: Belege und Einkünfte klar trennen): Belege erfassen,
 * zuletzt fotografierte Belege groß ansehen, zuletzt erfasste Einträge, Export.
 * Die Einkünfte, die Steuerschätzung und „Was fehlt noch?“ stehen im Reiter Einkünfte.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { Beleg } from '../../domain/belege';
import { formatDeutschesDatum } from '../../domain/datum';
import { hatBeleg } from '../../domain/buchungen';
import { formatEuro } from '../../domain/geld';
import { kategorieAnzeige } from '../../domain/kategorien';
import type { Einkunftsart } from '../../domain/typen';
import { ladeBelege } from '../../db/belege';
import { useApp } from '../../ui/AppZustand';
import { BelegVorschau } from '../../ui/Belege';
import { fehlerText, useEingangskorb, useJahresdaten } from '../../ui/daten';
import { BetonteUeberschrift, DunkleKarte, InfoZeile, Karte, KeineBeratung, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { SCHRIFT, TIPPFLAECHE, useFarben } from '../../ui/theme';

const BEREICH: Record<Einkunftsart, string> = { arbeitnehmer: 'Arbeit', vuv: 'Vermietung', par18: 'Nebentätigkeit', privat: 'Privat' };

export default function BelegeReiter() {
  const f = useFarben();
  const { umgebung, personFilter, haushalt, jahr, serienFehler, datenStand } = useApp();
  const { daten, fehler } = useJahresdaten();
  const eingangskorb = useEingangskorb();
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [belegFehler, setBelegFehler] = useState<string | null>(null);
  const belegeLaden = useCallback(async () => {
    try {
      setBelege(await ladeBelege(umgebung.db, 'alle'));
      setBelegFehler(null);
    } catch (e) {
      setBelegFehler(fehlerText(e));
    }
  }, [umgebung.db]);
  useFocusEffect(
    useCallback(() => {
      belegeLaden();
    }, [belegeLaden, datenStand]),
  );
  if (!haushalt) return null;
  const jahrBuchungen = daten.buchungen.filter((b) => b.steuerjahr === jahr);
  // Belege im Mittelpunkt (Oli 23.12.2026): erfasste Ausgaben des Jahres, mit und ohne Beleg
  const eigene = jahrBuchungen.filter((b) => personFilter === 'beide' || b.person === personFilter || b.person === 'gemeinsam');
  const ausgaben = eigene.filter((b) => b.typ === 'ausgabe' && !b.rechner);
  const summeAusgaben = ausgaben.reduce((s, b) => s + b.betragCent, 0);
  const mitBeleg = ausgaben.filter((b) => hatBeleg(b)).length;
  const zuletzt = [...eigene].sort((x, y) => y.erstelltAm.localeCompare(x.erstelltAm)).slice(0, 5);
  // erster Beleg je Eintrag, für das Vorschaubild in „Zuletzt erfasst“
  const belegZuBuchung = new Map<string, Beleg>();
  for (const b of [...(belege ?? [])].reverse()) for (const id of b.buchungIds) belegZuBuchung.set(id, b);
  const neueste = (belege ?? []).slice(0, 12);

  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="I" titel="Belege" akzentFarbe={f.ink} mitEinstellungen />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
        {fehler ? <Meldung text={fehler} /> : null}
        {belegFehler ? <Meldung text={belegFehler} /> : null}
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
          {eingangskorb ? (
            <Pressable onPress={() => router.push('/belege')} accessibilityRole="button" style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}>
              <T art="textFett" farbe={f.champagnerText} style={{ textDecorationLine: 'underline' }}>Eingangskorb öffnen und zuordnen</T>
            </Pressable>
          ) : null}
        </DunkleKarte>

        <View style={{ gap: 8 }}>
          <BetonteUeberschrift betont="Zuletzt" nach="fotografiert" art="ueberschrift" />
          {belege === null ? null : neueste.length === 0 ? (
            <T art="klein">Noch keine Belege. Foto machen, speichern, fertig.</T>
          ) : (
            <>
              <T art="klein">Antippen, um den Beleg groß anzusehen.</T>
              <ScrollView horizontal contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
                {neueste.map((b) => (
                  <BelegVorschau key={b.id} beleg={b} groesse={88} onPress={() => router.push({ pathname: '/beleg-ansicht', params: { id: b.id, details: '1' } })} />
                ))}
              </ScrollView>
            </>
          )}
          <Knopf titel="Alle Belege ansehen und suchen" art="sekundaer" symbol="search" onPress={() => router.push({ pathname: '/belege', params: { ansicht: 'alle' } })} />
        </View>

        <Karte>
          <InfoZeile zu="Tipp" info="Farbe, Werkzeug oder Material für die Mietwohnung, Fachbuch, Arbeitsschuhe, Handwerkerrechnung: gleich fotografieren, auch kleine Beträge. Bei gemischter Nutzung zählt nur der berufliche bzw. vermietete Anteil.">
            <T art="textFett">Tipp: Jeder Bon zählt. Gleich fotografieren.</T>
          </InfoZeile>
        </Karte>

        {zuletzt.length ? (
          <View style={{ gap: 8 }}>
            <BetonteUeberschrift betont="Zuletzt" nach="erfasst" art="ueberschrift" />
            <Karte style={{ gap: 0, paddingVertical: 6 }}>
              {zuletzt.map((b, i) => {
                const beleg = belegZuBuchung.get(b.id);
                return (
                  <View key={b.id} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: f.hairline, paddingVertical: 8 }}>
                    {beleg ? (
                      <BelegVorschau beleg={beleg} groesse={48} onPress={() => router.push({ pathname: '/beleg-ansicht', params: { buchung: b.id } })} />
                    ) : (
                      <View style={{ width: 48, alignItems: 'center' }}>
                        <Feather name={hatBeleg(b) ? 'check-circle' : 'alert-circle'} size={20} color={hatBeleg(b) ? f.betont : f.seal} />
                      </View>
                    )}
                    <Pressable
                      onPress={() => router.push({ pathname: '/buchung', params: { einkunftsart: b.einkunftsart, id: b.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${kategorieAnzeige(b.einkunftsart, b.kategorie)}, ${BEREICH[b.einkunftsart]}, ${formatEuro(b.betragCent)}${hatBeleg(b) ? ', mit Beleg' : ', ohne Beleg'}`}
                      accessibilityHint="Öffnet den Eintrag"
                      style={{ flex: 1, minHeight: TIPPFLAECHE, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                    >
                      <View style={{ flex: 1 }}>
                        <T art="textFett" numberOfLines={1}>{b.beschreibung || kategorieAnzeige(b.einkunftsart, b.kategorie)}</T>
                        <T art="klein">
                          {formatDeutschesDatum(b.datum)} · {BEREICH[b.einkunftsart]}
                        </T>
                      </View>
                      <T art="zahl" farbe={b.typ === 'einnahme' ? f.forest : undefined}>{formatEuro(b.betragCent)}</T>
                    </Pressable>
                  </View>
                );
              })}
            </Karte>
          </View>
        ) : null}

        <Knopf titel={`Jahresliste ${jahr} mit Belegen exportieren`} art="sekundaer" symbol="share" onPress={() => router.push('/export')} />
        <Knopf titel="Wiederkehrende Einträge" art="sekundaer" symbol="repeat" onPress={() => router.push('/serien')} />
        <Knopf titel="Papierkorb" art="leise" symbol="trash-2" onPress={() => router.push('/papierkorb')} />
        <KeineBeratung />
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
