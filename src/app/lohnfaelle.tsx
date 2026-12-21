/** Besondere Lohnfälle (SPEC 5.1): Abfindung, mehrjähriger Lohn, Lohn ohne Steuerabzug, Lohnersatzleistungen. */
import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { centZuEingabe, formatEuro, parseEuroEingabe } from '../domain/geld';
import type { BesondererLohnfall, LohnfallArt, PersonId } from '../domain/typen';
import { ladeLohnfaelle, LOHNFALL_ARTEN, loescheLohnfall, speichereLohnfall } from '../db/modulV';
import { useApp } from '../ui/AppZustand';
import { fehlerText } from '../ui/daten';
import { bestaetige } from '../ui/loeschFrage';
import { Feld, Karte, Knopf, Meldung, Segment, T } from '../ui/komponenten';
import { TIPPFLAECHE, useFarben } from '../ui/theme';

interface Entwurf {
  id?: string;
  person: PersonId;
  art: LohnfallArt | null;
  betrag: string;
  beschreibung: string;
}

export default function LohnfaelleSeite() {
  const f = useFarben();
  const { umgebung, haushalt, jahr, datenGeaendert } = useApp();
  const [liste, setListe] = useState<BesondererLohnfall[]>([]);
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);
  const [speichert, setSpeichert] = useState(false);

  const laden = useCallback(async () => {
    try {
      setListe(await ladeLohnfaelle(umgebung.db, jahr));
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  }, [umgebung.db, jahr]);
  useEffect(() => {
    laden();
  }, [laden]);

  if (!haushalt) return null;
  const paar = haushalt.personen.length > 1;
  const titel = (a: LohnfallArt) => LOHNFALL_ARTEN.find((x) => x.id === a)?.titel ?? a;
  const name = (p: PersonId) => haushalt.personen.find((x) => x.id === p)?.name ?? p;

  const speichern = async () => {
    if (!entwurf) return;
    if (!entwurf.art) return setMeldung({ text: 'Bitte eine Art wählen.', art: 'fehler' });
    const c = parseEuroEingabe(entwurf.betrag);
    if (c === null || c <= 0) return setMeldung({ text: 'Bitte einen Betrag größer als 0 eingeben (z. B. 1.250,00).', art: 'fehler' });
    setSpeichert(true);
    try {
      await speichereLohnfall(umgebung, { id: entwurf.id, person: entwurf.person, jahr, art: entwurf.art, betragCent: c, beschreibung: entwurf.beschreibung });
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Gespeichert.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    } finally {
      setSpeichert(false);
    }
  };

  const loeschen = async () => {
    if (!entwurf?.id || !entwurf.art) return;
    if (!(await bestaetige('Eintrag löschen?', `${titel(entwurf.art)} wird gelöscht.`, 'Löschen'))) return;
    try {
      await loescheLohnfall(umgebung, entwurf.id);
      await laden();
      datenGeaendert();
      setEntwurf(null);
      setMeldung({ text: 'Gelöscht.', art: 'info' });
    } catch (e) {
      setMeldung({ text: fehlerText(e), art: 'fehler' });
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: f.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <T art="titel">Besondere Lohnfälle {jahr}</T>
        <T art="klein">
          Was nicht oder nicht vollständig in der Lohnsteuerbescheinigung steht. Lohnersatzleistungen wie Elterngeld sind steuerfrei, erhöhen aber den Steuersatz
          (Progressionsvorbehalt, § 32b EStG).
        </T>
        {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
        {entwurf ? (
          <Karte>
            <T art="ueberschrift">{entwurf.id ? 'Bearbeiten' : 'Neuer Lohnfall'}</T>
            {paar ? <Segment label="Person" optionen={haushalt.personen.map((p) => ({ wert: p.id, titel: p.name }))} wert={entwurf.person} onChange={(p) => setEntwurf({ ...entwurf, person: p })} /> : null}
            <T art="textFett">Art</T>
            <View accessibilityRole="radiogroup" style={{ gap: 6 }}>
              {LOHNFALL_ARTEN.map((a) => {
                const aktiv = entwurf.art === a.id;
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => setEntwurf({ ...entwurf, art: a.id })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: aktiv, selected: aktiv }}
                    accessibilityLabel={a.titel}
                    accessibilityHint={a.hinweis}
                    style={{ minHeight: TIPPFLAECHE, padding: 10, borderRadius: 8, borderWidth: aktiv ? 2 : 1, borderColor: aktiv ? f.ink : f.hairline, backgroundColor: f.paperRaised }}
                  >
                    <T art="textFett">{a.titel}</T>
                    {aktiv ? <T art="klein">{a.hinweis}</T> : null}
                  </Pressable>
                );
              })}
            </View>
            <Feld label="Betrag" value={entwurf.betrag} onChangeText={(v) => setEntwurf({ ...entwurf, betrag: v })} keyboardType="decimal-pad" placeholder="0,00" />
            <Feld label="Notiz (optional)" value={entwurf.beschreibung} onChangeText={(v) => setEntwurf({ ...entwurf, beschreibung: v })} placeholder="z. B. Bescheid vom …" />
            <Knopf titel="Speichern" symbol="check" onPress={speichern} beschaeftigt={speichert} />
            <Knopf titel="Abbrechen" art="leise" onPress={() => setEntwurf(null)} />
            {entwurf.id ? <Knopf titel="Löschen" art="gefahr" symbol="trash-2" onPress={loeschen} /> : null}
          </Karte>
        ) : (
          <>
            {liste.length === 0 ? <T>Keine besonderen Lohnfälle für {jahr}.</T> : null}
            {liste.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => {
                  setMeldung(null);
                  setEntwurf({ id: l.id, person: l.person, art: l.art, betrag: centZuEingabe(l.betragCent), beschreibung: l.beschreibung });
                }}
                accessibilityRole="button"
                accessibilityLabel={`${titel(l.art)}, ${formatEuro(l.betragCent)}. Bearbeiten`}
                style={{ minHeight: TIPPFLAECHE }}
              >
                <Karte>
                  <T art="textFett">{titel(l.art)}</T>
                  <T art="klein">
                    {paar ? `${name(l.person)} · ` : ''}
                    {formatEuro(l.betragCent)}
                    {l.beschreibung ? ` · ${l.beschreibung}` : ''}
                  </T>
                </Karte>
              </Pressable>
            ))}
            <View>
              <Knopf
                titel="Lohnfall hinzufügen"
                symbol="plus"
                onPress={() => {
                  setMeldung(null);
                  setEntwurf({ person: 'A', art: null, betrag: '', beschreibung: '' });
                }}
              />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
