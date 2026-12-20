# Steuerakte

Private App, in der Steuerpflichtige das ganze Jahr über Einnahmen, Ausgaben und Belege für die Einkommensteuererklärung erfassen. Expo (React Native, TypeScript), alle Daten lokal in SQLite.

- Fachliche Beschreibung: `SPEC.md`
- Projektregeln: `CLAUDE.md`
- Entscheidungen mit Fundstellen: `ENTSCHEIDUNGEN.md`
- Erste Schritte für Oli: `START.md`

## Befehle

| Befehl | Wofür |
|---|---|
| `npm install` | Pakete installieren (einmalig, nach jedem Update) |
| `npx expo start` | App starten, QR-Code mit Expo Go scannen |
| `npm test` | Alle Tests |
| `npm run typecheck` | TypeScript-Prüfung |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/domain/` | Fachlogik als reine Funktionen mit Tests (Beträge, Kategorien, Jahreswerte, Pauschbetrag) |
| `src/db/` | Datenbank: nummerierte Migrationen, Lesen und Schreiben |
| `src/app/` | Bildschirme (Expo Router) |
| `src/ui/` | Bausteine, Farben, Schriften |

Die App ist eine Organisationshilfe, keine Steuerberatung und keine amtliche Berechnung.
