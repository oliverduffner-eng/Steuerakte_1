/**
 * Haushalt und Personen erfassen (erster Start und Einstellungen).
 */
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { HaushaltFehler } from '../domain/haushalt';
import { BUNDESLAENDER, type Bundesland, type Haushalt, type Person, type PersonId } from '../domain/typen';
import { Feld, Schalter, Segment, T } from './komponenten';
import { TIPPFLAECHE, useFarben } from './theme';

export interface HaushaltEntwurf {
  anzahl: '1' | '2';
  veranlagung: 'einzel' | 'zusammen';
  bundesland: Bundesland | '';
  personen: Record<PersonId, { name: string; geburtsjahr: string; kirche: boolean }>;
}

export function entwurfAus(h: Haushalt | null): HaushaltEntwurf {
  const leer = { name: '', geburtsjahr: '', kirche: false };
  const p = (id: PersonId) => {
    const x = h?.personen.find((q) => q.id === id);
    return x ? { name: x.name, geburtsjahr: x.geburtsjahr ? String(x.geburtsjahr) : '', kirche: x.kirchensteuerpflichtig } : leer;
  };
  return {
    anzahl: h && h.personen.length === 2 ? '2' : '1',
    veranlagung: h?.veranlagung ?? 'einzel',
    bundesland: h?.bundesland ?? '',
    personen: { A: p('A'), B: p('B') },
  };
}

/** Wandelt den Entwurf in einen Haushalt. Ungültige Geburtsjahre werden zur Prüfung als NaN übergeben. */
export function haushaltAus(e: HaushaltEntwurf): Haushalt {
  const ids: PersonId[] = e.anzahl === '2' ? ['A', 'B'] : ['A'];
  const personen: Person[] = ids.map((id) => {
    const x = e.personen[id];
    const gj = x.geburtsjahr.trim();
    return {
      id,
      name: x.name.trim(),
      geburtsjahr: gj === '' ? undefined : /^\d{4}$/.test(gj) ? Number(gj) : NaN,
      kirchensteuerpflichtig: x.kirche,
    };
  });
  return {
    veranlagung: e.anzahl === '2' ? e.veranlagung : 'einzel',
    bundesland: e.bundesland as Bundesland,
    personen,
  };
}

export function HaushaltFormular({
  entwurf,
  setEntwurf,
  fehler,
}: {
  entwurf: HaushaltEntwurf;
  setEntwurf: (e: HaushaltEntwurf) => void;
  fehler: HaushaltFehler;
}) {
  const f = useFarben();
  const [landOffen, setLandOffen] = useState(entwurf.bundesland === '');
  const setPerson = (id: PersonId, teil: Partial<HaushaltEntwurf['personen']['A']>) =>
    setEntwurf({ ...entwurf, personen: { ...entwurf.personen, [id]: { ...entwurf.personen[id], ...teil } } });
  const ids: PersonId[] = entwurf.anzahl === '2' ? ['A', 'B'] : ['A'];
  const land = BUNDESLAENDER.find((b) => b.id === entwurf.bundesland);

  return (
    <View style={{ gap: 18 }}>
      <Segment
        label="Wer gehört zur Akte?"
        optionen={[
          { wert: '1', titel: 'Nur ich' },
          { wert: '2', titel: 'Wir zwei (Ehe/Lebenspartner)' },
        ]}
        wert={entwurf.anzahl}
        onChange={(a) => setEntwurf({ ...entwurf, anzahl: a, veranlagung: a === '2' ? 'zusammen' : 'einzel' })}
      />
      {entwurf.anzahl === '2' ? (
        <View style={{ gap: 4 }}>
          <Segment
            label="Veranlagung"
            optionen={[
              { wert: 'zusammen', titel: 'Zusammen' },
              { wert: 'einzel', titel: 'Einzeln' },
            ]}
            wert={entwurf.veranlagung}
            onChange={(v) => setEntwurf({ ...entwurf, veranlagung: v })}
          />
          <T art="klein">
            Die meisten Ehepaare wählen die Zusammenveranlagung. Später kannst du beide Formen vergleichen lassen.
          </T>
        </View>
      ) : null}
      {fehler.allgemein ? <T art="klein" farbe={f.seal}>{fehler.allgemein}</T> : null}

      {ids.map((id) => (
        <View key={id} style={{ gap: 10 }}>
          <T art="ueberschrift">{ids.length > 1 ? `Person ${id}` : 'Du'}</T>
          <Feld
            label="Name oder Kürzel"
            value={entwurf.personen[id].name}
            onChangeText={(t) => setPerson(id, { name: t })}
            maxLength={40}
            fehler={fehler.name?.[id]}
            autoCapitalize="words"
          />
          <Feld
            label="Geburtsjahr (freiwillig)"
            value={entwurf.personen[id].geburtsjahr}
            onChangeText={(t) => setPerson(id, { geburtsjahr: t })}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="JJJJ"
            fehler={fehler.geburtsjahr?.[id]}
            hinweis="Wird später für Altersgrenzen gebraucht."
          />
          <Schalter
            titel="Kirchensteuerpflichtig"
            wert={entwurf.personen[id].kirche}
            onChange={(w) => setPerson(id, { kirche: w })}
          />
        </View>
      ))}

      <View style={{ gap: 6 }}>
        <T art="textFett">Bundesland (Wohnsitz)</T>
        <Pressable
          onPress={() => setLandOffen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel={`Bundesland: ${land?.name ?? 'nicht gewählt'}`}
          accessibilityState={{ expanded: landOffen }}
          style={{
            minHeight: TIPPFLAECHE,
            borderWidth: 1,
            borderRadius: 10,
            padding: 12,
            borderColor: fehler.bundesland ? f.seal : f.hairline,
            backgroundColor: f.paperRaised,
          }}
        >
          <T>{land?.name ?? 'Bitte wählen …'}</T>
        </Pressable>
        {fehler.bundesland ? <T art="klein" farbe={f.seal}>{fehler.bundesland}</T> : null}
        <T art="klein">Bestimmt später den Kirchensteuersatz und die Feiertage.</T>
        {landOffen ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {BUNDESLAENDER.map((b) => {
              const aktiv = b.id === entwurf.bundesland;
              return (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    setEntwurf({ ...entwurf, bundesland: b.id });
                    setLandOffen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: aktiv, checked: aktiv }}
                  accessibilityLabel={b.name}
                  style={{
                    minHeight: TIPPFLAECHE,
                    paddingHorizontal: 12,
                    justifyContent: 'center',
                    borderWidth: 1.5,
                    borderRadius: 10,
                    borderColor: aktiv ? f.ink : f.hairline,
                    backgroundColor: aktiv ? f.ink : f.paperRaised,
                  }}
                >
                  <T farbe={aktiv ? f.paper : f.ink}>{b.name}</T>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}
