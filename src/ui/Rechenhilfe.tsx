/**
 * Rechenhilfe im Formular für Pendlerpauschale und Homeoffice-Pauschale.
 * Rechnet mit Gesamtzahlen für das Jahr; das Wochenmuster mit Kalender folgt in Phase 4.
 * TODO Oli prüfen: Hinweistexte (Faustregel Tage, Urlaub/Krankheit, Straßenverbindung, Kfz, Ticketkosten).
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { formatEuro } from '../domain/geld';
import { istUnterstuetztesJahr, jahreswerte } from '../domain/jahreswerte';
import { entfernungspauschale, homeofficePauschale } from '../domain/pauschalen';
import { Feld, Karte, Knopf, Schalter, T } from './komponenten';
import { useFarben } from './theme';

const ganzeZahl = (t: string): number | null => (/^\d{1,4}$/.test(t.trim()) ? Number(t.trim()) : null);

export function Rechenhilfe({
  art,
  jahr,
  farbe,
  uebernehmen,
}: {
  art: 'fahrt' | 'homeoffice';
  jahr: number;
  farbe: string;
  uebernehmen: (betragCent: number, beschreibung: string) => void;
}) {
  const f = useFarben();
  const werte = istUnterstuetztesJahr(jahr) ? jahreswerte(jahr) : null;
  const ep = werte?.entfernungspauschale.wert;
  const ho = werte?.homeofficePauschale.wert;
  const [km, setKm] = useState('');
  const [tage, setTage] = useState('');
  const [mitPkw, setMitPkw] = useState(true);

  const kmZahl = ganzeZahl(km);
  const tageZahl = ganzeZahl(tage);
  let ergebnis: { betragCent: number; beschreibung: string; rechenweg: string } | null = null;
  let fehler: string | null = null;
  if (!istUnterstuetztesJahr(jahr)) {
    fehler = 'Für dieses Steuerjahr gibt es keine Werte.';
  } else if (tage.trim() !== '' && (art === 'homeoffice' || km.trim() !== '')) {
    try {
      if (tageZahl === null) throw new Error('Tage: bitte eine ganze Zahl.');
      if (art === 'fahrt') {
        if (kmZahl === null) throw new Error('Entfernung: bitte volle Kilometer (ohne Komma).');
        ergebnis = entfernungspauschale(jahr, kmZahl, tageZahl, mitPkw);
      } else {
        ergebnis = homeofficePauschale(jahr, tageZahl);
      }
    } catch (e) {
      fehler = e instanceof Error ? e.message : String(e);
    }
  }

  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift">Rechenhilfe {art === 'fahrt' ? 'Pendlerpauschale' : 'Homeoffice'}</T>
      {art === 'fahrt' ? (
        <>
          <T art="klein">
            Je Arbeitstag zählt die einfache Entfernung zur ersten Tätigkeitsstätte (kürzeste Straßenverbindung oder eine
            offensichtlich verkehrsgünstigere, volle km), egal mit welchem Verkehrsmittel. {ep
              ? ep.bis20KmCent === ep.ab21KmCent
                ? `${jahr}: ${formatEuro(ep.bis20KmCent)} ab dem ersten km.`
                : `${jahr}: ${formatEuro(ep.bis20KmCent)} für die ersten 20 km, ${formatEuro(ep.ab21KmCent)} ab dem 21. km.`
              : ''}{' '}
            Homeoffice-Tage, Urlaub und Krankheit nicht mitzählen.
          </T>
          <Feld label="Einfache Entfernung in km" value={km} onChangeText={setKm} keyboardType="number-pad" maxLength={4} placeholder="z. B. 25" />
          <Feld
            label="Arbeitstage im Büro"
            value={tage}
            onChangeText={setTage}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="z. B. 132"
            hinweis="Faustregel: 5-Tage-Woche ohne Homeoffice etwa 220 Tage, 3 Bürotage je Woche etwa 132."
          />
          <Schalter
            titel="Mit eigenem oder überlassenem Auto gefahren"
            wert={mitPkw}
            onChange={setMitPkw}
            hinweis={`Auch Dienst- oder Partnerauto zählt. Sonst (Bus, Bahn, Fahrrad, Motorrad, Mitfahrer) höchstens ${ep ? formatEuro(ep.hoechstbetragOhnePkwCent) : '–'} im Jahr; höhere Ticketkosten für Bus und Bahn kannst du stattdessen mit Beleg ansetzen. Gemischte Nutzung (mal Auto, mal Bahn) kommt mit dem Wochenmuster.`}
          />
        </>
      ) : (
        <>
          <T art="klein">
            {ho
              ? `${formatEuro(ho.jeTagCent)} für jeden Tag, an dem du überwiegend zu Hause gearbeitet hast, höchstens ${formatEuro(ho.hoechstbetragCent)} im Jahr. An einem Tag gibt es entweder Pendler- oder Homeoffice-Pauschale; ausgenommen, du hast dauerhaft keinen anderen Arbeitsplatz.`
              : ''}
          </T>
          <Feld label="Homeoffice-Tage" value={tage} onChangeText={setTage} keyboardType="number-pad" maxLength={3} placeholder="z. B. 88" />
        </>
      )}
      {fehler ? <T art="klein" farbe={f.seal}>{fehler}</T> : null}
      {ergebnis ? (
        <View style={{ gap: 6 }} accessible accessibilityLabel={`Ergebnis ${formatEuro(ergebnis.betragCent)}. ${ergebnis.rechenweg}`}>
          <T art="klein">{ergebnis.rechenweg}</T>
          <T art="zahlGross">{formatEuro(ergebnis.betragCent)}</T>
        </View>
      ) : null}
      <Knopf
        titel="Betrag übernehmen"
        art="sekundaer"
        farbe={farbe}
        symbol="arrow-down"
        deaktiviert={!ergebnis}
        onPress={() => ergebnis && uebernehmen(ergebnis.betragCent, ergebnis.beschreibung)}
      />
    </Karte>
  );
}
