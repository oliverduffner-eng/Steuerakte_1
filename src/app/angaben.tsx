/** Persönliche Angaben je Person und Jahr: Behinderung, Pflege, Alleinerziehende, Krankengeld-Anspruch, Unterhalt § 33a. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { behindertenPauschbetrag, pflegePauschbetrag } from '../domain/berechnung/steuer';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import { berechnungswerte } from '../domain/jahreswerte';
import type { PersonAngaben, PersonId } from '../domain/typen';
import { angabenOderLeer, ladeAngaben, speichereAngaben } from '../db/modulV';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, Knopf, Meldung, Schalter, Segment, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

interface Entwurf {
  gdb: string;
  hbl: boolean;
  g: boolean;
  ag: boolean;
  pflegegrad: string;
  alleinerziehend: string;
  krankengeld: boolean;
  unterhaltEinkuenfte: string;
  weitere: string;
}

const zeigeBetrag = (c: number) => (c < 0 ? `-${centZuEingabe(-c)}` : centZuEingabe(c));
function liesBetrag(s: string): number | null {
  const t = s.trim().replace(/^[−–]/, '-');
  if (t === '') return 0;
  if (t.startsWith('-')) {
    const c = parseEuroEingabe(t.slice(1));
    return c === null ? null : -c;
  }
  return parseEuroEingabe(t);
}

const zuEntwurf = (a: PersonAngaben): Entwurf => ({
  gdb: a.gdb ? String(a.gdb) : '',
  hbl: a.merkzeichenHBl,
  g: a.merkzeichenG,
  ag: a.merkzeichenAG,
  pflegegrad: String(a.pflegtPflegegrad),
  alleinerziehend: a.alleinerziehendMonate ? String(a.alleinerziehendMonate) : '',
  krankengeld: a.krankengeldAnspruch,
  unterhaltEinkuenfte: a.unterhaltEmpfaengerEinkuenfteCent ? centZuEingabe(a.unterhaltEmpfaengerEinkuenfteCent) : '',
  weitere: a.weitereEinkuenfteCent ? zeigeBetrag(a.weitereEinkuenfteCent) : '',
});

const ganzzahl = (s: string): number | null => (s.trim() === '' ? 0 : /^\d{1,3}$/.test(s.trim()) ? Number(s.trim()) : null);

export default function AngabenSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const [person, setPerson] = useState<PersonId>('A');
  const [alle, setAlle] = useState<PersonAngaben[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const geladen = useRef('');
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const laden = useCallback(async () => {
    try {
      const l = await ladeAngaben(umgebung.db, jahr);
      setAlle(l);
      const e = zuEntwurf(angabenOderLeer(l, person, jahr));
      geladen.current = JSON.stringify(e);
      setEntwurf(e);
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, jahr, person]);
  useEffect(() => {
    laden();
  }, [laden]);

  if (!haushalt || !entwurf) return null;
  const alt = angabenOderLeer(alle, person, jahr);
  const setze = (x: Partial<Entwurf>) => setEntwurf({ ...entwurf, ...x });

  const personWechseln = async (p: PersonId) => {
    if (JSON.stringify(entwurf) !== geladen.current && !(await bestaetige('Änderungen verwerfen?', 'Die Angaben für diese Person sind noch nicht gespeichert.', 'Verwerfen'))) return;
    setMeldung(null);
    setPerson(p);
  };

  const speichern = async () => {
    setMeldung(null);
    const gdb = ganzzahl(entwurf.gdb);
    const pg = ganzzahl(entwurf.pflegegrad);
    const ae = ganzzahl(entwurf.alleinerziehend);
    const ue = entwurf.unterhaltEinkuenfte.trim() === '' ? 0 : parseEuroEingabe(entwurf.unterhaltEinkuenfte);
    if (gdb === null) return setMeldung({ text: 'Grad der Behinderung: eine Zahl (0 oder 20 bis 100).', art: 'fehler' });
    if (pg === null) return setMeldung({ text: 'Pflegegrad: eine Zahl von 0 bis 5.', art: 'fehler' });
    if (ae === null) return setMeldung({ text: 'Monate alleinerziehend: eine Zahl von 0 bis 12.', art: 'fehler' });
    const we = liesBetrag(entwurf.weitere);
    if (we === null) return setMeldung({ text: 'Bitte die weiteren Einkünfte prüfen (z. B. 2.400,00 oder -500,00).', art: 'fehler' });
    if (ue === null) return setMeldung({ text: 'Bitte die Einkünfte der unterstützten Person prüfen (z. B. 1.200,00).', art: 'fehler' });
    const a: PersonAngaben = {
      ...alt,
      gdb,
      merkzeichenHBl: entwurf.hbl,
      merkzeichenG: entwurf.g,
      merkzeichenAG: entwurf.ag,
      pflegtPflegegrad: pg,
      alleinerziehendMonate: ae,
      krankengeldAnspruch: entwurf.krankengeld,
      unterhaltEmpfaengerEinkuenfteCent: ue,
      weitereEinkuenfteCent: we,
    };
    setSpeichert(true);
    try {
      await speichereAngaben(umgebung, a);
      await laden();
      datenGeaendert();
      setMeldung({ text: 'Angaben gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const gdbZahl = ganzzahl(entwurf.gdb) ?? 0;
  const pb = behindertenPauschbetrag(jahr, { gdb: gdbZahl, merkzeichenHBl: entwurf.hbl });
  const ppb = pflegePauschbetrag(jahr, ganzzahl(entwurf.pflegegrad) ?? 0);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Persönliche Angaben {jahr}</T>
        {haushalt.personen.length > 1 ? (
          <Segment label="Person" optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: p.name }))} wert={person} onChange={personWechseln} />
        ) : null}
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        <Karte>
          <T art="ueberschrift">Behinderung (§ 33b EStG)</T>
          <Feld label="Grad der Behinderung (GdB)" value={entwurf.gdb} onChangeText={(v) => setze({ gdb: v })} keyboardType="number-pad" placeholder="0" hinweis="Laut Bescheid oder Schwerbehindertenausweis." />
          <Schalter titel="Merkzeichen H, Bl oder TBl" wert={entwurf.hbl} onChange={(v) => setze({ hbl: v })} />
          <Schalter titel="Merkzeichen G" wert={entwurf.g} onChange={(v) => setze({ g: v })} hinweis="Mit GdB ab 70: Fahrtkostenpauschale." />
          <Schalter titel="Merkzeichen aG" wert={entwurf.ag} onChange={(v) => setze({ ag: v })} />
          <T art="klein">Pauschbetrag: {formatEuro(pb)}</T>
        </Karte>
        <Karte>
          <T art="ueberschrift">Pflege eines Angehörigen (§ 33b Abs. 6)</T>
          <Feld
            label="Pflegegrad der gepflegten Person"
            value={entwurf.pflegegrad}
            onChangeText={(v) => setze({ pflegegrad: v })}
            keyboardType="number-pad"
            hinweis="Nur bei unentgeltlicher Pflege in deiner oder ihrer Wohnung. 0 = keine Pflege."
          />
          <T art="klein">Pflege-Pauschbetrag: {formatEuro(ppb)}</T>
        </Karte>
        <Karte>
          <T art="ueberschrift">Alleinerziehend (§ 24b EStG)</T>
          <Feld
            label="Monate alleinerziehend"
            value={entwurf.alleinerziehend}
            onChangeText={(v) => setze({ alleinerziehend: v })}
            keyboardType="number-pad"
            placeholder="0"
            hinweis="Monate, in denen ein Kind mit Kindergeld in deiner Wohnung gemeldet war und kein anderer Erwachsener im Haushalt lebte."
          />
        </Karte>
        <Karte>
          <T art="ueberschrift">Krankenversicherung</T>
          <Schalter
            titel="Anspruch auf Krankengeld"
            wert={entwurf.krankengeld}
            onChange={(v) => setze({ krankengeld: v })}
            hinweis="Bei Arbeitnehmern in der gesetzlichen Kasse fast immer ja. Dann zählen die KV-Beiträge nur zu 96 % (§ 10 Abs. 1 Nr. 3 Buchst. a Satz 4 EStG)."
          />
        </Karte>
        <Karte>
          <T art="ueberschrift">Unterhalt an Angehörige (§ 33a Abs. 1)</T>
          <Feld
            label="Eigene Einkünfte und Bezüge der unterstützten Person"
            value={entwurf.unterhaltEinkuenfte}
            onChangeText={(v) => setze({ unterhaltEinkuenfte: v })}
            keyboardType="decimal-pad"
            placeholder="0,00"
            hinweis={`Nur wenn du unter Privat Unterhalt nach § 33a eingetragen hast. Über ${formatEuro(berechnungswerte(jahr).unterhalt33a.wert.anrechnungsfreiCent)} mindern sie den Höchstbetrag.`}
          />
        </Karte>
        <Karte>
          <T art="ueberschrift">Weitere Einkünfte (geschätzt)</T>
          <Feld
            label="Weitere Einkünfte im Jahr"
            value={entwurf.weitere}
            onChangeText={(v) => setze({ weitere: v })}
            keyboardType="numbers-and-punctuation"
            placeholder="0,00"
            hinweis="Einkünfte, die die App nicht erfasst, z. B. steuerpflichtiger Teil einer Rente. Sie wirken auf Steuersatz und Erstattung. Verlust mit Minus."
          />
        </Karte>
        <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
