/** Kinder (SPEC 5.4): für Kinderfreibetrag/Kindergeld, Kinderbetreuung, Schulgeld, Riester-Kinderzulage. */
import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { formatDeutschesDatum, parseDeutschesDatum } from '../domain/datum';
import { kindergeldMonateVorschlag } from '../domain/kinder';
import type { Kind, Zuordnung } from '../domain/typen';
import { ladeKinder, loescheKind, speichereKind } from '../db/modulV';
import { useApp } from '../ui/AppZustand';
import { fehlerText, useSteuerdaten } from '../ui/daten';
import { ergebnisTitel, useSteuerErgebnis } from '../ui/SteuerKarte';
import { formatEuro } from '../domain/geld';
import { berechnungswerte } from '../domain/jahreswerte';
import { bestaetige } from '../ui/loeschFrage';
import { DatumFeld } from '../ui/DatumFeld';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

interface Entwurf {
  id?: string;
  name: string;
  geburtsdatum: string;
  zuordnung: Zuordnung;
  monate: string;
  monateAlle: Record<number, number>;
  /** Monate sind ein Vorschlag aus dem Geburtsdatum, noch nicht gespeichert */
  vorschlag?: boolean;
}

export default function KinderSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const { daten, fehler: steuerLadeFehler } = useSteuerdaten();
  const { ergebnisse, fehler: steuerFehler } = useSteuerErgebnis(daten, haushalt, jahr);
  const [kinder, setKinder] = useState<Kind[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const laden = useCallback(async () => {
    try {
      setKinder(await ladeKinder(umgebung.db));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db]);
  useEffect(() => {
    laden();
  }, [laden]);

  if (!haushalt) return null;
  const paar = haushalt.personen.length > 1;
  const zuordnungen: { wert: Zuordnung; titel: string }[] = paar
    ? [{ wert: 'gemeinsam', titel: 'Gemeinsam' }, ...haushalt.personen.map((p) => ({ wert: p.id as Zuordnung, titel: `nur ${p.name}` }))]
    : [];

  const neu = () => {
    setMeldung(null);
    setEntwurf({ name: '', geburtsdatum: '', zuordnung: paar ? 'gemeinsam' : 'A', monate: '', monateAlle: {} });
  };
  const bearbeiten = (k: Kind) => {
    setMeldung(null);
    setEntwurf({
      id: k.id,
      name: k.name,
      geburtsdatum: formatDeutschesDatum(k.geburtsdatum),
      zuordnung: k.zuordnung,
      monate: String(k.kindergeldMonate[jahr] ?? kindergeldMonateVorschlag(k.geburtsdatum, jahr)),
      vorschlag: k.kindergeldMonate[jahr] === undefined,
      monateAlle: k.kindergeldMonate,
    });
  };

  const speichern = async () => {
    if (!entwurf) return;
    const geb = parseDeutschesDatum(entwurf.geburtsdatum);
    if (!geb) return setMeldung({ text: 'Bitte das Geburtsdatum als TT.MM.JJJJ eingeben.', art: 'fehler' });
    const eingabe = entwurf.monate.trim() === '' ? String(kindergeldMonateVorschlag(geb, jahr)) : entwurf.monate.trim();
    const m = Number(eingabe);
    if (!/^\d{1,2}$/.test(eingabe) || m > 12) return setMeldung({ text: 'Monate mit Kindergeld: eine Zahl von 0 bis 12.', art: 'fehler' });
    setSpeichert(true);
    try {
      await speichereKind(umgebung, {
        id: entwurf.id,
        name: entwurf.name,
        geburtsdatum: geb,
        zuordnung: entwurf.zuordnung,
        kindergeldMonate: { ...entwurf.monateAlle, [jahr]: m },
      });
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Kind gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const loeschen = async () => {
    if (!entwurf?.id) return;
    if (!(await bestaetige('Kind löschen?', `${entwurf.name} wird mit allen Jahresangaben gelöscht.`, 'Löschen'))) return;
    try {
      await loescheKind(umgebung, entwurf.id);
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Kind gelöscht.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Kinder</T>
        <T art="klein">
          Für Kindergeld bzw. Kinderfreibetrag (die App wählt das Günstigere), Kinderbetreuungskosten und Schulgeld. Eintragen, für wie viele Monate in {jahr}{' '}
          Anspruch auf Kindergeld bestand.
        </T>
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {entwurf ? (
          <Karte>
            <T art="ueberschrift">{entwurf.id ? 'Kind bearbeiten' : 'Neues Kind'}</T>
            <Feld label="Name" value={entwurf.name} onChangeText={(v) => setEntwurf({ ...entwurf, name: v })} placeholder="z. B. Vorname" />
            <DatumFeld label="Geburtsdatum" value={entwurf.geburtsdatum} onChange={(v) => setEntwurf({ ...entwurf, geburtsdatum: v })} />
            {paar ? <Segment label="Kind von" optionen={zuordnungen} wert={entwurf.zuordnung} onChange={(z) => setEntwurf({ ...entwurf, zuordnung: z })} /> : null}
            <Feld
              label={`Monate mit Kindergeld in ${jahr}`}
              value={entwurf.monate}
              onChangeText={(v) => setEntwurf({ ...entwurf, monate: v })}
              keyboardType="number-pad"
              placeholder="leer = aus dem Geburtsdatum"
              hinweis={`${entwurf.vorschlag ? 'Vorschlag aus dem Geburtsdatum, bitte prüfen und speichern. ' : ''}Im Geburtsjahr ab dem Geburtsmonat; über 18 nur in Ausbildung (§ 32 Abs. 4 EStG).`}
            />
            {entwurf.zuordnung !== 'gemeinsam' ? (
              <T art="klein">Der andere Elternteil gehört nicht zu diesem Haushalt: Die App rechnet mit dem halben Kinderfreibetrag und dem halben Kindergeld.</T>
            ) : null}
            <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
            <Knopf titel="Abbrechen" art="leise" onPress={() => setEntwurf(null)} />
            {entwurf.id ? <Knopf titel="Löschen" art="gefahr" symbol="trash-2" onPress={loeschen} /> : null}
          </Karte>
        ) : (
          <>
            {kinder.length === 0 ? <T>Noch keine Kinder angelegt.</T> : null}
            {kinder.map((k) => (
              <Pressable
                key={k.id}
                onPress={() => bearbeiten(k)}
                accessibilityRole="button"
                accessibilityLabel={`${k.name}, geboren ${formatDeutschesDatum(k.geburtsdatum)}, ${k.kindergeldMonate[jahr] ?? 'keine Angabe zu'} Monate Kindergeld. Bearbeiten`}
                style={{ minHeight: TIPPFLAECHE }}
              >
                <Karte>
                  <T art="textFett">{k.name}</T>
                  <T art="klein">
                    geboren {formatDeutschesDatum(k.geburtsdatum)} · {k.kindergeldMonate[jahr] === undefined ? `Monate für ${jahr} fehlen` : `${k.kindergeldMonate[jahr]} Monate Kindergeld ${jahr}`}
                    {paar ? ` · ${k.zuordnung === 'gemeinsam' ? 'gemeinsam' : `nur ${haushalt.personen.find((p) => p.id === k.zuordnung)?.name ?? k.zuordnung}`}` : ''}
                  </T>
                </Karte>
              </Pressable>
            ))}
            <View style={{ gap: 6 }}>
              <Knopf titel={kinder.length ? 'Weiteres Kind hinzufügen' : 'Kind hinzufügen'} symbol="plus" onPress={neu} />
              <T art="klein">Du kannst beliebig viele Kinder anlegen; jedes wird einzeln geprüft.</T>
            </View>
            {steuerLadeFehler ? <Meldung text={steuerLadeFehler} /> : null}
            {steuerFehler ? <Meldung text={steuerFehler} /> : null}
            {ergebnisse.some((r) => r.kinder.length) ? (
              <Karte>
                <T art="ueberschrift" accessibilityRole="header">
                  Kindergeld oder Kinderfreibetrag? ({jahr})
                </T>
                <T art="klein">
                  Das Finanzamt prüft für jedes Kind, beginnend mit dem ältesten, was günstiger ist (§ 31 EStG): Spart der Kinderfreibetrag
                  samt Freibetrag für Betreuung, Erziehung und Ausbildung mehr Einkommensteuer als das Kindergeld, werden die Freibeträge
                  abgezogen und das Kindergeld wird der Steuer wieder hinzugerechnet. Sonst bleibt es beim Kindergeld.
                  {' '}Freibeträge {jahr} je Kind (beide Eltern zusammen): {formatEuro(2 * (berechnungswerte(jahr).kinderfreibetrag.wert.saechlichCent + berechnungswerte(jahr).kinderfreibetrag.wert.beaCent))}.
                </T>
                {ergebnisse.map((r) =>
                  r.kinder.length ? (
                    <View key={r.personen.join('')} style={{ gap: 6 }}>
                      {ergebnisTitel(r, haushalt) ? <T art="textFett">{ergebnisTitel(r, haushalt)}</T> : null}
                      {r.kinder.map((k) => (
                        <View key={k.kindId} style={{ gap: 2 }} accessible accessibilityLabel={`${k.kind}: Freibeträge ${formatEuro(k.freibetraegeCent)} sparen ${formatEuro(k.ersparnisCent)} Einkommensteuer, Kindergeld ${formatEuro(k.kindergeldCent)}. ${k.freibetragGuenstiger ? 'Freibeträge günstiger' : 'Kindergeld günstiger'}`}>
                          <T art="textFett">{k.kind}</T>
                          <T art="zahl">Freibeträge {formatEuro(k.freibetraegeCent)} → Steuerersparnis {formatEuro(k.ersparnisCent)}</T>
                          <T art="zahl">Kindergeld {formatEuro(k.kindergeldCent)}</T>
                          <T art="textFett" farbe={k.freibetragGuenstiger ? f.forest : undefined}>
                            {k.freibetragGuenstiger
                              ? `→ Freibeträge günstiger, Vorteil ${formatEuro(k.ersparnisCent - k.kindergeldCent)}`
                              : `→ Kindergeld günstiger (um ${formatEuro(k.kindergeldCent - k.ersparnisCent)})`}
                          </T>
                        </View>
                      ))}
                    </View>
                  ) : null,
                )}
                <T art="klein">Schätzung mit den erfassten Einkünften; Soli und Kirchensteuer rechnen immer mit den Freibeträgen (§ 51a EStG).</T>
              </Karte>
            ) : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
