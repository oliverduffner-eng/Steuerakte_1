/** Bausteine für Belege: Vorschaubild, Aufnahme-Knöpfe, Belegleiste im Formular. */
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, View } from 'react-native';
import type { Beleg } from '../domain/belege';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { ladeBelege } from '../db/belege';
import { useApp } from './AppZustand';
import { belegUri, neuerBeleg, type Quelle } from './belegDateien';
import { fehlerText } from './daten';
import { Knopf, Meldung, T } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

export function BelegVorschau({ beleg, groesse = 72, onPress, entfernen }: { beleg: Beleg; groesse?: number; onPress?: (() => void) | null; entfernen?: () => void }) {
  const f = useFarben();
  const erste = beleg.dateien[0];
  const beschriftung = `Beleg vom ${formatDeutschesDatum(heuteIso(new Date(beleg.aufgenommenAm)))}${beleg.notiz ? `, ${beleg.notiz}` : ''}${
    beleg.dateien.length > 1 ? `, ${beleg.dateien.length} Seiten` : ''
  }`;
  return (
    <View>
      <Pressable
        onPress={onPress === null ? undefined : (onPress ?? (() => router.push({ pathname: '/beleg', params: { id: beleg.id } })))}
        disabled={onPress === null}
        accessibilityRole={onPress === null ? 'image' : 'button'}
        accessibilityLabel={beschriftung}
        accessibilityHint={onPress === null ? undefined : 'Öffnet den Beleg groß'}
        style={{ width: groesse, height: groesse, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: f.hairline, backgroundColor: f.paperRaised, alignItems: 'center', justifyContent: 'center' }}
      >
        {erste?.art === 'bild' && Platform.OS !== 'web' ? (
          <Image source={{ uri: belegUri(erste.name) }} style={{ width: groesse, height: groesse }} resizeMode="cover" />
        ) : (
          <>
            <Feather name={erste?.art === 'pdf' ? 'file-text' : 'image'} size={24} color={f.inkSoft} />
            <T art="klein">{erste?.art === 'pdf' ? 'PDF' : 'Foto'}</T>
          </>
        )}
      </Pressable>
      {entfernen ? (
        <Pressable
          onPress={entfernen}
          accessibilityRole="button"
          accessibilityLabel={`${beschriftung} vom Eintrag lösen`}
          hitSlop={10}
          style={{ position: 'absolute', top: -8, right: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: f.seal, alignItems: 'center', justifyContent: 'center' }}
        >
          <Feather name="x" size={16} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Drei Knöpfe: Foto, Fotos, PDF. Ruft `fertig` mit der neuen Beleg-ID auf. */
export function BelegAufnahme({ fertig, farbe, notiz }: { fertig: (id: string) => void; farbe?: string; notiz?: string }) {
  const { umgebung, datenGeaendert } = useApp();
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState<Quelle | null>(null);
  const holen = async (q: Quelle) => {
    setFehler(null);
    setLaeuft(q);
    try {
      const id = await neuerBeleg(umgebung, q, notiz);
      if (id) {
        datenGeaendert();
        fertig(id);
      }
    } catch (e) {
      setFehler(fehlerText(e));
    } finally {
      setLaeuft(null);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Knopf titel="Beleg fotografieren" symbol="camera" farbe={farbe} onPress={() => holen('kamera')} beschaeftigt={laeuft === 'kamera'} deaktiviert={laeuft !== null} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Knopf titel="Aus Fotos" art="sekundaer" symbol="image" farbe={farbe} onPress={() => holen('fotos')} beschaeftigt={laeuft === 'fotos'} deaktiviert={laeuft !== null} style={{ flex: 1 }} />
        <Knopf titel="PDF" art="sekundaer" symbol="file-text" farbe={farbe} onPress={() => holen('pdf')} beschaeftigt={laeuft === 'pdf'} deaktiviert={laeuft !== null} style={{ flex: 1 }} />
      </View>
      {fehler ? <Meldung text={fehler} /> : null}
    </View>
  );
}

/**
 * Belege im Eintragsformular: verknüpfte Belege, neue aufnehmen, aus dem Eingangskorb wählen.
 * `belege` sind die aktuell gewählten (geladenen) Belege.
 */
export function BelegLeiste({
  belege,
  setBelege,
  farbe,
}: {
  belege: Beleg[];
  setBelege: (b: Beleg[]) => void;
  farbe: string;
}) {
  const f = useFarben();
  const { umgebung } = useApp();
  const [korb, setKorb] = useState<Beleg[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const korbLaden = async () => {
    setFehler(null);
    try {
      const k = await ladeBelege(umgebung.db, 'eingangskorb');
      setKorb(k.filter((b) => !belege.some((x) => x.id === b.id)));
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };
  const hinzu = async (id: string) => {
    try {
      const alle = await ladeBelege(umgebung.db, 'alle');
      const b = alle.find((x) => x.id === id);
      if (b) setBelege([...belege, b]);
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <T art="textFett">Belege</T>
      {belege.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={{ gap: 12, paddingTop: 8, paddingRight: 8 }}>
          {belege.map((b) => (
            <BelegVorschau key={b.id} beleg={b} onPress={null} entfernen={() => setBelege(belege.filter((x) => x.id !== b.id))} />
          ))}
        </ScrollView>
      ) : (
        <T art="klein">Noch kein Beleg. Foto machen, speichern, fertig.</T>
      )}
      <BelegAufnahme fertig={hinzu} farbe={farbe} />
      <Pressable
        onPress={() => (korb ? setKorb(null) : korbLaden())}
        accessibilityRole="button"
        accessibilityState={{ expanded: korb !== null }}
        style={{ minHeight: TIPPFLAECHE, justifyContent: 'center' }}
      >
        <T art="klein" farbe={f.ink} style={{ textDecorationLine: 'underline' }}>
          {korb ? 'Eingangskorb schließen' : 'Beleg aus dem Eingangskorb wählen'}
        </T>
      </Pressable>
      {korb ? (
        korb.length === 0 ? (
          <T art="klein">Der Eingangskorb ist leer.</T>
        ) : (
          <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
            {korb.map((b) => (
              <BelegVorschau
                key={b.id}
                beleg={b}
                onPress={() => {
                  setBelege([...belege, b]);
                  setKorb(korb.filter((x) => x.id !== b.id));
                }}
              />
            ))}
          </ScrollView>
        )
      ) : null}
      {fehler ? <Meldung text={fehler} /> : null}
      <T art="klein">Neue Belege, die du nicht speicherst, bleiben im Eingangskorb.</T>
    </View>
  );
}
