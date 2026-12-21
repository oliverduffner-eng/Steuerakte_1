/**
 * Lädt alles, was Übersicht und Modulseiten für ein Jahr brauchen:
 * Buchungen (Jahr und Vorjahr, für die Kleinunternehmer-Ampel),
 * Lohnsteuerbescheinigungen, Objekte und Kleinunternehmer-Schalter.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Buchung, Lohnsteuerbescheinigung, Objekt, PersonId } from '../domain/typen';
import { ladeKleinunternehmer, ladeLohnsteuerbescheinigungen } from '../db/lohnsteuer';
import { ladeObjekte } from '../db/objekte';
import { ladeBuchungenJahre } from '../db/repository';
import { zaehleEingangskorb } from '../db/belege';
import { ladeSteuerdaten } from '../db/modulV';
import type { Steuerdaten } from '../domain/berechnung/steuer';
import { useApp } from './AppZustand';

export interface Jahresdaten {
  buchungen: Buchung[];
  lstb: Lohnsteuerbescheinigung[];
  objekte: Objekt[];
  kleinunternehmer: Partial<Record<PersonId, boolean>>;
}

const LEER: Jahresdaten = { buchungen: [], lstb: [], objekte: [], kleinunternehmer: {} };

export function useJahresdaten() {
  const { umgebung, jahr, datenStand } = useApp();
  const [daten, setDaten] = useState<Jahresdaten>(LEER);
  const [fehler, setFehler] = useState<string | null>(null);
  const [geladen, setGeladen] = useState(false);

  const laden = useCallback(async () => {
    try {
      const [buchungen, lstb, objekte, kleinunternehmer] = await Promise.all([
        ladeBuchungenJahre(umgebung.db, [jahr, jahr - 1]),
        ladeLohnsteuerbescheinigungen(umgebung.db, jahr),
        ladeObjekte(umgebung.db, true),
        ladeKleinunternehmer(umgebung.db, jahr),
      ]);
      setDaten({ buchungen, lstb, objekte, kleinunternehmer });
      setFehler(null);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    } finally {
      setGeladen(true);
    }
  }, [umgebung.db, jahr]);

  useEffect(() => {
    laden();
  }, [laden, datenStand]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );
  return { daten, fehler, geladen, laden };
}

export function fehlerText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Anzahl Belege im Eingangskorb (null = noch nicht geladen oder Fehler). */
export function useEingangskorb(): number | null {
  const { umgebung, datenStand } = useApp();
  const [n, setN] = useState<number | null>(null);
  const laden = useCallback(async () => {
    try {
      setN(await zaehleEingangskorb(umgebung.db));
    } catch {
      setN(null); // Die Zahl ist nur ein Hinweis; der Eingangskorb selbst zeigt Ladefehler an.
    }
  }, [umgebung.db]);
  useEffect(() => {
    laden();
  }, [laden, datenStand]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );
  return n;
}

/** Alles für die Steuerberechnung und „Was fehlt noch?“ (Phase 5). */
export function useSteuerdaten() {
  const { umgebung, jahr, datenStand } = useApp();
  const [daten, setDaten] = useState<Steuerdaten | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const zaehler = useRef(0);
  const laden = useCallback(async () => {
    // Nur das zuletzt gestartete Laden zählt (Jahreswechsel während des Ladens).
    const nr = ++zaehler.current;
    try {
      const d = await ladeSteuerdaten(umgebung.db, jahr);
      if (nr !== zaehler.current) return;
      setDaten(d);
      setFehler(null);
    } catch (e) {
      if (nr !== zaehler.current) return;
      setDaten(null);
      setFehler(fehlerText(e));
    }
  }, [umgebung.db, jahr]);
  useEffect(() => {
    laden();
  }, [laden, datenStand]);
  useFocusEffect(
    useCallback(() => {
      laden();
    }, [laden]),
  );
  return { daten, fehler, laden };
}
