/**
 * Homeoffice-Pauschale oder häusliches Arbeitszimmer? (Wunsch Oli 23.12.2026, E-79)
 * Prüft die Voraussetzungen und vergleicht die Beträge; Rechenlogik in src/domain/arbeitszimmer.ts.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { vergleicheArbeitszimmer, pruefeArbeitszimmerAngaben, type Schwerpunkt } from '../domain/arbeitszimmer';
import { parseDeutschesDatum } from '../domain/datum';
import { centZuEingabe, formatEuro, parseEuroEingabe, parseProzentEingabe } from '../domain/geld';
import { jahreswerte } from '../domain/jahreswerte';
import type { PersonId } from '../domain/typen';
import { useApp } from '../ui/AppZustand';
import { useJahresdaten } from '../ui/daten';
import { DatumFeld } from '../ui/DatumFeld';
import { DunkleKarte, Feld, InfoZeile, Karte, KeineBeratung, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

const ganz = (s: string) => (/^\d{1,4}$/.test(s.trim()) ? Number(s.trim()) : null);

export default function ArbeitszimmerSeite() {
  const f = useFarben();
  const { haushalt, jahr, personFilter } = useApp();
  const { daten } = useJahresdaten();
  const [person, setPerson] = useState<PersonId>(personFilter === 'B' ? 'B' : 'A');
  // Alle Homeoffice-Einträge der Person im Jahr (vor Anteil); daraus die Tage schätzen
  const hoSumme = daten.buchungen
    .filter((b) => !b.geloeschtAm && b.steuerjahr === jahr && b.person === person && b.kategorie === 'homeoffice')
    .reduce((s, b) => s + b.betragCent, 0);
  const hoBuchung = hoSumme > 0;
  const jeTag = jahreswerte(jahr).homeofficePauschale.wert.jeTagCent;
  const [eigenerRaum, setEigenerRaum] = useState(false);
  const [schwerpunkt, setSchwerpunkt] = useState<Schwerpunkt>('auswaerts');
  const [haelfte, setHaelfte] = useState(false);
  const [von, setVon] = useState(`01.01.${jahr}`);
  const [bis, setBis] = useState(`31.12.${jahr}`);
  const [zimmerQm, setZimmerQm] = useState('');
  const [wohnungQm, setWohnungQm] = useState('');
  const [grundkosten, setGrundkosten] = useState('');
  const [nutzungskosten, setNutzungskosten] = useState('');
  const [eigenerAnteil, setEigenerAnteil] = useState('100');
  const [zimmerkosten, setZimmerkosten] = useState('');
  const [hoTage, setHoTage] = useState(hoSumme > 0 ? String(Math.round(hoSumme / jeTag)) : '');
  const [hoRest, setHoRest] = useState('0');
  // Anderes Jahr in der Kopfzeile: Zeitraum auf das ganze neue Jahr setzen
  useEffect(() => {
    setVon(`01.01.${jahr}`);
    setBis(`31.12.${jahr}`);
  }, [jahr]);
  // Daten kommen asynchron; Homeoffice-Tage aus den vorhandenen Einträgen nachtragen (auch bei Personenwechsel)
  useEffect(() => {
    setHoTage(hoSumme > 0 ? String(Math.round(hoSumme / jeTag)) : '');
  }, [hoSumme, jeTag, person]);
  if (!haushalt) return null;

  // Zeitraum kürzer als das ganze Jahr? Dann bleibt außerhalb die Tagespauschale möglich
  const teiljahr = von.trim() !== `01.01.${jahr}` || bis.trim() !== `31.12.${jahr}`;
  const angaben = {
    jahr,
    eigenerRaum,
    schwerpunkt,
    mehrAlsHaelfteZuhause: haelfte,
    von: parseDeutschesDatum(von) ?? '',
    bis: parseDeutschesDatum(bis) ?? '',
    zimmerQm: zimmerQm.trim() === '' ? 0 : (ganz(zimmerQm) ?? -1),
    wohnungQm: wohnungQm.trim() === '' ? 0 : (ganz(wohnungQm) ?? -1),
    grundkostenJahrCent: grundkosten.trim() === '' ? 0 : (parseEuroEingabe(grundkosten) ?? -1),
    // 0 % ist erlaubt (Wohnung gehört allein dem Partner und er zahlt), parseProzentEingabe lässt 0 nicht zu
    eigenerAnteilProzent: /^0+([,.]0*)?\s*%?$/.test(eigenerAnteil.trim()) ? 0 : (parseProzentEingabe(eigenerAnteil) ?? -1),
    nutzungskostenJahrCent: nutzungskosten.trim() === '' ? 0 : (parseEuroEingabe(nutzungskosten) ?? -1),
    zimmerkostenCent: zimmerkosten.trim() === '' ? 0 : (parseEuroEingabe(zimmerkosten) ?? -1),
    homeofficeTage: hoTage.trim() === '' ? 0 : (ganz(hoTage) ?? -1),
    // Feld nur sichtbar, wenn der Zeitraum kürzer als das Jahr ist; sonst nicht mitprüfen
    homeofficeTageUebrigeMonate: !teiljahr || hoRest.trim() === '' ? 0 : (ganz(hoRest) ?? -1),
  };
  const fehler = pruefeArbeitszimmerAngaben(angaben);
  const r = fehler.length ? null : vergleicheArbeitszimmer(angaben);


  const uebernehmen = () => {
    if (!r) return;
    // Die Variante, die die Fachlogik gewählt hat (zusammen mit der Tagespauschale außerhalb)
    const az = r.arbeitszimmerArt === 'pauschale' ? r.pauschaleCent : r.tatsaechlichCent;
    router.push({
      pathname: '/buchung',
      params: {
        einkunftsart: 'arbeitnehmer',
        typ: 'ausgabe',
        kategorie: 'arbeitszimmer',
        person,
        betrag: centZuEingabe(az),
        // Betrag ist schon anteilig gerechnet: nicht noch einmal kürzen
        anteil: '100',
        notiz: `${r.arbeitszimmerArt === 'pauschale' ? 'Jahrespauschale' : `Raumkosten ${angaben.zimmerQm}/${angaben.wohnungQm} m²`}, Mittelpunkt ${von}–${bis}`,
      },
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {haushalt.personen.length > 1 ? (
          <Segment label="Für wen?" optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: p.name }))} wert={person} onChange={setPerson} />
        ) : null}

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            1. Ist es ein Arbeitszimmer?
          </T>
          <InfoZeile zu="Arbeitszimmer" info="Ein eigener, abgeschlossener Raum, der fast nur beruflich genutzt wird. Eine Arbeitsecke im Wohnzimmer, ein Durchgangszimmer oder ein Gästezimmer mit Schreibtisch zählen nicht (BFH GrS 1/14 vom 27.07.2015).">
            <Schalter titel="Eigener Raum, fast nur beruflich genutzt" wert={eigenerRaum} onChange={setEigenerRaum} />
          </InfoZeile>
        </Karte>

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            2. Ist es der Mittelpunkt?
          </T>
          <InfoZeile zu="Mittelpunkt" info="Entscheidend ist, wo du die Arbeit erledigst, die deinen Beruf prägt (BFH VI R 21/03). Sind die Tätigkeiten zu Hause und auswärts gleichwertig, zählt, ob du mehr als die Hälfte der Arbeitszeit zu Hause arbeitest (BFH VI R 13/11). Bei mehreren Tätigkeiten kommt es auf alle zusammen an.">
            <T art="textFett">Wo erledigst du die prägende Arbeit?</T>
          </InfoZeile>
          <Segment
            optionen={[
              { wert: 'zuhause', titel: 'Zu Hause' },
              { wert: 'gleichwertig', titel: 'Beides gleich' },
              { wert: 'auswaerts', titel: 'Auswärts' },
            ]}
            wert={schwerpunkt}
            onChange={setSchwerpunkt}
          />
          {schwerpunkt === 'gleichwertig' ? <Schalter titel="Mehr als die Hälfte der Arbeitszeit zu Hause" wert={haelfte} onChange={setHaelfte} /> : null}
          <InfoZeile zu="Zeitraum" info="Die Jahrespauschale sinkt für jeden vollen Kalendermonat ohne Mittelpunkt um ein Zwölftel; angebrochene Monate zählen voll (§ 4 Abs. 5 Satz 1 Nr. 6b Satz 4 EStG). Tatsächliche Kosten rechnet die App taggenau für den Zeitraum.">
            <T art="textFett">Zeitraum mit Mittelpunkt zu Hause</T>
          </InfoZeile>
          <DatumFeld label="von" value={von} onChange={setVon} />
          <DatumFeld label="bis" value={bis} onChange={setBis} />
        </Karte>

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            3. Kosten
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld label="Zimmer m²" value={zimmerQm} onChangeText={setZimmerQm} keyboardType="number-pad" style={{ flex: 1 }} />
            <Feld label="Wohnung m²" value={wohnungQm} onChangeText={setWohnungQm} keyboardType="number-pad" style={{ flex: 1 }} hinweis="mit Zimmer" />
          </View>
          <InfoZeile zu="Miete und Gebäudekosten" info="Kaltmiete (bei Eigentum: Gebäude-AfA und Schuldzinsen), Grundsteuer, Gebäudeversicherung, jeweils für die ganze Wohnung im Jahr. Die App rechnet Flächenanteil und Zeitraum heraus.">
            <Feld label="Miete bzw. AfA, Zinsen, Grundsteuer (Jahr)" value={grundkosten} onChangeText={setGrundkosten} keyboardType="decimal-pad" placeholder="0,00" />
          </InfoZeile>
          <InfoZeile zu="eigenem Anteil" info="Mietet ihr gemeinsam oder gehört euch die Wohnung gemeinsam und zahlt ihr aus gemeinsamen Mitteln, zählt die Miete bzw. AfA nur bis zu deinem Anteil (z. B. 50 %). Gehört die Wohnung allein deinem Partner und zahlt er sie, trag 0 % ein. Was der Partner zahlt, ist für dich nicht absetzbar (BFH GrS 1/97; BFH VI R 41/15).">
            <Feld label="Dein Anteil an diesen Kosten in %" value={eigenerAnteil} onChangeText={setEigenerAnteil} keyboardType="decimal-pad" hinweis="100, wenn du allein zahlst" />
          </InfoZeile>
          <InfoZeile zu="Nebenkosten" info="Strom, Heizung, Wasser, Müll, Reinigung für die ganze Wohnung im Jahr. Diese zählen nach Fläche in voller Höhe, wenn du sie selbst oder aus gemeinsamen Mitteln zahlst (BFH VI R 41/15). Zahlt sie allein dein Partner, trag 0 ein.">
            <Feld label="Strom, Heizung, Wasser, Reinigung (Jahr)" value={nutzungskosten} onChangeText={setNutzungskosten} keyboardType="decimal-pad" placeholder="0,00" />
          </InfoZeile>
          <Feld label="Kosten nur für das Zimmer (z. B. Renovierung)" value={zimmerkosten} onChangeText={setZimmerkosten} keyboardType="decimal-pad" placeholder="0,00" />
          <InfoZeile zu="Arbeitsmitteln" info="Möbel und Geräte (Schreibtisch, Stuhl, Computer) sind Arbeitsmittel und in beiden Fällen zusätzlich absetzbar.">
            <T art="klein">Arbeitsmittel zählen extra.</T>
          </InfoZeile>
        </Karte>

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            4. Homeoffice-Tage
          </T>
          <Feld label="Homeoffice-Tage im Jahr" value={hoTage} onChangeText={setHoTage} keyboardType="number-pad" hinweis={hoBuchung ? 'Aus deinen Homeoffice-Einträgen geschätzt (Betrag ÷ 6 €); bitte prüfen' : undefined} />
          {teiljahr ? (
            <InfoZeile zu="Tagen außerhalb" info="Für den Zeitraum mit Arbeitszimmer gibt es keine Tagespauschale (§ 4 Abs. 5 Satz 1 Nr. 6c Satz 3 EStG). Außerhalb bleibt sie möglich; bei der Jahrespauschale aber nicht im angebrochenen Monat, der dort voll zählt.">
              <Feld label="Davon Tage außerhalb des Zeitraums" value={hoRest} onChangeText={setHoRest} keyboardType="number-pad" />
            </InfoZeile>
          ) : null}
        </Karte>

        {fehler.length ? <Meldung text={fehler.join(' ')} /> : null}
        {r ? (
          <DunkleKarte style={{ gap: 10 }}>
            <T art="klein" farbe={f.aufNachtblau}>
              Ergebnis {jahr}
            </T>
            <T art="ueberschrift" farbe={f.aufNachtblau}>
              {!r.zulaessig
                ? 'Homeoffice-Pauschale'
                : r.empfehlung === 'arbeitszimmer'
                  ? `Arbeitszimmer bringt ${formatEuro(r.mehrCent)} mehr`
                  : r.mehrCent === 0
                    ? 'Beides gleich: Homeoffice-Pauschale reicht'
                    : `Homeoffice-Pauschale bringt ${formatEuro(r.mehrCent)} mehr`}
            </T>
            <Zeile titel="Homeoffice-Pauschale" wert={formatEuro(r.homeofficeCent)} />
            <Zeile titel={r.zulaessig ? `Arbeitszimmer (${r.arbeitszimmerArt === 'pauschale' ? 'Pauschale' : 'tatsächliche Kosten'})` : 'Arbeitszimmer'} wert={r.zulaessig ? formatEuro(r.arbeitszimmerGesamtCent) : 'nicht möglich'} />
            {r.gruende.map((g) => (
              <T key={g} art="klein" farbe={f.aufNachtblau}>
                • {g}
              </T>
            ))}
            <InfoZeile zu="Rechenweg" aufDunkel info={r.rechenweg.join('\n')}>
              <T art="textFett" farbe={f.aufNachtblau}>
                Rechenweg
              </T>
            </InfoZeile>
            {r.zulaessig && r.empfehlung === 'arbeitszimmer' ? (
              <Knopf titel="Arbeitszimmer als Eintrag übernehmen" symbol="plus" onPress={uebernehmen} />
            ) : null}
          </DunkleKarte>
        ) : null}
        {r?.zulaessig && r.empfehlung === 'arbeitszimmer' && hoBuchung ? (
          <Meldung text="Du hast schon einen Homeoffice-Eintrag. Für den Zeitraum mit Arbeitszimmer bitte entfernen oder auf die Tage außerhalb kürzen." art="info" />
        ) : null}
        <KeineBeratung />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Zeile({ titel, wert }: { titel: string; wert: string }) {
  const f = useFarben();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessible accessibilityLabel={`${titel}: ${wert}`}>
      <T farbe={f.aufNachtblau} style={{ flexShrink: 1 }}>
        {titel}
      </T>
      <T art="zahl" farbe={f.aufNachtblau}>
        {wert}
      </T>
    </View>
  );
}
