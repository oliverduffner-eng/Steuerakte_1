/**
 * Reiter III Vermietung: Objekte mit Jahresergebnis (Anteil je Person bei
 * Miteigentum) und die Einträge, wahlweise je Objekt gefiltert.
 */
import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { formatEuro, formatProzent, VOLLER_ANTEIL } from '../../domain/geld';
import { personName } from '../../domain/haushalt';
import { afaGebaeude, fehltFuerAfa, pruefung15 } from '../../domain/rechner';
import type { Buchung, Objekt } from '../../domain/typen';
import { erzeugeAfa } from '../../db/anlagen';
import { ladeBuchungenJahre } from '../../db/repository';
import { objektErgebnis } from '../../domain/vuv';
import { eigentumImJahr } from '../../domain/buchungen';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { fehlerText, useJahresdaten } from '../../ui/daten';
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
          (personFilter === 'beide' || eigentumImJahr(o, jahr).some((e) => e.person === personFilter)),
      ),
    [daten, jahr, personFilter],
  );
  const gewaehlt = aktive.find((o) => o.id === auswahl);

  // Für die 15-%-Prüfung: Einträge der drei Jahre nach dem Kauf (unabhängig vom gewählten Jahr)
  const { umgebung, datenStand, datenGeaendert } = useApp();
  // Gebäude-AfA direkt hier erzeugen, getrennt von der AfA der Arbeitsmittel (Olis Wunsch 22.12.2026)
  const [afaLaeuft, setAfaLaeuft] = useState(false);
  const [afaMeldung, setAfaMeldung] = useState<{ text: string; art: 'info' | 'fehler' } | null>(null);
  const gebaeudeAfa = async () => {
    if (afaLaeuft) return;
    setAfaLaeuft(true);
    setAfaMeldung(null);
    try {
      const r = await erzeugeAfa(umgebung, jahr, 'gebaeude');
      datenGeaendert();
      setAfaMeldung({
        text: `${r.geaendert === 0 ? 'Die Gebäude-AfA war schon aktuell.' : `${r.geaendert} Gebäude-AfA-Eintrag/Einträge angelegt oder aktualisiert.`}${r.ohneDaten.length ? ` Ohne Kaufdaten keine AfA: ${r.ohneDaten.join(', ')}.` : ''}`,
        art: 'info',
      });
    } catch (e) {
      setAfaMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setAfaLaeuft(false);
    }
  };
  const [kaufBuchungen, setKaufBuchungen] = useState<Buchung[]>([]);
  const [ladeFehler15, setLadeFehler15] = useState<string | null>(null);
  const kaufJahre = useMemo(() => {
    const s = new Set<number>();
    for (const o of daten.objekte) if (o.kaufdatum) for (let j = Number(o.kaufdatum.slice(0, 4)); j <= Number(o.kaufdatum.slice(0, 4)) + 3; j++) s.add(j);
    return [...s].sort();
  }, [daten.objekte]);
  useFocusEffect(
    useCallback(() => {
      let ab = false;
      ladeBuchungenJahre(umgebung.db, kaufJahre)
        .then((l) => !ab && (setKaufBuchungen(l.filter((b) => b.einkunftsart === 'vuv')), setLadeFehler15(null)))
        .catch((e) => !ab && setLadeFehler15(fehlerText(e)));
      return () => {
        ab = true;
      };
    }, [umgebung.db, kaufJahre, datenStand]),
  );

  const kopf = (
    <View style={{ gap: 12 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      {ladeFehler15 ? <Meldung text={ladeFehler15} /> : null}
      {afaMeldung ? <Meldung text={afaMeldung.text} art={afaMeldung.art} /> : null}
      {daten.objekte.length > 0 ? <Knopf titel={`Gebäude-AfA ${jahr} erzeugen`} art="sekundaer" symbol="refresh-cw" farbe={farbe} onPress={gebaeudeAfa} beschaeftigt={afaLaeuft} /> : null}
      {geladen && daten.objekte.length === 0 ? (
        <Karte akzentFarbe={farbe}>
          <T art="ueberschrift">Erstes Objekt anlegen</T>
          <T>
            Lege zuerst die vermietete Wohnung oder das Haus an, mit Eigentumsanteilen (z. B. 50 % / 50 %). Alle Einnahmen
            und Ausgaben hängen dann an diesem Objekt; die App verteilt das Ergebnis auf die Eigentümer.
          </T>
        </Karte>
      ) : null}
      {aktive.map((o, i) => (
        <ObjektKarte key={o.id} nr={i + 1} o={o} jahr={jahr} farbe={farbe} daten={daten.buchungen} kaufBuchungen={kaufBuchungen} haushaltNamen={(id) => (haushalt ? personName(haushalt, id) : id)} />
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

const ROEMISCH = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const ART_NAME: Record<Objekt['art'], string> = { wohnung: 'Wohnung', haus: 'Haus', sonstiges: 'Sonstiges Objekt' };

function ObjektKarte({
  nr,
  o,
  jahr,
  farbe,
  daten,
  kaufBuchungen,
  haushaltNamen,
}: {
  nr: number;
  o: Objekt;
  jahr: number;
  farbe: string;
  daten: Parameters<typeof objektErgebnis>[1];
  kaufBuchungen: readonly Buchung[];
  haushaltNamen: (id: 'A' | 'B') => string;
}) {
  const f = useFarben();
  const e = objektErgebnis(o, daten, jahr);
  const eigentum = eigentumImJahr(o, jahr);
  const summeEigentum = eigentum.reduce((s, x) => s + x.anteilProzent, 0);
  const anteile = [...e.jePerson.entries()];
  const afa = afaGebaeude(o, jahr);
  const afaGebucht = daten.some((b) => b.objektId === o.id && b.rechner === 'afa_gebaeude' && b.steuerjahr === jahr);
  const p15 = pruefung15(o, kaufBuchungen);
  const neu = (typ: 'einnahme' | 'ausgabe') => router.push({ pathname: '/buchung', params: { einkunftsart: 'vuv', typ, objekt: o.id } });
  return (
    <Karte akzentFarbe={farbe}>
      <Pressable
        onPress={() => router.push({ pathname: '/objekt', params: { id: o.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Objekt ${ROEMISCH[nr - 1] ?? nr}: ${o.name}, ${ART_NAME[o.art]}. Bearbeiten`}
        style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TIPPFLAECHE, gap: 8 }}
      >
        <View style={{ flexShrink: 1 }}>
          <T art="klein" farbe={farbe} style={{ letterSpacing: 1 }}>
            OBJEKT {ROEMISCH[nr - 1] ?? nr} · {ART_NAME[o.art].toUpperCase()}
            {o.archiviert ? ' · ARCHIVIERT' : ''}
          </T>
          <T art="ueberschrift">{o.name}</T>
        </View>
        <Feather name="edit-2" size={18} color={f.inkSoft} />
      </Pressable>
      <View style={{ height: 1, backgroundColor: f.hairline }} />
      <T art="klein" style={{ letterSpacing: 1 }}>ÜBERSICHT {jahr}</T>
      <View accessible accessibilityLabel={`Einnahmen ${formatEuro(e.einnahmenCent)}, Werbungskosten ${formatEuro(e.ausgabenCent)}, Ergebnis ${formatEuro(e.ergebnisCent)}`} style={{ gap: 4 }}>
        <Zeile titel="Einnahmen (Miete, Nebenkosten)" wert={e.einnahmenCent} />
        <Zeile titel="− Werbungskosten (inkl. AfA)" wert={-e.ausgabenCent} />
        <View style={{ height: 1, backgroundColor: f.hairline }} />
        <Zeile titel={`= ${e.ergebnisCent >= 0 ? 'Überschuss' : 'Verlust'} ${jahr}`} wert={e.ergebnisCent} fett />
      </View>
      {eigentum.length > 1 || summeEigentum < VOLLER_ANTEIL
        ? anteile.map(([p, cent]) => (
            <Zeile key={p} titel={`davon ${haushaltNamen(p)} (${formatProzent(eigentum.find((x) => x.person === p)?.anteilProzent ?? 0)})`} wert={cent} klein />
          ))
        : null}
      {o.vermieteterAnteilProzent < VOLLER_ANTEIL ? (
        <T art="klein">Vermietet: {formatProzent(o.vermieteterAnteilProzent)} (Rest selbst genutzt)</T>
      ) : null}
      {afa ? (
        <T art="klein">
          AfA {jahr}: {formatEuro(afa.afaJahrCent)} ({afa.beschreibung})
          {afaGebucht ? '' : ` · noch nicht als Eintrag gebucht (oben „Gebäude-AfA ${jahr} erzeugen“)`}
        </T>
      ) : (
        <T art="klein">{fehltFuerAfa(o)} Rechenweg und AfA-Plan stehen im Objekt (Stift oben).</T>
      )}
      {p15 && (jahr * 10000 + 1231 >= Number(o.kaufdatum!.replace(/-/g, '')) && `${jahr}-01-01` <= p15.bis) ? (
        <T art="klein" farbe={p15.ampel === 'gruen' ? undefined : f.seal}>
          {p15.ampel === 'gruen' ? '● ' : p15.ampel === 'gelb' ? '▲ ' : '■ '}
          {p15.text}
        </T>
      ) : null}
      {o.archiviert ? null : (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Knopf titel="Einnahme" symbol="plus" farbe={farbe} onPress={() => neu('einnahme')} style={{ flexGrow: 1 }} beschriftung={`Einnahme für ${o.name} erfassen`} />
          <Knopf titel="Ausgabe" symbol="plus" art="sekundaer" farbe={farbe} onPress={() => neu('ausgabe')} style={{ flexGrow: 1 }} beschriftung={`Ausgabe für ${o.name} erfassen`} />
        </View>
      )}
    </Karte>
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
