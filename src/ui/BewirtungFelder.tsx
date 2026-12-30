/** Angaben zum Bewirtungsbeleg im Formular und in der Schnellerfassung (E-82). */
import { router } from 'expo-router';
import React from 'react';
import { bewirtungAnteil, bewirtungPruefliste, KREIS_OPTIONEN } from '../domain/bewirtung';
import { MAX_TEXTLAENGE } from '../domain/buchungen';
import { angesetzterBetragCent, formatEuro, formatProzent } from '../domain/geld';
import { jahreswerte } from '../domain/jahreswerte';
import type { Bewirtung } from '../domain/typen';
import { Feld, Knopf, Meldung, Segment, T } from './komponenten';

export const LEERE_BEWIRTUNG: Bewirtung = { kreis: 'geschaeftlich', anlass: '', teilnehmer: '' };

export function BewirtungFelder({
  wert,
  onChange,
  betragCent,
  jahr,
  fehler,
}: {
  wert: Bewirtung;
  onChange: (b: Bewirtung) => void;
  betragCent: number | null;
  /** Muss ein unterstütztes Jahr sein */
  jahr: number;
  fehler?: string;
}) {
  const anteil = bewirtungAnteil(wert.kreis, jahr);
  const liste = bewirtungPruefliste(jahr);
  const ueber = betragCent !== null && betragCent > jahreswerte(jahr).bewirtung.wert.kleinbetragCent;
  return (
    <>
      <Segment label="Wer war dabei?" optionen={KREIS_OPTIONEN} wert={wert.kreis} onChange={(kreis) => onChange({ ...wert, kreis })} fehler={fehler} />
      <T art="klein">Sobald ein Kunde oder Geschäftspartner dabei war, gilt die erste Auswahl für den ganzen Betrag.</T>
      <Feld
        label="Anlass"
        value={wert.anlass}
        onChangeText={(anlass) => onChange({ ...wert, anlass })}
        placeholder="z. B. Angebot Website, Muster GmbH"
        maxLength={MAX_TEXTLAENGE}
        hinweis="So konkret wie möglich. „Geschäftsessen“ reicht nicht."
      />
      <Feld
        label="Teilnehmer (alle Namen, auch du)"
        value={wert.teilnehmer}
        onChangeText={(teilnehmer) => onChange({ ...wert, teilnehmer })}
        placeholder="z. B. Erika Beispiel, Max Muster"
        maxLength={MAX_TEXTLAENGE}
      />
      <T art="klein">
        Abziehbar: {formatProzent(anteil)}
        {betragCent !== null ? ` = ${formatEuro(angesetzterBetragCent(betragCent, anteil))}` : ''}. Gib den ganzen Betrag mit Trinkgeld ein, die App rechnet.
      </T>
      {ueber && wert.kreis === 'geschaeftlich' ? (
        <Meldung art="info" text={`Liegt die Rechnung (ohne extra Trinkgeld) über ${liste.grenzeText}, müssen auch dein Name und deine Anschrift darauf stehen, vom Restaurant geschrieben.`} />
      ) : null}
      <T art="klein">Schreib Anlass und Teilnehmer auch auf den Beleg, unterschreibe ihn und fotografiere ihn dann.</T>
      <Knopf titel="Was muss auf den Beleg?" art="sekundaer" symbol="help-circle" onPress={() => router.push('/bewirtung')} />
    </>
  );
}
