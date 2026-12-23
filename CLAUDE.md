# Steuerakte – Projektregeln für Claude Code

## Worum es geht
Steuerakte ist eine App, in der Steuerpflichtige das ganze Jahr über ihre steuerlich relevanten Einnahmen, Ausgaben und Belege erfassen, damit die Steuererklärung schnell geht. Zielgruppe: Arbeitnehmer (allein oder als Ehepaar mit Einzel- oder Zusammenveranlagung), private Vermieter (VuV) und Menschen mit kleiner selbständiger Nebentätigkeit (§18 EStG). Dazu kommen private Abzüge (Sonderausgaben, außergewöhnliche Belastungen, §35a) und eine möglichst genaue Steuerberechnung.

Die vollständige fachliche und technische Beschreibung steht in `SPEC.md`. Lies sie zu Beginn jeder größeren Aufgabe. Der Web-Prototyp in `referenz/prototyp-steuerakte.jsx` ist die inhaltliche Vorlage (Kategorien, Texte, Berechnungen, Gestaltung), aber kein Code zum Kopieren: er ist React für den Browser, die App ist React Native.

## Der Auftraggeber
Oli ist Steuerexperte (schriftliches Steuerberaterexamen bestanden), aber kein Entwickler. Deshalb:
- Antworte auf Deutsch.
- Erkläre technische Schritte kurz und konkret: welcher Befehl, wo eingeben, was er sieht, wenn es geklappt hat.
- Fachliche Steuerwerte und Steuertexte entscheidet Oli. Lege keine Beträge, Sätze oder Grenzen selbst fest, sondern nimm sie aus `src/domain/jahreswerte.ts` und markiere alles, was du nicht aus `SPEC.md` übernommen hast, mit `// TODO Oli prüfen`.
- Jeder Jahreswert hat einen Status (`ungeprueft`, `entwurf`, `geprueft`). Werte aus Gesetzentwürfen bleiben `entwurf`, bis das Gesetz verkündet ist. Die Tarifformeln nach §32a übernimmst du wörtlich aus dem Gesetzestext und testest sie gegen den BMF-Einkommensteuerrechner.

## Technik
- **Expo** (aktuelles stabiles SDK) mit **React Native** und **TypeScript**, Navigation mit **Expo Router**.
- Muss in **Expo Go** laufen, solange es geht. Keine Pakete, die einen eigenen Development Build erzwingen, ohne vorher zu fragen.
- **Lokal zuerst:** Alle Daten liegen auf dem Gerät in **expo-sqlite**. Kein Server, kein Login, keine Analyse- oder Werbe-SDKs, bis Phase 8 ausdrücklich beginnt. Keine Steuerdaten an Online-Dienste senden (auch nicht für Texterkennung), solange Oli das nicht für Phase 7 entschieden hat.
- Beträge als **ganze Cent (Integer)** speichern, nie als Kommazahl. Prozentwerte als Hundertstel-Prozent (Integer, 66,67 % = 6667). Anzeige im deutschen Format (`1.234,56 €`). Rundung nur an den Stellen, die das Gesetz vorgibt (z. B. zvE auf volle Euro abrunden), und dort mit Test.
- Jede Buchung gehört zu einer Person (A, B oder gemeinsam). Personen gibt es ab Migration 1, auch wenn erst eine Person angelegt ist.
- Datum als `YYYY-MM-DD`. Steuerjahr ergibt sich aus dem Datum, kann pro Buchung überschrieben werden.
- Fachlogik (Summen, Pauschbetragsvergleich, Steuerschätzung, Rechner) als reine Funktionen in `src/domain/`, ohne UI-Abhängigkeiten, mit Unit-Tests (Jest). Jede Berechnung bekommt Tests mit konkreten Zahlen.
- Belege: `expo-image-picker` (Kamera und Fotomediathek), `expo-document-picker` (PDF), Kopie in den App-Speicher über `expo-file-system`. Belege nie automatisch löschen.
- App-Sperre mit `expo-local-authentication`, Erinnerungen als lokale Benachrichtigungen mit `expo-notifications` (kein Push-Server).
- Export: Excel mit `xlsx` (SheetJS), PDF mit `expo-print`, Weitergabe über `expo-sharing`.

