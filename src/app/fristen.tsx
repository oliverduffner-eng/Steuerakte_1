/** Fristen (SPEC 8.2, 11): Abgabe, Vorauszahlungen, freiwillige Erklärung. */
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { formatDeutschesDatum, heuteIso } from '../domain/datum';
import { fristJahre, fristText, kommendeFristen, tageBis } from '../domain/fristen';
import { speichereEinstellung } from '../db/repository';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { Karte, Meldung, Schalter, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function FristenSeite() {
  const f = useFarben();
  const { umgebung, haushalt, einstellungen, neuLaden } = useApp();
  const [fehler, setFehler] = useState<string | null>(null);
  if (!haushalt) return null;
  const heute = heuteIso();
  const liste = kommendeFristen(heute, haushalt.bundesland, { jahre: fristJahre(heute), mitBerater: einstellungen.mitSteuerberater, vorauszahlungen: true });

  const umschalten = async (w: boolean) => {
    setFehler(null);
    try {
      await speichereEinstellung(umgebung.db, 'mitSteuerberater', w);
      await neuLaden();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      <Schalter
        titel="Ich gebe mit Steuerberater oder Lohnsteuerhilfeverein ab"
        wert={einstellungen.mitSteuerberater}
        onChange={umschalten}
        hinweis="Dann gilt die längere Abgabefrist."
      />
      <T art="klein">
        Fällt eine Frist auf ein Wochenende oder einen Feiertag in deinem Bundesland, endet sie am nächsten Werktag (§ 108 Abs. 3 AO). Wer zur Abgabe nicht verpflichtet ist, hat für die freiwillige Erklärung vier Jahre Zeit. Vorauszahlungen sind nur relevant, wenn das Finanzamt sie festgesetzt hat.
      </T>
      {liste.map((x) => {
        const tage = tageBis(heute, x.datum);
        return (
          <Karte key={`${x.art}${x.datum}${x.jahr}`} akzentFarbe={tage <= 14 ? f.seal : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T art="textFett" style={{ flex: 1 }}>
                {x.titel}
              </T>
              <T art="zahl">{formatDeutschesDatum(x.datum)}</T>
            </View>
            <T art="klein">
              {fristText(tage)} · {x.grundlage}
            </T>
          </Karte>
        );
      })}
    </ScrollView>
  );
}
