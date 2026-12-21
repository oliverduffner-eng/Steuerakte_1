/**
 * Reiter IV §18 EStG: Gewinn je Person (Einnahmen-Überschuss), steuerfreie
 * Übungsleiter- und Ehrenamtseinnahmen mit verbrauchtem Freibetrag,
 * Kleinunternehmer-Schalter mit Ampel (§ 19 UStG).
 */
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { formatEuro } from '../../domain/geld';
import { jahreswerte, statusText } from '../../domain/jahreswerte';
import { kleinunternehmerStatus, par18Ergebnis, type FreibetragTeil } from '../../domain/par18';
import type { PersonId } from '../../domain/typen';
import { setzeKleinunternehmer } from '../../db/lohnsteuer';
import { useApp } from '../../ui/AppZustand';
import { BuchungsListe } from '../../ui/BuchungsListe';
import { fehlerText, useJahresdaten, type Jahresdaten } from '../../ui/daten';
import { Karte, Knopf, Meldung, Schalter, T, Trennlinie } from '../../ui/komponenten';
import { Kopfzeile } from '../../ui/Kopfzeile';
import { akzent, useFarben } from '../../ui/theme';

export default function Paragraf18Seite() {
  const f = useFarben();
  const farbe = akzent(f, 'par18').flaeche;
  const { jahr, haushalt, personFilter } = useApp();
  const { daten, fehler, laden } = useJahresdaten();
  if (!haushalt) return null;
  const personen = haushalt.personen.filter((p) => personFilter === 'beide' || p.id === personFilter);
  const kopf = (
    <View style={{ gap: 12 }}>
      {fehler ? <Meldung text={fehler} /> : null}
      {personen.map((p) => (
        <PersonKarte key={p.id} person={p.id} name={haushalt.personen.length > 1 ? p.name : undefined} daten={daten} jahr={jahr} farbe={farbe} neuLaden={laden} />
      ))}
      <Knopf titel="Anlagenverzeichnis und AfA" art="sekundaer" symbol="list" farbe={farbe} onPress={() => router.push('/anlagen')} />
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: f.paper }}>
      <Kopfzeile roemisch="IV" titel="§18 EStG" akzentFarbe={farbe} />
      <BuchungsListe
        einkunftsart="par18"
        akzentFarbe={farbe}
        kopf={kopf}
        leerText={`Noch keine Einträge für ${jahr}. Tippe auf Plus, um eine Einnahme oder Ausgabe anzulegen.`}
      />
    </View>
  );
}

function PersonKarte({
  person,
  name,
  daten,
  jahr,
  farbe,
  neuLaden,
}: {
  person: PersonId;
  name?: string;
  daten: Jahresdaten;
  jahr: number;
  farbe: string;
  neuLaden: () => Promise<void>;
}) {
  const f = useFarben();
  const { umgebung } = useApp();
  const [fehler, setFehler] = useState<string | null>(null);
  const r = par18Ergebnis(daten.buchungen, jahr, person);
  const ku = kleinunternehmerStatus(daten.buchungen, jahr, person);
  const kuAktiv = daten.kleinunternehmer[person] ?? false;
  const kuStatus = statusText(jahreswerte(jahr).kleinunternehmer.status);
  const ampelFarbe = ku.ampel === 'rot' ? f.seal : ku.ampel === 'gelb' ? f.goldText : f.forest;

  const umschalten = async (w: boolean) => {
    setFehler(null);
    try {
      await setzeKleinunternehmer(umgebung.db, person, jahr, w);
      await neuLaden();
    } catch (e) {
      setFehler(fehlerText(e));
    }
  };

  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift" accessibilityRole="header">
        {name ? `${name}: ` : ''}Gewinn {jahr}
      </T>
      <Betrag titel="Einnahmen (steuerpflichtig)" cent={r.einnahmenCent} />
      <Betrag titel="Betriebsausgaben" cent={-r.ausgabenCent} />
      <FreibetragZeile titel="Übungsleiter (§ 3 Nr. 26)" t={r.uebungsleiter} />
      <FreibetragZeile titel="Ehrenamt (§ 3 Nr. 26a)" t={r.ehrenamt} />
      <Trennlinie />
      <Betrag titel="Gewinn" cent={r.gewinnCent} fett />
      <Trennlinie />
      <Schalter titel="Kleinunternehmer (§ 19 UStG)" wert={kuAktiv} onChange={umschalten} hinweis="Keine Umsatzsteuer auf Rechnungen; die App überwacht die Umsatzgrenzen." />
      {fehler ? <Meldung text={fehler} /> : null}
      {kuAktiv ? (
        <View
          accessible
          accessibilityLabel={`Kleinunternehmer-Ampel ${ku.ampel}. Umsatz ${formatEuro(ku.umsatzCent)}. ${ku.text}`}
          style={{ gap: 4 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: ampelFarbe }} />
            <T art="textFett" farbe={ampelFarbe}>
              {ku.ampel === 'gruen' ? 'Grün' : ku.ampel === 'gelb' ? 'Gelb' : 'Rot'}
            </T>
          </View>
          <T art="klein">
            Umsatz {jahr}: {formatEuro(ku.umsatzCent)} (Grenze Vorjahr {formatEuro(ku.grenzeVorjahrCent)}, laufendes Jahr{' '}
            {formatEuro(ku.grenzeLaufendCent)}). Umsatz {jahr - 1}: {formatEuro(ku.vorjahrUmsatzCent)}.
          </T>
          <T art="klein">{ku.text}</T>
          {kuStatus ? <T art="klein">Grenzwerte: {kuStatus}</T> : null}
        </View>
      ) : (
        <T art="klein">Ohne Kleinunternehmerregelung rechnest du Umsatzsteuer ab. Das bildet die App nicht ab.</T>
      )}
    </Karte>
  );
}

function FreibetragZeile({ titel, t }: { titel: string; t: FreibetragTeil }) {
  if (t.einnahmenCent === 0 && t.ausgabenCent === 0) return null;
  return (
    <View style={{ gap: 2 }}>
      <Betrag titel={titel} cent={t.ergebnisCent} />
      <T art="klein">
        Einnahmen {formatEuro(t.einnahmenCent)}, davon steuerfrei {formatEuro(t.steuerfreiCent)}; Ausgaben {formatEuro(t.ausgabenCent)}.
        {t.restFreibetragCent > 0 ? ` Vom Freibetrag (${formatEuro(t.freibetragCent)}) sind noch ${formatEuro(t.restFreibetragCent)} frei.` : ' Freibetrag ausgeschöpft.'}
      </T>
    </View>
  );
}

function Betrag({ titel, cent, fett }: { titel: string; cent: number; fett?: boolean }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <T art={fett ? 'textFett' : 'text'} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" farbe={fett && cent < 0 ? f.seal : undefined}>
        {formatEuro(cent)}
      </T>
    </View>
  );
}