## Arbeitsweise
- Arbeite in den Phasen aus `SPEC.md`, Abschnitt 13. Nicht vorgreifen. Phase 7 und 8 nur nach Olis ausdrücklicher Entscheidung.
- Vor größeren Änderungen: Plan vorlegen und auf Olis OK warten.
- Am Ende jeder Phase muss die App in Expo Go starten. Sag Oli genau, was er zum Testen antippen soll.
- Nach einer funktionierenden Phase einen Git-Commit mit kurzer deutscher Beschreibung anlegen (nur auf Olis Wunsch pushen).
- Datenbankänderungen nur über nummerierte Migrationen, damit vorhandene Testdaten erhalten bleiben.
- Kein Datenverlust: Jeder Schreibvorgang wird geprüft. Schlägt er fehl, sieht der Nutzer eine klare Meldung. Fehler nie stillschweigend schlucken.

## Unabhängige Prüfung (feste Regel, Olis Entscheidung vom 19.12.2026)
- **Jede Code-Änderung** wird vor dem Übernehmen in `main` von einem **separaten KI-Prüfer** auf Fehler geprüft. Der Prüfer ist ein eigener Agent bzw. eine eigene Sitzung, die den Code **nicht** selbst geschrieben hat (z. B. Skill `/code-review` oder ein Subagent mit frischem Kontext).
- Der Prüfer bekommt `CLAUDE.md`, `SPEC.md` und die Änderung und prüft: fachliche Richtigkeit der Berechnungen gegenüber `SPEC.md` und `jahreswerte.ts`, Fehler und Datenverlust-Risiken, Datenbank-Migrationen, fehlende oder schwache Tests, Verstöße gegen diese Regeln.
- Gefundene Fehler werden behoben und erneut geprüft, bis der Prüfer keine schwerwiegenden Punkte mehr findet. Nie einen Test abschalten oder abschwächen, um die Prüfung zu bestehen.
- Oli bekommt danach nur eine **kurze Zusammenfassung auf Deutsch**: was geprüft wurde, was gefunden und behoben wurde, was offen ist. Fachliche Zweifel (Steuerwerte, Rechenwege) gehen immer als Frage an Oli.
- Alle Daten liegen in einer echten SQL-Datenbank (`expo-sqlite`) auf dem Gerät, nie in Notiz- oder „Second Brain“-Ablagen. Der Prüfer achtet auch darauf.

## Gestaltung
Design Nr. 1 „Champagner & Nachtblau“ (Olis Wahl 23.12.2026, E-78): Elfenbein-Hintergrund, Nachtblau für Text und Kopfkarte, Champagner für Hauptknöpfe, Gold für betonte Wörter, kein Braun, breite Überschriften, große Zahlen; Belege stehen im Mittelpunkt; Reiter mit römischen Ziffern, Akzentfarbe je Einkunftsart, Stempel „erfasst“ bei Einträgen mit Beleg. Farben und Schriften stehen in `SPEC.md`, Abschnitt 12. Hell- und Dunkelmodus unterstützen, dynamische Schriftgröße und VoiceOver/TalkBack ebenfalls. Bedienbar mit einer Hand, große Tippflächen, Eingabe eines Belegs in unter 20 Sekunden.

## Grenzen
- Die App ist eine Organisationshilfe, keine Steuerberatung und keine amtliche Berechnung. Dieser Hinweis steht in der Übersicht, bei der Steuerberechnung und im Leitfaden.
- Keine echten Steuerdaten von Oli oder anderen in Code, Tests oder Beispieldaten. Beispieldaten sind erfunden und als Beispiel gekennzeichnet.
- Keine Schnittstelle zu ELSTER bauen.
