/**
 * Sperrbildschirm der App-Sperre (siehe src/ui/AppSperre.tsx). Fragt beim Öffnen und nach jeder
 * Rückkehr aus dem Hintergrund einmal nach Face ID, Touch ID oder Gerätecode. Zurück-Taste und
 * Wischgeste sind gesperrt. Ohne eingerichtete Gerätesperre wird nicht ausgesperrt.
 */
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { authentifizieren, geraeteSperreVorhanden, sperreGeschlossen } from '../ui/AppSperre';
import { Knopf, Meldung, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

export default function Gesperrt() {
  const f = useFarben();
  const [meldung, setMeldung] = useState<string | null>(null);
  const laeuft = useRef(false);
  const frei = useRef(false);

  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => {
      b.remove();
      sperreGeschlossen();
    };
  }, []);

  const entsperren = useCallback(async () => {
    if (laeuft.current || frei.current) return;
    laeuft.current = true;
    setMeldung(null);
    try {
      let ok = !(await geraeteSperreVorhanden()); // ohne Gerätesperre nicht aussperren
      if (!ok) {
        const r = await authentifizieren('Steuerakte entsperren');
        ok = r.ok;
        if (r.fehler) setMeldung(r.fehler);
      }
      if (ok) {
        frei.current = true;
        sperreGeschlossen();
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }
    } catch (e) {
      setMeldung(`Entsperren nicht möglich: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      laeuft.current = false;
    }
  }, []);

  // Einmal beim Öffnen fragen, danach nur bei Rückkehr aus dem Hintergrund (nicht nach „inactive“,
  // das die Abfrage selbst auslöst; sonst käme nach „Abbrechen“ sofort die nächste Abfrage).
  useEffect(() => {
    if (AppState.currentState === 'active') void entsperren();
    let vorher = AppState.currentState;
    const abo = AppState.addEventListener('change', (z) => {
      if (z === 'active' && vorher === 'background') void entsperren();
      vorher = z;
    });
    return () => abo.remove();
  }, [entsperren]);

  return (
    <View style={{ flex: 1, backgroundColor: f.paper, padding: 24, justifyContent: 'center', gap: 16 }}>
      <T art="titel" accessibilityRole="header">
        Steuerakte gesperrt
      </T>
      <T>Zum Öffnen mit Face ID, Touch ID oder dem Gerätecode bestätigen.</T>
      {meldung ? <Meldung text={meldung} /> : null}
      <Knopf titel="Entsperren" symbol="unlock" onPress={() => void entsperren()} />
    </View>
  );
}
