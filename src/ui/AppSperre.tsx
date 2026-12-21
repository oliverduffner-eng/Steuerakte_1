/**
 * App-Sperre (SPEC Funktion I): Ist sie eingeschaltet, ist die Akte beim Start und nach jeder
 * Rückkehr aus dem Hintergrund gesperrt, bis Face ID, Touch ID oder der Gerätecode bestätigt.
 * Die Sperre liegt als Vollbild-Modal über allem (auch über offenen Formularen); diese bleiben
 * darunter erhalten, es geht nichts verloren.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, View } from 'react-native';
import { useApp } from './AppZustand';
import { Knopf, Meldung, T } from './komponenten';
import { useFarben } from './theme';

/** Prüft, ob das Gerät eine Sperre (biometrisch oder Code) eingerichtet hat. */
export async function geraeteSperreVorhanden(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const stufe = await LocalAuthentication.getEnrolledLevelAsync();
  return stufe !== LocalAuthentication.SecurityLevel.NONE;
}

export async function authentifizieren(grund: string): Promise<{ ok: boolean; fehler?: string }> {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: grund, cancelLabel: 'Abbrechen', disableDeviceFallback: false });
  if (r.success) return { ok: true };
  if (r.error === 'user_cancel' || r.error === 'system_cancel' || r.error === 'app_cancel') return { ok: false };
  return { ok: false, fehler: `Entsperren nicht möglich (${r.error}).` };
}

export function AppSperre({ children }: { children: React.ReactNode }) {
  const f = useFarben();
  const { einstellungen } = useApp();
  const aktiv = einstellungen.appSperre && Platform.OS !== 'web';
  const [gesperrt, setGesperrt] = useState(aktiv);
  const [meldung, setMeldung] = useState<string | null>(null);
  const laeuft = useRef(false);

  // Sperre ausgeschaltet → sofort frei
  useEffect(() => {
    if (!aktiv) setGesperrt(false);
  }, [aktiv]);

  // Nur „background“ sperrt; die Face-ID-Abfrage selbst macht die App kurz „inactive“.
  useEffect(() => {
    const abo = AppState.addEventListener('change', (z) => {
      if (z === 'background' && aktiv) setGesperrt(true);
    });
    return () => abo.remove();
  }, [aktiv]);

  const entsperren = useCallback(async () => {
    if (laeuft.current) return;
    laeuft.current = true;
    setMeldung(null);
    try {
      if (!(await geraeteSperreVorhanden())) {
        // Ohne Gerätesperre kann niemand bestätigen; nicht aussperren (sonst wären die Daten unerreichbar).
        setGesperrt(false);
        setMeldung(null);
        return;
      }
      const r = await authentifizieren('Steuerakte entsperren');
      if (r.ok) setGesperrt(false);
      else if (r.fehler) setMeldung(r.fehler);
    } catch (e) {
      setMeldung(`Entsperren nicht möglich: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      laeuft.current = false;
    }
  }, []);

  // Beim Sperren und bei jeder Rückkehr in den Vordergrund automatisch fragen
  useEffect(() => {
    if (!gesperrt) return;
    if (AppState.currentState === 'active') void entsperren();
    const abo = AppState.addEventListener('change', (z) => {
      if (z === 'active') void entsperren();
    });
    return () => abo.remove();
  }, [gesperrt, entsperren]);

  return (
    <>
      {children}
      <Modal visible={gesperrt} animationType="none" presentationStyle="fullScreen" onRequestClose={() => undefined}>
        <View style={{ flex: 1, backgroundColor: f.paper, padding: 24, justifyContent: 'center', gap: 16 }}>
          <T art="titel" accessibilityRole="header">
            Steuerakte gesperrt
          </T>
          <T>Zum Öffnen mit Face ID, Touch ID oder dem Gerätecode bestätigen.</T>
          {meldung ? <Meldung text={meldung} /> : null}
          <Knopf titel="Entsperren" symbol="unlock" onPress={() => void entsperren()} />
        </View>
      </Modal>
    </>
  );
}
