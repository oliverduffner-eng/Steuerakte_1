/**
 * Reiter III Vermietung: Objekte mit Jahresergebnis (Anteil je Person bei
 * Miteigentum) und die Einträge, wahlweise je Objekt gefiltert.
 */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { formatEuro, formatProzent, VOLLER_ANTEIL } from '../../domain/geld';
import { personName } from '../../domain/haushalt';
import type { Objekt } from '../../domain/typen';
import { objektErgebnis } from '../../domain/vuv';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { useJahresdaten } from '../../ui/daten';
import { Karte, Knopf, Meldung, T } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, TIPPFLAECHE, useFarben } from '../../ui/theme';

export default function VermietungSeite() {
  const f = useFarben();
  const farbe = akzent(f, 'vuv').flaeche;
  const { jahr, haushalt, personFilter } = useApp();
  const { daten, fehler, geladen } = useJahresdaten();
  const [auswahl, setAuswahl] = useState<string | undefined>(undefined);
  const aktive = useMemo(
    () =>
      daten.objekte.filter(
        (o) =>
          (!o.archiviert || daten.buchungen.some((b) => b.objektId === o.id && b.steuerjahr === jahr)) &&
          (personFilter === 'beide' || o.eigentum.some((e) => e.person === personFilter)),
      ),
    [daten, jahr, personFilter],
  );
  const gewaehlt = aktive.find((o) => o.id === auswahl);

  const kopf = (
    <View style={{ gap: 12 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      {geladen && daten.objekte.length === 0 ? (
        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Erstes Objekt anlegen</T>
          <T>
            Lege zuerst die vermietete Wohnung oder das Haus an, mit Eigentumsanteilen (z. B. 50 % / 50 %). Alle Einnahmen
            und Ausgaben hängen dann an diesem Objekt; die App verteilt das Ergebnis auf die Eigentümer.
          </T>
        </Karte>
      ) : null}
      {aktive.map((o) => (
        <ObjektKarte key={o.id} o={o} jahr={jahr} farbe={farbe} daten={daten.buchungen} haushaltNamen={(id) => (haushalt ? personName(haushalt, id) : id)} />
      ))}
      <Knopf titel="Objekt anlegen" art="sekundaer" symbol="home" farbe={farbe} onPress={() => router.push('/objekt')} />
      {aktive.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {[{ id: undefined as string | undefined, name: 'Alle Objekte' }, ...aktive].map((o) => {
            const aktiv = auswahl === o.id;
            return (
              <Pressable
                key={o.id ?? 'alle'}
                onPress={() => setAuswahl(o.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: aktiv }}
                accessibilityLabel={`Einträge zeigen: ${o.name}`}
                style={{
                  minHeight: TIPPFLAECHE,
                  paddingHorizontal: 12,
                  borderWidth: 1.5,
                  borderRadius: 22,
                  justifyContent: 'center',
                  borderColor: aktiv ? farbe : f.hairline,
                  backgroundColor: aktiv ? farbe : 'transparent',
                }}
              >
                <T art="klein" farbe={aktiv ? f.aufAkzent : f.ink}>
                  {o.name}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="III" titel="Vermietung" akzentFarbe={farbe} />
      <BuchungsListe
        einkunftsart="vuv"
        akzentFarbe={farbe}
        kopf={kopf}
        objektId={gewaehlt?.id}
        plusParams={gewaehlt ? { objekt: gewaehlt.id } : undefined}
        plusDeaktiviert={daten.objekte.length === 0 ? 'Bitte zuerst ein Objekt anlegen.' : undefined}
        leerText={`Noch keine Einträge für ${jahr}. Tippe auf Plus. Tipp: Die Miete als wiederkehrenden Eintrag anlegen.`}
      />
    </View>
  );
}

function ObjektKarte({
  o,
  jahr,
  farbe,
  daten,
  haushaltNamen,
}: {
  o: Objekt;
  jahr: number;
  farbe: string;
  daten: Parameters<typeof objektErgebnis>[1];
  haushaltNamen: (id: 'A' | 'B') => string;
}) {
  const f = useFarben();
  const e = objektErgebnis(o, daten, jahr);
  const summeEigentum = o.eigentum.reduce((s, x) => s + x.anteilProzent, 0);
  const anteile = [...e.jePerson.entries()];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/objekt', params: { id: o.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${o.name}: Einnahmen ${formatEuro(e.einnahmenCent)}, Ausgaben ${formatEuro(e.ausgabenCent)}, Ergebnis ${formatEuro(e.ergebnisCent)}`}
      accessibilityHint="Öffnet das Objekt zum Bearbeiten"
    >
      <Karte akzentFarbe={farbe}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T art="ueberschrift" style={{ flexShrink: 1 }}>
            {o.name}
            {o.archiviert ? ' (archiviert)' : ''}
          </T>
          <Feather name="edit-2" size={18} color={f.inkSoft} />
        </View>
        <Zeile titel="Einnahmen" wert={e.einnahmenCent} />
        <Zeile titel="Werbungskosten" wert={-e.ausgabenCent} />
        <View style={{ height: 1, backgroundColor: f.hairline }} />
        <Zeile titel={`Ergebnis ${jahr}`} wert={e.ergebnisCent} fett />
        {o.eigentum.length > 1 || summeEigentum < VOLLER_ANTEIL
          ? anteile.map(([p, cent]) => (
              <Zeile key={p} titel={`davon ${haushaltNamen(p)} (${formatProzent(o.eigentum.find((x) => x.person === p)?.anteilProzent ?? 0)})`} wert={cent} klein />
            ))
          : null}
        {o.vermieteterAnteilProzent < VOLLER_ANTEIL ? (
          <T art="klein">Vermietet: {formatProzent(o.vermieteterAnteilProzent)} (Rest selbst genutzt)</T>
        ) : null}
      </Karte>
    </Pressable>
  );
}

function Zeile({ titel, wert, fett, klein }: { titel: string; wert: number; fett?: boolean; klein?: boolean }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <T art={klein ? 'klein' : fett ? 'textFett' : 'text'} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" farbe={wert < 0 && fett ? f.seal : undefined}>
        {formatEuro(wert)}
      </T>
    </View>
  );
}
