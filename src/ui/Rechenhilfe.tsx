/**
 * Rechenhilfe im Formular für Pendlerpauschale und Homeoffice-Pauschale.
 * Rechnet mit Gesamtzahlen für das Jahr und trägt das Ergebnis sofort als Betrag ein (Olis Wunsch 21.12.2026:
 * Tage × km × Satz direkt beim Erfassen). Genauer tageweise rechnet das Wochenmuster.
 * TODO Oli prüfen: Hinweistexte (Faustregel Tage, Urlaub/Krankheit, Straßenverbindung, Kfz, Ticketkosten).
 */
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { formatEuro } from '../domain/geld';
import { berechnungswerte, istUnterstuetztesJahr, jahreswerte } from '../domain/jahreswerte';
import { buerotageSchaetzen, entfernungspauschale, homeofficePauschale, rechenhilfeStart } from '../domain/pauschalen';
import type { Bundesland } from '../domain/typen';
import { DatumFeld } from './DatumFeld';
import { Feld, Karte, Knopf, Schalter, Segment, T } from './komponenten';
import { useFarben } from './theme';

export { rechenhilfeStart };

const ganzeZahl = (t: string): number | null => (/^\d{1,4}$/.test(t.trim()) ? Number(t.trim()) : null);

export function Rechenhilfe({
  art,
  jahr,
  farbe,
  uebernehmen,
  start,
  land,
}: {
  art: 'fahrt' | 'homeoffice';
  jahr: number;
  /** Bundesland für die Feiertage bei der Schätzung der Bürotage */
  land: Bundesland;
  farbe: string;
  /** null: Eingabe leer oder ungültig, der Betrag wird geleert (kein veralteter Betrag bleibt stehen). */
  uebernehmen: (betragCent: number | null, beschreibung: string) => void;
  /** Vorbelegung beim Bearbeiten (aus der Beschreibung). */
  start?: { km: string; tage: string; mitPkw: boolean };
}) {
  const f = useFarben();
  const werte = istUnterstuetztesJahr(jahr) ? jahreswerte(jahr) : null;
  // Annahme aus jahreswerte.ts (Status „ungeprüft“); für Jahre ohne Werte gibt es keine Pauschale
  const PAUSCHAL_TAGE: number | null = istUnterstuetztesJahr(jahr) ? berechnungswerte(jahr).pendlerTagePauschal.wert : null;
  const ep = werte?.entfernungspauschale.wert;
  const ho = werte?.homeofficePauschale.wert;
  const [km, setKmRoh] = useState(start?.km ?? '');
  const [tage, setTageRoh] = useState(start?.tage ?? '');
  const [mitPkw, setMitPkwRoh] = useState(start?.mitPkw ?? true);
  // Erst nach einer Eingabe automatisch übernehmen; reines Öffnen zum Bearbeiten ändert den Betrag nicht.
  const [beruehrt, setBeruehrt] = useState(false);
  const setKm = (t: string) => { setBeruehrt(true); setKmRoh(t); };
  const setTage = (t: string) => { setBeruehrt(true); setTageRoh(t); };
  const setMitPkw = (w: boolean) => { setBeruehrt(true); setMitPkwRoh(w); };
  // Pendler: Tage pauschal (230), geschätzt aus Urlaub/Krankheit oder selbst eingegeben
  // Olis Wunsch 23.12.2026: Standard ist „Ausrechnen“ aus Zeitraum, Bürotagen je Woche, Urlaub und Krankheit
  const [modus, setModusRoh] = useState<'pauschal' | 'schaetzen' | 'eigene'>(start?.tage ? (start.tage === String(PAUSCHAL_TAGE) ? 'pauschal' : 'eigene') : 'schaetzen');
  const setModus = (m: typeof modus) => { setBeruehrt(true); setModusRoh(m); };
  const [proWoche, setProWocheRoh] = useState('5');
  // Vorbelegung 30 Urlaubstage bei 5 Bürotagen; bei weniger Bürotagen anteilig, solange nicht selbst geändert
  const [urlaub, setUrlaubRoh] = useState('30');
  const [urlaubEigen, setUrlaubEigen] = useState(false);
  const setProWoche = (t: string) => {
    setProWocheRoh(t);
    const w = ganzeZahl(t);
    if (!urlaubEigen && w !== null && w >= 1 && w <= 5) setUrlaubRoh(String(Math.round((30 * w) / 5)));
  };
  const setUrlaub = (t: string) => {
    setUrlaubEigen(true);
    setUrlaubRoh(t);
  };
  const [krank, setKrankRoh] = useState('0');
  const [von, setVonRoh] = useState(formatDeutschesDatum(`${jahr}-01-01`));
  const [bis, setBisRoh] = useState(formatDeutschesDatum(`${jahr}-12-31`));
  // Wechselt das Steuerjahr (Datum der Buchung), den Zeitraum mitziehen, solange er der Vorbelegung entspricht
  const vorigesJahr = useRef(jahr);
  useEffect(() => {
    const alt = vorigesJahr.current;
    vorigesJahr.current = jahr;
    if (alt === jahr) return;
    setVonRoh((v) => (v === formatDeutschesDatum(`${alt}-01-01`) ? formatDeutschesDatum(`${jahr}-01-01`) : v));
    setBisRoh((b) => (b === formatDeutschesDatum(`${alt}-12-31`) ? formatDeutschesDatum(`${jahr}-12-31`) : b));
  }, [jahr]);
  const mitBeruehrt = (setter: (t: string) => void) => (t: string) => { setBeruehrt(true); setter(t); };

  let schaetzung: ReturnType<typeof buerotageSchaetzen> | null = null;
  let schaetzFehler: string | null = null;
  if (art === 'fahrt' && modus === 'schaetzen' && istUnterstuetztesJahr(jahr)) {
    const w = ganzeZahl(proWoche), u = ganzeZahl(urlaub), k = ganzeZahl(krank);
    const vonIso = parseDeutschesDatum(von), bisIso = parseDeutschesDatum(bis);
    if (w === null || u === null || k === null) schaetzFehler = 'Bitte ganze Zahlen eingeben.';
    else if (!vonIso || !bisIso) schaetzFehler = 'Zeitraum bitte als TT.MM.JJJJ eingeben.';
    else {
      try {
        schaetzung = buerotageSchaetzen(jahr, land, { tageProWoche: w, urlaub: u, krankheit: k, von: vonIso, bis: bisIso });
      } catch (e) {
        schaetzFehler = e instanceof Error ? e.message : String(e);
      }
    }
  }
  const zeitraumFehler = schaetzFehler && /Zeitraum/.test(schaetzFehler) ? schaetzFehler : null;
  const tageEffektiv = art === 'fahrt' ? (modus === 'pauschal' ? (PAUSCHAL_TAGE === null ? '' : String(PAUSCHAL_TAGE)) : modus === 'schaetzen' ? (schaetzung ? String(schaetzung.tage) : '') : tage) : tage;

  const kmZahl = ganzeZahl(km);
  const tageZahl = ganzeZahl(tageEffektiv);
  let ergebnis: { betragCent: number; beschreibung: string; rechenweg: string } | null = null;
  let fehler: string | null = null;
  if (!istUnterstuetztesJahr(jahr)) {
    fehler = 'Für dieses Steuerjahr gibt es keine Werte.';
  } else if (schaetzFehler) {
    fehler = schaetzFehler;
  } else if (tageEffektiv.trim() !== '' && (art === 'homeoffice' || km.trim() !== '')) {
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

  // Ergebnis sofort als Betrag eintragen, sobald es sich durch eine Eingabe ändert.
  const betragNeu = ergebnis?.betragCent ?? null;
  const beschreibungNeu = ergebnis?.beschreibung ?? '';
  useEffect(() => {
    if (beruehrt) uebernehmen(betragNeu, beschreibungNeu);
    // uebernehmen ist eine neue Funktion je Darstellung; nur auf das Ergebnis reagieren
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beruehrt, betragNeu, beschreibungNeu]);

  return (
    <Karte akzentFarbe={farbe}>
      <T art="ueberschrift">{art === 'fahrt' ? 'Pendlerpauschale berechnen' : 'Homeoffice-Pauschale berechnen'}</T>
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
          <Segment
            label="Arbeitstage im Büro"
            optionen={[
              { wert: 'schaetzen', titel: 'Ausrechnen' },
              { wert: 'pauschal', titel: `${PAUSCHAL_TAGE ?? '–'} Tage` },
              { wert: 'eigene', titel: 'Selbst eingeben' },
            ]}
            wert={modus}
            onChange={setModus}
            farbe={farbe}
          />
          {modus === 'pauschal' ? (
            <T art="klein">
              {PAUSCHAL_TAGE} Tage sind eine übliche Annahme für eine 5-Tage-Woche. Das Finanzamt kann bei mehr Tagen oder Zweifeln Nachweise verlangen.
            </T>
          ) : null}
          {modus === 'schaetzen' ? (
            <View style={{ gap: 8 }}>
              <Feld label="Bürotage je Woche" value={proWoche} onChangeText={mitBeruehrt(setProWoche)} keyboardType="number-pad" maxLength={1} hinweis="Tage, an denen du ins Büro fährst, z. B. 3 bei 2 Tagen Homeoffice." />
              <Feld label="Krankheitstage" value={krank} onChangeText={mitBeruehrt(setKrankRoh)} keyboardType="number-pad" maxLength={3} placeholder="z. B. 7" />
              <Feld label="Urlaubstage" value={urlaub} onChangeText={mitBeruehrt(setUrlaub)} keyboardType="number-pad" maxLength={3} placeholder="z. B. 30" hinweis="Nur Tage, an denen du sonst ins Büro gefahren wärst." />
              <DatumFeld label="Gearbeitet von" value={von} onChange={mitBeruehrt(setVonRoh)} farbe={farbe} fehler={zeitraumFehler ? ' ' : undefined} />
              <DatumFeld label="bis" value={bis} onChange={mitBeruehrt(setBisRoh)} farbe={farbe} fehler={zeitraumFehler ?? undefined} hinweis="Ganzes Jahr: 01.01. bis 31.12. Bei Jobwechsel oder Elternzeit den Zeitraum anpassen." />
              {schaetzung ? (
                <View style={{ gap: 2 }} accessibilityLiveRegion="polite">
                  <T art="textFett">= {schaetzung.tage} {schaetzung.tage === 1 ? 'Arbeitstag' : 'Arbeitstage'} im Büro</T>
                  <T art="klein">{schaetzung.rechenweg} (Feiertage: {land})</T>
                </View>
              ) : null}
            </View>
          ) : null}
          {modus === 'eigene' ? (
            <Feld label="Arbeitstage im Büro" value={tage} onChangeText={setTage} keyboardType="number-pad" maxLength={3} placeholder="z. B. 132" />
          ) : null}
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
      {fehler && fehler !== zeitraumFehler ? <T art="klein" farbe={f.seal} accessibilityLiveRegion="polite">{fehler}</T> : null}
      {ergebnis ? (
        <View style={{ gap: 6 }} accessible accessibilityLabel={`Ergebnis ${formatEuro(ergebnis.betragCent)}. ${ergebnis.rechenweg}`}>
          <T art="klein">So wird gerechnet ({art === 'fahrt' ? '§ 9 Abs. 1 Satz 3 Nr. 4 EStG' : '§ 9 Abs. 5 i. V. m. § 4 Abs. 5 Satz 1 Nr. 6c EStG'}):</T>
          <T art="ueberschrift">{ergebnis.rechenweg}</T>
          <T art="zahlGross">{formatEuro(ergebnis.betragCent)}</T>
          {beruehrt ? <T art="klein">Als Betrag eingetragen.</T> : null}
        </View>
      ) : (
        <T art="klein">{art === 'fahrt' ? 'Trage Entfernung und Arbeitstage ein, der Betrag wird sofort berechnet.' : 'Trage die Tage ein, der Betrag wird sofort berechnet.'}</T>
      )}
      {betragNeu !== null && !beruehrt ? (
        <Knopf titel="Betrag übernehmen" art="sekundaer" farbe={farbe} symbol="arrow-down" onPress={() => uebernehmen(betragNeu, beschreibungNeu)} />
      ) : null}
    </Karte>
  );
}
