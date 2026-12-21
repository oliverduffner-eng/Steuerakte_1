/** Kapitalerträge (SPEC 5.5): Jahressteuerbescheinigungen der Banken und Broker je Jahr. */
import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import type { Kapitalertrag, Zuordnung } from '../domain/typen';
import { ladeKapitalertraege, loescheKapitalertrag, speichereKapitalertrag } from '../db/modulV';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

const FELDER = [
  { k: 'ertraegeCent', label: 'Kapitalerträge (Zeile 7)', hinweis: 'Höhe der Kapitalerträge laut Bescheinigung, vor Sparer-Pauschbetrag. Darf negativ sein.', negativ: true },
  { k: 'aktiengewinneCent', label: 'davon Gewinne aus Aktienverkäufen (Zeile 8)', hinweis: 'Bei ETFs meist 0.' },
  { k: 'sparerGenutztCent', label: 'In Anspruch genommener Sparer-Pauschbetrag', hinweis: 'Was der Freistellungsauftrag bei dieser Bank schon abgedeckt hat.' },
  { k: 'kapestCent', label: 'Kapitalertragsteuer', hinweis: '' },
  { k: 'soliCent', label: 'Solidaritätszuschlag', hinweis: '' },
  { k: 'kistCent', label: 'Kirchensteuer', hinweis: '' },
  { k: 'aktienverlusteCent', label: 'Nicht verrechnete Aktienverluste (Verlustbescheinigung)', hinweis: 'Nur mit Verlustbescheinigung (bis 15.12. beantragen).' },
  { k: 'sonstigeVerlusteCent', label: 'Nicht verrechnete sonstige Verluste (Verlustbescheinigung)', hinweis: '' },
  { k: 'quellensteuerCent', label: 'Anrechenbare, noch nicht angerechnete Quellensteuer', hinweis: '' },
] as const;
/** Betrag mit optionalem Minus (nur Kapitalerträge können negativ sein). */
function liesBetrag(s: string, negativErlaubt: boolean): number | null {
  const t = s.trim().replace(/^[−–]/, '-');
  if (t === '') return 0;
  if (t.startsWith('-')) {
    if (!negativErlaubt) return null;
    const c = parseEuroEingabe(t.slice(1));
    return c === null ? null : -c;
  }
  return parseEuroEingabe(t);
}
const zeigeBetrag = (c: number) => (c < 0 ? `-${centZuEingabe(-c)}` : centZuEingabe(c));

type Betragsfeld = (typeof FELDER)[number]['k'];

type Entwurf = { id?: string; bank: string; person: Zuordnung } & Record<Betragsfeld, string>;

export default function KapitalSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const [liste, setListe] = useState<Kapitalertrag[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const laden = useCallback(async () => {
    try {
      setListe(await ladeKapitalertraege(umgebung.db, jahr));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, jahr]);
  useEffect(() => {
    laden();
  }, [laden]);

  if (!haushalt) return null;
  const paar = haushalt.personen.length > 1;
  const personen: { wert: Zuordnung; titel: string }[] = [
    ...haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: p.name })),
    ...(paar ? [{ wert: 'gemeinsam' as Zuordnung, titel: 'Gemeinschaftskonto' }] : []),
  ];
  const leer = (): Entwurf => ({ bank: '', person: 'A', ertraegeCent: '', aktiengewinneCent: '', aktienverlusteCent: '', sonstigeVerlusteCent: '', kapestCent: '', soliCent: '', kistCent: '', quellensteuerCent: '', sparerGenutztCent: '' });
  const bearbeiten = (k: Kapitalertrag) => {
    setMeldung(null);
    const e = leer();
    for (const x of FELDER) e[x.k] = k[x.k] ? zeigeBetrag(k[x.k]) : '';
    setEntwurf({ ...e, id: k.id, bank: k.bank, person: k.person });
  };

  const speichern = async () => {
    if (!entwurf) return;
    const werte = {} as Record<Betragsfeld, number>;
    for (const x of FELDER) {
      const c = liesBetrag(entwurf[x.k], 'negativ' in x);
      if (c === null) return setMeldung({ text: `Bitte „${x.label}“ prüfen (z. B. 1.250,00).`, art: 'fehler' });
      werte[x.k] = c;
    }
    setSpeichert(true);
    try {
      await speichereKapitalertrag(umgebung, { id: entwurf.id, bank: entwurf.bank, person: entwurf.person, jahr, ...werte });
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Bescheinigung gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const loeschen = async () => {
    if (!entwurf?.id) return;
    if (!(await bestaetige('Bescheinigung löschen?', `${entwurf.bank} (${jahr}) wird gelöscht.`, 'Löschen'))) return;
    try {
      await loescheKapitalertrag(umgebung, entwurf.id);
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Bescheinigung gelöscht.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  const name = (z: Zuordnung) => (z === 'gemeinsam' ? 'gemeinsam' : (haushalt.personen.find((p) => p.id === z)?.name ?? z));

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Kapitalerträge {jahr}</T>
        <T art="klein">
          Je Bank oder Broker die Werte aus der Jahressteuerbescheinigung. Die App prüft, ob die Abgeltungsteuer oder dein persönlicher Steuersatz günstiger ist,
          und rechnet einbehaltene Steuer an. Altersvorsorgedepot ab 2027 gehört nicht hierher, sondern als Eintrag unter Privat.
        </T>
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {entwurf ? (
          <Karte>
            <T art="ueberschrift">{entwurf.id ? 'Bescheinigung bearbeiten' : 'Neue Jahressteuerbescheinigung'}</T>
            <Feld label="Bank / Broker" value={entwurf.bank} onChangeText={(v) => setEntwurf({ ...entwurf, bank: v })} placeholder="z. B. Beispielbank" />
            {paar ? <Segment label="Konto von" optionen={personen} wert={entwurf.person} onChange={(p) => setEntwurf({ ...entwurf, person: p })} /> : null}
            {FELDER.map((x) => (
              <Feld
                key={x.k}
                label={x.label}
                value={entwurf[x.k]}
                onChangeText={(v) => setEntwurf({ ...entwurf, [x.k]: v })}
                keyboardType={'negativ' in x ? 'numbers-and-punctuation' : 'decimal-pad'}
                placeholder="0,00"
                hinweis={x.hinweis || undefined}
              />
            ))}
            <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
            <Knopf titel="Abbrechen" art="leise" onPress={() => setEntwurf(null)} />
            {entwurf.id ? <Knopf titel="Löschen" art="gefahr" symbol="trash-2" onPress={loeschen} /> : null}
          </Karte>
        ) : (
          <>
            {liste.length === 0 ? <T>Noch keine Bescheinigung für {jahr}.</T> : null}
            {liste.map((k) => (
              <Pressable
                key={k.id}
                onPress={() => bearbeiten(k)}
                accessibilityRole="button"
                accessibilityLabel={`${k.bank}, Erträge ${formatEuro(k.ertraegeCent)}, Kapitalertragsteuer ${formatEuro(k.kapestCent)}. Bearbeiten`}
                style={{ minHeight: TIPPFLAECHE }}
              >
                <Karte>
                  <T art="textFett">{k.bank}</T>
                  <T art="klein">
                    {paar ? `${name(k.person)} · ` : ''}Erträge {formatEuro(k.ertraegeCent)} · KapESt {formatEuro(k.kapestCent)}
                  </T>
                </Karte>
              </Pressable>
            ))}
            <View>
              <Knopf
                titel="Bescheinigung hinzufügen"
                symbol="plus"
                onPress={() => {
                  setMeldung(null);
                  setEntwurf(leer());
                }}
              />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
