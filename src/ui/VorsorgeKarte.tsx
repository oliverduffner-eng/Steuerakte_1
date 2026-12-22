/**
 * Auswertung der Höchstbeträge (Vorsorge § 10 Abs. 3 und 4 EStG, Kinderbetreuung § 10 Abs. 1 Nr. 5 EStG)
 * mit Rechenweg, im Reiter Privat (Olis Wunsch 22.12.2026). Zahlen kommen aus der Steuerberechnung.
 */
import React from 'react';
import { View } from 'react-native';
import type { Steuerdaten, Steuerergebnis } from '../domain/berechnung/steuer';
import { formatEuro, formatProzent } from '../domain/geld';
import { berechnungswerte, jahreswerte } from '../domain/jahreswerte';
import type { Haushalt, PersonenFilter } from '../domain/typen';
import { Karte, T, Trennlinie } from './komponenten';
import { ergebnisTitel, useSteuerErgebnis } from './SteuerKarte';
import { useFarben } from './theme';

function Zeile({ titel, cent, fett }: { titel: string; cent: number; fett?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${formatEuro(cent)}`}>
      <T art={fett ? 'textFett' : 'text'} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" style={{ flexShrink: 0 }}>{formatEuro(cent)}</T>
    </View>
  );
}

export function VorsorgeKarte({ daten, haushalt, jahr, personFilter, farbe }: { daten: Steuerdaten | null; haushalt: Haushalt; jahr: number; personFilter: PersonenFilter; farbe: string }) {
  const { ergebnisse, fehler } = useSteuerErgebnis(daten, haushalt, jahr);
  const f = useFarben();
  const sichtbar = ergebnisse.filter((r) => r.splitting || personFilter === 'beide' || r.personen.includes(personFilter));
  if (!daten) return null;
  const sv = berechnungswerte(jahr).sonstigeVorsorge.wert;
  const kb = jahreswerte(jahr).kinderbetreuung.wert;
  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift" accessibilityRole="header">
        Höchstbeträge {jahr}: was zählt?
      </T>
      {fehler ? <T farbe={f.seal}>{fehler}</T> : null}
      {sichtbar.map((r, i) => (
        <Einheit key={r.personen.join('')} r={r} titel={ergebnisTitel(r, haushalt)} oben={i > 0} />
      ))}
      <Trennlinie />
      <T art="textFett">Kinder, Mama und Papa</T>
      <T art="klein">
        • Kranken- und Pflegeversicherung des Kindes (Basisabsicherung), die ihr als Eltern zahlt, zählt bei euch wie eure eigene und
        ist ohne Höchstbetrag voll abziehbar, solange ihr für das Kind Kindergeld oder den Kinderfreibetrag bekommt (§ 10 Abs. 1 Nr. 3
        Satz 2 EStG). Erfassen unter „Kranken- und Pflegeversicherung (nicht über Lohn, auch für Kinder)“.
      </T>
      <T art="klein">
        • Zusatzversicherungen (Zahn, Brille, Krankenhaus, Auslandsreise) für euch und für Kinder sind sonstige Vorsorgeaufwendungen
        (§ 10 Abs. 1 Nr. 3a EStG), wenn ihr Versicherungsnehmer seid und zahlt. Es gibt keinen eigenen Betrag für Kinder: sie fallen in
        euren Höchstbetrag.
      </T>
      <T art="klein">
        • Höchstbetrag je Person {formatEuro(sv.mitZuschussCent)} für Arbeitnehmer und alle, die Zuschüsse zur Krankenversicherung bekommen oder beihilfeberechtigt
        sind, sonst {formatEuro(sv.ohneZuschussCent)}. Bei Zusammenveranlagung werden die Beträge beider Ehegatten addiert (§ 10 Abs. 4 Sätze 1 bis 3 EStG). Liegt
        schon die Basis-KV/PV darüber, wirken Zusatzversicherungen, Haftpflicht, Unfall und BU nicht mehr (§ 10 Abs. 4 Satz 4 EStG).
      </T>
      <T art="klein">
        • Kinderbetreuung (Kita, Tagesmutter, Hort, Babysitter) für Kinder unter 14: {formatProzent(kb.satzProzent)} der Kosten, höchstens{' '}
        {formatEuro(kb.hoechstbetragCent)} je Kind und Jahr {jahr} (§ 10 Abs. 1 Nr. 5 EStG), nur mit Rechnung und Überweisung; Essensgeld zählt
        nicht.
      </T>
    </Karte>
  );
}

function Einheit({ r, titel, oben }: { r: Steuerergebnis; titel: string; oben: boolean }) {
  const f = useFarben();
  const v = r.vorsorge;
  const status =
    v.restCent > 0
      ? `Bis zum Höchstbetrag ist noch ${formatEuro(v.restCent)} Platz: weitere sonstige Vorsorge (z. B. Zusatz-KV, Haftpflicht) wirkt sich noch aus.`
      : v.kvPvBasisCent >= v.hoechstSonstigeCent
        ? `Die Basis-Kranken- und Pflegeversicherung liegt schon über dem Höchstbetrag. Sie zählt trotzdem voll; die sonstige Vorsorge${v.ohneWirkungCent ? ` (${formatEuro(v.ohneWirkungCent)})` : ''} wirkt sich nicht mehr aus.`
        : `Höchstbetrag erreicht: ${formatEuro(v.ohneWirkungCent)} sonstige Vorsorge wirken sich nicht aus.`;
  return (
    <View style={{ gap: 4 }}>
      {oben ? <Trennlinie /> : null}
      {titel ? <T art="textFett">{titel}</T> : null}
      <T art="klein" style={{ letterSpacing: 1, marginTop: 4 }}>ALTERSVORSORGE (§ 10 ABS. 1 NR. 2, ABS. 3 ESTG)</T>
      <Zeile titel="Beiträge Rente inkl. Arbeitgeberanteil" cent={v.basisBeitraegeCent} />
      <Zeile titel={`höchstens (${r.splitting ? 'zusammen' : 'je Person'})`} cent={v.basisHoechstCent} />
      <Zeile titel="− steuerfreier Arbeitgeberanteil" cent={-v.agAnteilCent} />
      <Zeile titel="= abziehbar" cent={v.basisAbzugCent} fett />
      <T art="klein" style={{ letterSpacing: 1, marginTop: 8 }}>KRANKEN-, PFLEGE- UND SONSTIGE VORSORGE (§ 10 ABS. 4 ESTG)</T>
      <Zeile titel="Basis-Kranken- und Pflegeversicherung (immer voll)" cent={v.kvPvBasisCent} />
      <Zeile titel="+ sonstige Vorsorge (Zusatz-KV, Haftpflicht, Unfall, BU, Arbeitslosenvers.)" cent={v.sonstigeCent} />
      <Zeile titel="Höchstbetrag" cent={v.hoechstSonstigeCent} />
      <Zeile titel="= abziehbar (mindestens die Basis-KV/PV)" cent={v.abzugCent} fett />
      <T art="klein" farbe={v.restCent > 0 ? undefined : f.seal}>
        {status}
      </T>
      {v.betreuung.length ? (
        <>
          <T art="klein" style={{ letterSpacing: 1, marginTop: 8 }}>KINDERBETREUUNG (§ 10 ABS. 1 NR. 5 ESTG)</T>
          {v.betreuung.map((b) => (
            <T key={b.kindId} art="zahl">
              {b.zuAlt
                ? `${b.kind}: ${formatEuro(b.kostenCent)} – nicht abziehbar (14 oder älter)`
                : `${b.kind}: ${formatEuro(b.kostenCent)} × ${formatProzent(b.satzProzent)} = ${formatEuro(Math.floor((b.kostenCent * b.satzProzent) / 10000))}, höchstens ${formatEuro(b.hoechstCent)} → ${formatEuro(b.abziehbarCent)}`}
            </T>
          ))}
        </>
      ) : null}
    </View>
  );
}
