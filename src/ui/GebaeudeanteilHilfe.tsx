/**
 * Hilfe zum Gebäudeanteil je Quelle (Kaufvertrag, BMF-Arbeitshilfe, Gutachten) und
 * Rechenweg samt AfA-Plan (Olis Wunsch 22.12.2026). Nur Anzeige und Rechenhilfe:
 * übernommen wird ein Wert erst, wenn der Nutzer „Übernehmen“ antippt.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import { formatEuro, formatProzent, parseEuroEingabe } from '../domain/geld';
import { afaGebaeude, afaGrundlage, afaPlan, gebaeudeanteilAusVertrag, gebaeudeanteilUeberschlag } from '../domain/rechner';
import type { Objekt } from '../domain/typen';
import { Feld, Knopf, T } from './komponenten';
import { useFarben } from './theme';

type Quelle = NonNullable<Objekt['gebaeudeanteilQuelle']>;

const ohneProzent = (h: number) => formatProzent(h).replace(' %', '');

export function GebaeudeanteilHilfe({
  quelle,
  kaufpreis,
  farbe,
  onUebernehmen,
}: {
  quelle: Quelle;
  /** Kaufpreis aus dem Formular (Eingabetext), als Vorschlag für den Gesamtpreis */
  kaufpreis: string;
  farbe: string;
  onUebernehmen: (prozentText: string) => void;
}) {
  const f = useFarben();
  const [gesamt, setGesamt] = useState('');
  const [teil, setTeil] = useState('');
  const [richtwert, setRichtwert] = useState('');
  const [flaeche, setFlaeche] = useState('');
  const [ergebnis, setErgebnis] = useState<{ anteil: number; text: string } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  const gesamtText = gesamt.trim() || kaufpreis;

  // Gutachten: Verhältnis der Verkehrswerte, Gebäudewert ÷ (Gebäudewert + Bodenwert); kein Kaufpreis als Vorgabe
  const rechneGutachten = () => {
    setFehler(null);
    setErgebnis(null);
    const geb = parseEuroEingabe(gesamt);
    const boden = parseEuroEingabe(teil);
    if (geb === null || boden === null || geb <= 0) {
      setFehler('Bitte Gebäudewert und Bodenwert aus dem Gutachten als Zahl eingeben.');
      return;
    }
    try {
      const anteil = gebaeudeanteilAusVertrag(geb + boden, geb);
      setErgebnis({ anteil, text: `Gebäude ${formatEuro(geb)} ÷ (${formatEuro(geb)} + Boden ${formatEuro(boden)}) = ${formatProzent(anteil)}` });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err));
    }
  };

  const rechneVerhaeltnis = (teilIstBoden: boolean) => {
    setFehler(null);
    setErgebnis(null);
    const g = parseEuroEingabe(gesamtText);
    const t = parseEuroEingabe(teil);
    if (g === null || t === null) {
      setFehler('Bitte beide Beträge als Zahl eingeben, z. B. 300.000.');
      return;
    }
    try {
      const gebaeude = teilIstBoden ? g - t : t;
      const anteil = gebaeudeanteilAusVertrag(g, gebaeude);
      setErgebnis({
        anteil,
        text: teilIstBoden
          ? `${formatEuro(g)} − Boden ${formatEuro(t)} = Gebäude ${formatEuro(gebaeude)}; ${formatEuro(gebaeude)} ÷ ${formatEuro(g)} = ${formatProzent(anteil)}`
          : `Gebäude ${formatEuro(gebaeude)} ÷ ${formatEuro(g)} = ${formatProzent(anteil)}`,
      });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err));
    }
  };

  const rechneUeberschlag = () => {
    setFehler(null);
    setErgebnis(null);
    const g = parseEuroEingabe(gesamtText);
    const r = parseEuroEingabe(richtwert);
    const fl = Number(flaeche.replace(/\./g, '').replace(',', '.'));
    if (g === null || r === null || !(fl > 0)) {
      setFehler('Bitte Kaufpreis, Bodenrichtwert (€/m²) und Fläche (m²) als Zahl eingeben.');
      return;
    }
    try {
      const u = gebaeudeanteilUeberschlag(g, r, fl);
      setErgebnis({ anteil: u.anteil, text: u.rechenweg });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : String(err));
    }
  };

  const gesamtFeld = (
    <Feld
      label="Gesamtkaufpreis (€)"
      value={gesamt}
      onChangeText={setGesamt}
      placeholder={kaufpreis ? `wie oben: ${kaufpreis}` : 'z. B. 300.000'}
      keyboardType="decimal-pad"
    />
  );

  return (
    <View style={{ gap: 10, borderLeftWidth: 3, borderLeftColor: farbe, paddingLeft: 12 }} accessibilityLabel="Hilfe zum Gebäudeanteil">
      {quelle === 'kaufvertrag' ? (
        <>
          <T art="textFett">So geht’s mit dem Kaufvertrag</T>
          <T art="klein">
            Steht im Vertrag ein eigener Preis für Gebäude oder für Grund und Boden, gilt diese Aufteilung grundsätzlich auch
            steuerlich, wenn sie nicht an den tatsächlichen Werten vorbeigeht (BFH vom 16.09.2015, IX R 12/14). Trag den Betrag
            ein, der im Vertrag steht.
          </T>
          {gesamtFeld}
          <Feld label="Davon Grund und Boden laut Vertrag (€)" value={teil} onChangeText={setTeil} keyboardType="decimal-pad" placeholder="z. B. 60.000" />
          <Knopf titel="Gebäudeanteil ausrechnen" art="sekundaer" farbe={farbe} onPress={() => rechneVerhaeltnis(true)} />
        </>
      ) : quelle === 'gutachten' ? (
        <>
          <T art="textFett">So geht’s mit einem Gutachten</T>
          <T art="klein">
            Ein Verkehrswertgutachten (z. B. eines öffentlich bestellten Sachverständigen) weist Bodenwert und Gebäudewert
            getrennt aus. Der Gebäudeanteil ist Gebäudewert ÷ (Gebäudewert + Bodenwert) (Aufteilung nach dem Verhältnis der
            Verkehrswerte, BFH vom 10.10.2000, IX R 86/97).
          </T>
          <Feld label="Gebäudewert laut Gutachten (€)" value={gesamt} onChangeText={setGesamt} keyboardType="decimal-pad" />
          <Feld label="Bodenwert laut Gutachten (€)" value={teil} onChangeText={setTeil} keyboardType="decimal-pad" />
          <Knopf titel="Gebäudeanteil ausrechnen" art="sekundaer" farbe={farbe} onPress={rechneGutachten} />
        </>
      ) : (
        <>
          <T art="textFett">So geht’s mit der BMF-Arbeitshilfe</T>
          <T art="klein">
            Die „Arbeitshilfe zur Aufteilung eines Gesamtkaufpreises für ein bebautes Grundstück“ ist eine Excel-Datei auf
            bundesfinanzministerium.de. Du brauchst dafür:
          </T>
          {[
            'Kaufpreis und Tag des Kaufvertrags',
            'Grundstücksfläche und bei Wohnungen den Miteigentumsanteil (z. B. 85/1.000, steht in der Teilungserklärung oder im Grundbuch)',
            'Bodenrichtwert in €/m² zum Kaufzeitpunkt (Bodenrichtwertportal BORIS deines Bundeslandes)',
            'Baujahr und Wohn- bzw. Nutzfläche',
            'Gebäudeart und Ausstattungsstandard (einfach, mittel, gehoben; Heizung, Bad, Fenster usw.)',
          ].map((z) => (
            <T key={z} art="klein">• {z}</T>
          ))}
          <T art="klein">
            Am Ende zeigt die Arbeitshilfe den Anteil für Gebäude in Prozent. Diesen Wert trägst du oben bei „Gebäudeanteil in %“ ein.
          </T>
          <T art="textFett">Schneller Überschlag zur Kontrolle</T>
          <T art="klein">
            Grob: Bodenwert = Bodenrichtwert × (anteilige) Grundstücksfläche; der Rest des Kaufpreises ist Gebäude. Das ist nur ein
            Plausibilitätscheck und ersetzt die Arbeitshilfe nicht: das Finanzamt teilt nach dem Verhältnis der Werte auf, der
            Überschlag kann davon spürbar abweichen.
          </T>
          {gesamtFeld}
          <Feld label="Bodenrichtwert (€ je m²)" value={richtwert} onChangeText={setRichtwert} keyboardType="decimal-pad" placeholder="z. B. 450" />
          <Feld
            label="Grundstücksfläche (m²), bei Wohnungen nur dein Anteil"
            value={flaeche}
            onChangeText={setFlaeche}
            keyboardType="decimal-pad"
            hinweis="Wohnung: Grundstücksfläche × Miteigentumsanteil, z. B. 1.200 m² × 85/1.000 = 102 m²."
          />
          <Knopf titel="Überschlag rechnen" art="sekundaer" farbe={farbe} onPress={rechneUeberschlag} />
        </>
      )}
      {fehler ? <T art="klein" farbe={f.seal} accessibilityLiveRegion="polite">{fehler}</T> : null}
      {ergebnis ? (
        <View style={{ gap: 8 }} accessibilityLiveRegion="polite">
          <T art="zahl">{ergebnis.text}</T>
          <Knopf
            titel={`${formatProzent(ergebnis.anteil)} als Gebäudeanteil übernehmen`}
            farbe={farbe}
            onPress={() => onUebernehmen(ohneProzent(ergebnis.anteil))}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Rechenweg mit Gesetzesgrundlage und AfA-Plan Jahr für Jahr. */
export function AfaRechenweg({ objekt, jahr, farbe }: { objekt: Omit<Objekt, 'id'>; jahr: number; farbe: string }) {
  const f = useFarben();
  const [alle, setAlle] = useState(false);
  const o = { ...objekt, id: 'vorschau' } as Objekt;
  const a = afaGebaeude(o, jahr);
  const plan = afaPlan(o);
  if (!a || !o.fertigstellungsjahr) return null;
  const ak = (o.kaufpreisCent ?? 0) + (o.anschaffungsnebenkostenCent ?? 0);
  const zeilen = alle ? plan : plan.slice(0, 6);
  const zeile = (links: string, rechts: string, fett = false) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
      <T art={fett ? 'textFett' : 'text'} style={{ flex: 1 }}>{links}</T>
      <T art="zahl" style={fett ? { fontWeight: '700' } : undefined}>{rechts}</T>
    </View>
  );
  return (
    <View style={{ gap: 6 }}>
      <T art="ueberschrift">So wird die AfA berechnet</T>
      <T art="klein">{afaGrundlage(o.fertigstellungsjahr)}</T>
      {zeile('Kaufpreis', formatEuro(o.kaufpreisCent ?? 0))}
      {zeile('+ Anschaffungsnebenkosten', formatEuro(o.anschaffungsnebenkostenCent ?? 0))}
      {zeile('= Anschaffungskosten', formatEuro(ak), true)}
      {zeile(`× Gebäudeanteil ${formatProzent(o.gebaeudeanteilProzent ?? 0)}`, formatEuro(a.bemessungsgrundlageCent))}
      {zeile(`× AfA-Satz ${formatProzent(a.satzProzent)}`, `${formatEuro(a.jahresAfaCent)} / Jahr`, true)}
      <T art="klein">
        Im Kaufjahr zählt die AfA ab dem Monat des Übergangs von Nutzen und Lasten (§ 7 Abs. 1 Satz 4 EStG). Grund und Boden wird
        nicht abgeschrieben. Die AfA gilt für das ganze Gebäude; der vermietete Anteil und die Eigentumsanteile wirken bei den
        erzeugten Einträgen.
      </T>
      <T art="textFett" style={{ marginTop: 6 }}>AfA-Plan</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <T art="klein" style={{ width: 52 }}>Jahr</T>
        <T art="klein" style={{ flex: 1, textAlign: 'right' }}>AfA</T>
        <T art="klein" style={{ flex: 1, textAlign: 'right' }}>Restwert Ende</T>
      </View>
      {zeilen.map((z) => (
        <View
          key={z.jahr}
          style={{ flexDirection: 'row', gap: 8, paddingVertical: 3, borderTopWidth: 1, borderTopColor: f.hairline, backgroundColor: z.jahr === jahr ? f.paper : undefined }}
          accessible
          accessibilityLabel={`${z.jahr}: AfA ${formatEuro(z.afaCent)}, Restwert ${formatEuro(z.restwertCent)}`}
        >
          <T art="zahl" style={{ width: 52 }}>{z.jahr}</T>
          <T art="zahl" style={{ flex: 1, textAlign: 'right' }}>{formatEuro(z.afaCent)}</T>
          <T art="zahl" style={{ flex: 1, textAlign: 'right' }}>{formatEuro(z.restwertCent)}</T>
        </View>
      ))}
      {plan.length > 6 ? (
        <Knopf titel={alle ? 'Weniger zeigen' : `Ganzen Plan zeigen (${plan.length} Jahre)`} art="leise" farbe={farbe} onPress={() => setAlle(!alle)} />
      ) : null}
    </View>
  );
}
