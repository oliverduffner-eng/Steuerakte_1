/**
 * Homeoffice-Pauschale oder häusliches Arbeitszimmer? (Wunsch Oli 23.12.2026, E-79)
 * Prüft die Voraussetzungen und vergleicht die Beträge; Rechenlogik in src/domain/arbeitszimmer.ts.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { vergleicheArbeitszimmer, pruefeArbeitszimmerAngaben, type Schwerpunkt } from '../domain/arbeitszimmer';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import { jahreswerte } from '../domain/jahreswerte';
import type { PersonId } from '../domain/typen';
import { useApp } from '../ui/AppZustand';
import { useJahresdaten } from '../ui/daten';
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
  const [monateOhne, setMonateOhne] = useState('0');
  const [zimmerQm, setZimmerQm] = useState('');
  const [wohnungQm, setWohnungQm] = useState('');
  const [wohnkosten, setWohnkosten] = useState('');
  const [zimmerkosten, setZimmerkosten] = useState('');
  const [hoTage, setHoTage] = useState(hoSumme > 0 ? String(Math.round(hoSumme / jeTag)) : '');
  const [hoRest, setHoRest] = useState('0');
  // Daten kommen asynchron; Homeoffice-Tage aus dem vorhandenen Eintrag nachtragen (auch bei Personenwechsel)
  useEffect(() => {
    setHoTage(hoSumme > 0 ? String(Math.round(hoSumme / jeTag)) : '');
  }, [hoSumme, jeTag, person]);
  if (!haushalt) return null;

  const angaben = {
    jahr,
    eigenerRaum,
    schwerpunkt,
    mehrAlsHaelfteZuhause: haelfte,
    monateOhne: monateOhne.trim() === '' ? 0 : (ganz(monateOhne) ?? -1),
    zimmerQm: zimmerQm.trim() === '' ? 0 : (ganz(zimmerQm) ?? -1),
    wohnungQm: wohnungQm.trim() === '' ? 0 : (ganz(wohnungQm) ?? -1),
    wohnkostenJahrCent: wohnkosten.trim() === '' ? 0 : (parseEuroEingabe(wohnkosten) ?? -1),
    zimmerkostenCent: zimmerkosten.trim() === '' ? 0 : (parseEuroEingabe(zimmerkosten) ?? -1),
    homeofficeTage: hoTage.trim() === '' ? 0 : (ganz(hoTage) ?? -1),
    // Feld nur sichtbar, wenn es Monate ohne Mittelpunkt gibt; sonst nicht mitprüfen
    homeofficeTageUebrigeMonate: (ganz(monateOhne) ?? 0) === 0 || hoRest.trim() === '' ? 0 : (ganz(hoRest) ?? -1),
  };
  const fehler = pruefeArbeitszimmerAngaben(angaben);
  const r = fehler.length ? null : vergleicheArbeitszimmer(angaben);
  const monateZahl = 12 - Math.min(12, ganz(monateOhne) ?? 0);

  const uebernehmen = () => {
    if (!r) return;
    const az = Math.max(r.pauschaleCent, r.tatsaechlichCent);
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
        notiz: r.arbeitszimmerArt === 'pauschale' ? `Jahrespauschale ${monateZahl}/12` : `Raumkosten ${angaben.zimmerQm}/${angaben.wohnungQm} m², ${monateZahl} Monate`,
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
          <InfoZeile zu="Monaten ohne Mittelpunkt" info="Die Jahrespauschale sinkt nur für jeden vollen Kalendermonat, in dem das Arbeitszimmer nicht der Mittelpunkt war (§ 4 Abs. 5 Satz 1 Nr. 6b Satz 4 EStG). Angebrochene Monate zählen voll mit. Beispiel: Mittelpunkt ab 15.03. → 2 Monate ohne.">
            <Feld label="Volle Monate ohne Mittelpunkt" value={monateOhne} onChangeText={setMonateOhne} keyboardType="number-pad" hinweis="0, wenn das ganze Jahr" />
          </InfoZeile>
        </Karte>

        <Karte>
          <T art="ueberschrift" accessibilityRole="header">
            3. Kosten
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feld label="Zimmer m²" value={zimmerQm} onChangeText={setZimmerQm} keyboardType="number-pad" style={{ flex: 1 }} />
            <Feld label="Wohnung m²" value={wohnungQm} onChangeText={setWohnungQm} keyboardType="number-pad" style={{ flex: 1 }} hinweis="mit Zimmer" />
          </View>
          <InfoZeile zu="Wohnungskosten" info="Miete (bei Eigentum: Gebäude-AfA und Schuldzinsen), Nebenkosten, Strom, Heizung, Wasser, Müll, Grundsteuer, Hausrat- und Gebäudeversicherung, Reinigung. Die App rechnet den Flächenanteil und die Monate ohne Mittelpunkt heraus.">
            <Feld label="Kosten der ganzen Wohnung im Jahr" value={wohnkosten} onChangeText={setWohnkosten} keyboardType="decimal-pad" placeholder="0,00" />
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
          {monateZahl < 12 ? (
            <InfoZeile zu="Monaten ohne Mittelpunkt" info="Für dieselben Monate gibt es entweder das Arbeitszimmer oder die Tagespauschale (§ 4 Abs. 5 Satz 1 Nr. 6c Satz 3 EStG). Für Monate ohne Mittelpunkt bleibt die Tagespauschale möglich.">
              <Feld label="Davon in Monaten ohne Mittelpunkt" value={hoRest} onChangeText={setHoRest} keyboardType="number-pad" />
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
          <Meldung text="Du hast schon einen Homeoffice-Eintrag. Für die Monate mit Arbeitszimmer bitte entfernen oder auf die übrigen Tage kürzen." art="info" />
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
