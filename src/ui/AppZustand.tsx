/**
 * App-weiter Zustand: Datenbank, Haushalt, Einstellungen, gewähltes Jahr und
 * gewählte Person. Öffnet die Datenbank und führt die Migrationen aus; bei
 * einem Fehler sieht der Nutzer eine klare Meldung statt eines leeren Bildschirms.
 */
import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { naechstesUnterstuetztesJahr } from '../domain/jahreswerte';
import { gueltigerPersonenFilter } from '../domain/haushalt';
import type { AppEinstellungen, Haushalt, PersonenFilter } from '../domain/typen';
import { migriere } from '../db/migrationen';
import { ladeEinstellungen, ladeHaushalt, type Umgebung } from '../db/repository';
import { erzeugeFaelligeBuchungen } from '../db/serien';
import { heuteIso } from '../domain/datum';
import type { Db } from '../db/schnittstelle';

export const DATENBANK_NAME = 'steuerakte.db';

interface AppZustandWert {
  umgebung: Umgebung;
  haushalt: Haushalt | null;
  einstellungen: AppEinstellungen;
  jahr: number;
  setJahr(j: number): void;
  personFilter: PersonenFilter;
  setPersonFilter(p: PersonenFilter): void;
  /** Wird nach jeder Änderung an Buchungen erhöht, damit Listen neu laden. */
  datenStand: number;
  datenGeaendert(): void;
  /** Haushalt und Einstellungen neu aus der Datenbank lesen. */
  neuLaden(): Promise<void>;
  /** Fehler beim Fortschreiben wiederkehrender Buchungen (Serien), für die Übersicht. */
  serienFehler: string[];
  /** Fällige Buchungen aus Serien erzeugen (beim Start und nach dem Anlegen einer Serie). */
  serienFortschreiben(): Promise<void>;
}

const Kontext = createContext<AppZustandWert | null>(null);

export function useApp(): AppZustandWert {
  const k = useContext(Kontext);
  if (!k) throw new Error('useApp außerhalb von AppZustandProvider');
  return k;
}

type Ladezustand =
  | { art: 'laedt' }
  | { art: 'fehler'; meldung: string }
  | { art: 'bereit'; db: SQLiteDatabase; haushalt: Haushalt | null; einstellungen: AppEinstellungen };

export function AppZustandProvider({
  children,
  fehlerAnzeige,
  ladeAnzeige,
}: {
  children: React.ReactNode;
  fehlerAnzeige: (meldung: string, erneut: () => void) => React.ReactNode;
  ladeAnzeige: React.ReactNode;
}) {
  const [zustand, setZustand] = useState<Ladezustand>({ art: 'laedt' });
  const [versuch, setVersuch] = useState(0);
  const [jahr, setJahr] = useState<number>(() => naechstesUnterstuetztesJahr(new Date().getFullYear()));
  const [personWunsch, setPersonFilter] = useState<PersonenFilter>('beide');
  const [datenStand, setDatenStand] = useState(0);
  const [serienFehler, setSerienFehler] = useState<string[]>([]);
  const dbRef = useRef<SQLiteDatabase | null>(null);

  useEffect(() => {
    let abgebrochen = false;
    (async () => {
      try {
        if (dbRef.current) {
          // Neuer Versuch nach einem Fehler: alte Verbindung schließen.
          const alt = dbRef.current;
          dbRef.current = null;
          await alt.closeAsync().catch((e) => console.warn('Datenbank schließen fehlgeschlagen', e));
        }
        const db = await openDatabaseAsync(DATENBANK_NAME);
        dbRef.current = db;
        await db.execAsync('PRAGMA journal_mode = WAL;');
        await migriere(db);
        const [haushalt, einstellungen] = await Promise.all([
          ladeHaushalt(db),
          ladeEinstellungen(db),
        ]);
        if (!abgebrochen) setZustand({ art: 'bereit', db, haushalt, einstellungen });
      } catch (e) {
        const meldung = e instanceof Error ? e.message : String(e);
        if (!abgebrochen) setZustand({ art: 'fehler', meldung });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [versuch]);

  const neuLaden = useCallback(async () => {
    const db = dbRef.current;
    if (!db) return;
    const [haushalt, einstellungen] = await Promise.all([
      ladeHaushalt(db),
      ladeEinstellungen(db),
    ]);
    setZustand({ art: 'bereit', db, haushalt, einstellungen });
  }, []);

  const datenGeaendert = useCallback(() => setDatenStand((n) => n + 1), []);

  const umgebung = useMemo<Umgebung | null>(
    () => (zustand.art === 'bereit' ? { db: zustand.db, neueId: () => randomUUID(), jetzt: () => new Date().toISOString() } : null),
    [zustand],
  );
  const haushaltJetzt = zustand.art === 'bereit' ? zustand.haushalt : null;

  const serienFortschreiben = useCallback(async () => {
    if (!umgebung || !haushaltJetzt) return;
    try {
      const r = await erzeugeFaelligeBuchungen(umgebung, haushaltJetzt, heuteIso());
      setSerienFehler(r.fehler);
      if (r.anzahl > 0) setDatenStand((n) => n + 1);
    } catch (e) {
      setSerienFehler([e instanceof Error ? e.message : String(e)]);
    }
  }, [umgebung, haushaltJetzt]);

  // Beim Start, nach Änderungen am Haushalt und bei Rückkehr in die App fällige Serienbuchungen erzeugen.
  useEffect(() => {
    serienFortschreiben();
    const abo = AppState.addEventListener('change', (z) => {
      if (z === 'active') serienFortschreiben();
    });
    return () => abo.remove();
  }, [serienFortschreiben]);

  const wert = useMemo<AppZustandWert | null>(() => {
    if (zustand.art !== 'bereit' || !umgebung) return null;
    return {
      umgebung,
      haushalt: zustand.haushalt,
      einstellungen: zustand.einstellungen,
      jahr,
      setJahr,
      personFilter: zustand.haushalt ? gueltigerPersonenFilter(zustand.haushalt, personWunsch) : 'A',
      setPersonFilter,
      datenStand,
      datenGeaendert,
      neuLaden,
      serienFehler,
      serienFortschreiben,
    };
  }, [zustand, umgebung, jahr, personWunsch, datenStand, datenGeaendert, neuLaden, serienFehler, serienFortschreiben]);

  if (zustand.art === 'laedt') return <>{ladeAnzeige}</>;
  if (zustand.art === 'fehler') {
    return <>{fehlerAnzeige(zustand.meldung, () => {
      setZustand({ art: 'laedt' });
      setVersuch((v) => v + 1);
    })}</>;
  }
  return <Kontext.Provider value={wert}>{children}</Kontext.Provider>;
}
