/**
 * App-Sperre (SPEC Funktion I): Ist sie eingeschaltet, ist die Akte beim Start und nach jeder
 * Rückkehr aus dem Hintergrund gesperrt, bis Face ID, Touch ID oder der Gerätecode bestätigt.
 * Der Sperrbildschirm ist eine eigene Seite (/gesperrt) als Vollbild-Modal. So liegt er auch über
 * einem offenen Eintrag-Formular (selbst ein natives Modal); das Formular bleibt darunter erhalten.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import { router, useRootNavigationState } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { useApp } from './AppZustand';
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

/** Ist der Sperrbildschirm gerade offen? (eine Sperre zur Zeit) */
let sperreOffen = false;
export function sperreGeschlossen() {
  sperreOffen = false;
}

function zeigeSperre() {
  if (sperreOffen) return;
  sperreOffen = true;
  router.push('/gesperrt');
}

export function AppSperre({ children }: { children: React.ReactNode }) {
  const f = useFarben();
  const { einstellungen } = useApp();
  const aktiv = einstellungen.appSperre && Platform.OS !== 'web';
  const bereit = !!useRootNavigationState()?.key;
  // Beim Start den Inhalt verdecken, bis der Sperrbildschirm liegt (kein kurzes Aufblitzen der Daten).
  const [verdeckt, setVerdeckt] = useState(aktiv);
  const startErledigt = useRef(false);

  useEffect(() => {
    if (!bereit || startErledigt.current) return;
    startErledigt.current = true;
    if (!aktiv) {
      setVerdeckt(false);
      return;
    }
    zeigeSperre();
    // Verdeckung erst entfernen, wenn der Sperrbildschirm sicher liegt
    setTimeout(() => setVerdeckt(false), 400);
  }, [bereit, aktiv]);

  // Nur „background“ sperrt; die Face-ID-Abfrage selbst macht die App kurz „inactive“.
  useEffect(() => {
    if (!aktiv) return;
    const abo = AppState.addEventListener('change', (z) => {
      if (z === 'background') zeigeSperre();
    });
    return () => abo.remove();
  }, [aktiv]);

  return (
    <>
      {children}
      {verdeckt ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: f.paper }} accessibilityElementsHidden /> : null}
    </>
  );
}
