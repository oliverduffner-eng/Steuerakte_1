/**
 * Fristen (SPEC 8.2, 11): Abgabe, Vorauszahlungen, freiwillige Erklärung.
 * Wunsch Oli 23.12.2026: Erinnerungen direkt hier einschalten und Termine in den eigenen Kalender übernehmen.
 */
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { fristJahre, fristText, kommendeFristen, tageBis, type Frist } from '../domain/fristen';
import { speichereEinstellung } from '../db/repository';
import type { AppEinstellungen } from '../domain/typen';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { erlaubnisAnfragen } from '../ui/erinnerungen';
import { inKalenderEintragen } from '../ui/kalender';
import { InfoZeile, Karte, Knopf, Meldung, Schalter, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function FristenSeite() {
  const f = useFarben();
  const { umgebung, haushalt, einstellungen, neuLaden } = useApp();
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [kalenderLaeuft, setKalenderLaeuft] = useState<string | null>(null);
  if (!haushalt) return null;
  const heute = heuteIso();
  const liste = kommendeFristen(heute, haushalt.bundesland, { jahre: fristJahre(heute), mitBerater: einstellungen.mitSteuerberater, vorauszahlungen: true });

  const speichern = async <K extends 'mitSteuerberater' | 'erinnerungFristen' | 'erinnerungVorauszahlungen'>(schluessel: K, wert: AppEinstellungen[K]) => {
    setMeldung(null);
    try {
      if (schluessel !== 'mitSteuerberater' && wert === true && !(await erlaubnisAnfragen())) {
        setMeldung({ text: 'Mitteilungen sind für die Steuerakte nicht erlaubt. Du kannst sie in den Geräte-Einstellungen unter „Mitteilungen“ erlauben.', art: 'fehler' });
        return;
      }
      await speichereEinstellung(umgebung.db, schluessel, wert);
      await neuLaden();
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  const kalender = async (x: Frist) => {
    const k = `${x.art}${x.datum}${x.jahr}`;
    setMeldung(null);
    setKalenderLaeuft(k);
    try {
      const r = await inKalenderEintragen(x.titel, x.datum, `${x.grundlage}\nErinnerung aus der Steuerakte.`);
      if (r === 'gespeichert') setMeldung({ text: `„${x.titel}“ steht jetzt in deinem Kalender.`, art: 'info' });
      else if (r === 'geoeffnet') setMeldung({ text: `Kalender geöffnet. Bitte dort prüfen, ob „${x.titel}“ gespeichert ist.`, art: 'info' });
    } catch (e) {
      setMeldung({ text: `Kalender: ${fehlerText(e)}`, art: 'fehler' });
    } finally {
      setKalenderLaeuft(null);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
      <Karte>
        <T art="ueberschrift" accessibilityRole="header">
          Erinnern lassen
        </T>
        <InfoZeile zu="Erinnerungen" info="Als Mitteilung auf diesem Gerät, ohne Server. Abgabefrist 4 Wochen und 1 Woche vorher, Vorauszahlungen 1 Woche vorher, dazu Jahresende (01.12.) und Ablauf der freiwilligen Erklärung.">
          <T art="klein">Mitteilungen auf diesem Gerät</T>
        </InfoZeile>
        <Schalter titel="Abgabefristen und freiwillige Erklärung" wert={einstellungen.erinnerungFristen} onChange={(w) => void speichern('erinnerungFristen', w)} />
        <Schalter titel="Vorauszahlungen (10.03., 10.06., 10.09., 10.12.)" wert={einstellungen.erinnerungVorauszahlungen} onChange={(w) => void speichern('erinnerungVorauszahlungen', w)} />
        <Schalter
          titel="Ich gebe mit Steuerberater oder Lohnsteuerhilfeverein ab"
          wert={einstellungen.mitSteuerberater}
          onChange={(w) => void speichern('mitSteuerberater', w)}
          hinweis="Dann gilt die längere Abgabefrist."
        />
      </Karte>
      <InfoZeile zu="Fristen" info="Fällt eine Frist auf ein Wochenende oder einen Feiertag in deinem Bundesland, endet sie am nächsten Werktag (§ 108 Abs. 3 AO). Wer nicht abgeben muss, hat für die freiwillige Erklärung vier Jahre Zeit. Vorauszahlungen nur, wenn das Finanzamt sie festgesetzt hat.">
        <T art="textFett">Alle kommenden Fristen</T>
      </InfoZeile>
      {liste.map((x) => {
        const tage = tageBis(heute, x.datum);
        const k = `${x.art}${x.datum}${x.jahr}`;
        return (
          <Karte key={k} akzentFarbe={tage <= 14 ? f.seal : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T art="textFett" style={{ flex: 1 }}>
                {x.titel}
              </T>
              <T art="zahl">{formatDeutschesDatum(x.datum)}</T>
            </View>
            <T art="klein">
              {fristText(tage)} · {x.grundlage}
            </T>
            <Knopf titel="In meinen Kalender" art="leise" symbol="calendar" onPress={() => void kalender(x)} beschaeftigt={kalenderLaeuft === k} deaktiviert={kalenderLaeuft !== null} />
          </Karte>
        );
      })}
    </ScrollView>
  );
}
