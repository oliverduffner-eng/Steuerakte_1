# Steuerakte: Start mit Claude Code

Diese Datei ist für dich, Oli. `CLAUDE.md` und `SPEC.md` sind für Claude Code. Den Ordner `referenz/` liest Claude Code als Vorlage.

## Inhalt dieses Pakets

| Datei | Wofür |
|---|---|
| `START.md` | Diese Anleitung: was du brauchst, wie du startest, was du Claude Code als Erstes sagst |
| `CLAUDE.md` | Feste Projektregeln. Claude Code liest sie bei jeder Sitzung automatisch |
| `SPEC.md` | Vollständige Beschreibung der App: Module, Kategorien, Berechnungen, Leitfaden, Phasen |
| `referenz/prototyp-steuerakte.jsx` | Der bisherige Web-Prototyp aus dem Chat. Vorlage für Inhalte und Logik, kein fertiger App-Code |

## 1. Was du brauchst

### Sofort (kostenlos, außer dem Claude-Abo)

| Was | Wozu | Kosten |
|---|---|---|
| MacBook mit aktuellem macOS (mindestens macOS 13) | Entwicklung | vorhanden |
| Claude-Abo Pro oder Max | Claude Code ist im Gratis-Plan nicht enthalten | dein Abo |
| Claude Desktop-App, Reiter „Code“ | Claude Code mit Oberfläche, ohne Terminal | 0 € |
| Node.js, LTS-Version von nodejs.org | Expo braucht es | 0 € |
| Git (`xcode-select --install` im Terminal) | Versionsverwaltung, Rückgängig-Machen | 0 € |
| iPhone mit der App „Expo Go“ | App auf dem eigenen Handy testen | 0 € |
| Expo-Konto auf expo.dev | Für Expo Go auf dem iPhone nötig | 0 € |
| GitHub-Konto, privates Repository | Sicherung des Codes außerhalb des MacBooks | 0 € |
| Xcode aus dem Mac App Store (optional am Anfang) | iPhone-Simulator am Mac, später TestFlight | 0 € (mehrere GB) |

Wer lieber im Terminal arbeitet, installiert Claude Code dort mit
`curl -fsSL https://claude.ai/install.sh | bash` und startet es im Projektordner mit `claude`.

### Später

| Was | Wann | Kosten |
|---|---|---|
| Apple Developer Program | TestFlight und App Store (Phase 6) | 99 €/Jahr |
| Google Play Console | Play Store (Phase 6). Neues privates Konto: geschlossener Test mit mindestens 12 Testern, 14 Tage am Stück | 25 $ einmalig |
| Android-Gerät oder Android Studio (Emulator) | Android testen | 0 € |
| Supabase-Konto, Region Frankfurt | Nur wenn später Sync zwischen Geräten kommt (Phase 8) | 0 € in der Testphase, Pro 25 $/Monat |

## 2. Projekt anlegen

1. Ordner anlegen, z. B. `~/Projekte/steuerakte`.
2. Den Inhalt dieses Pakets dort hinein entpacken. `CLAUDE.md` muss direkt im Projektordner liegen.
3. Claude Desktop-App öffnen, Reiter **Code**, unter dem Eingabefeld Umgebung **Local** wählen, dann **Open folder…** und den Projektordner auswählen.
4. Berechtigungsmodus anfangs auf **Manual** lassen. Dann siehst du jede Änderung, bevor sie passiert.

## 3. Der erste Auftrag an Claude Code

Kopiere diesen Text in das Eingabefeld:

```
Lies CLAUDE.md und SPEC.md vollständig und schau dir referenz/prototyp-steuerakte.jsx an.
Wir starten mit Phase 1 aus SPEC.md (Abschnitt 13).
Erstelle zuerst einen Plan: welche Ordner und Dateien, welche Pakete, welche Schritte.
Zeig mir den Plan und warte auf mein OK, bevor du etwas anlegst.
Erkläre mir am Ende, wie ich die App mit Expo Go auf meinem iPhone öffne.
```

Danach Phase für Phase weiter, jeweils mit einem neuen kurzen Auftrag, zum Beispiel:
„Phase 1 läuft auf meinem iPhone. Bitte committe den Stand und starte mit Phase 2, wieder zuerst mit Plan.“

## 4. Phasen im Überblick

| Phase | Ergebnis | Testen mit |
|---|---|---|
| 1 | Expo-Grundgerüst, lokale Datenbank, Haushalt mit Personen, Werbungskosten | Expo Go |
| 2 | Vermietung, §18, Wiederholungen, Lohnsteuerbescheinigung (Formular), Übersicht | Expo Go |
| 3 | Belege mit Eingangskorb, Excel, PDF, Steuerberater-Paket | Expo Go |
| 4 | Jahreswerte 2023–2027, Fristen, Rechner (Wochenmuster, AfA, 15 %, GWG), Leitfaden | Expo Go |
| 5 | Private Abzüge, Kinder, Kapitalerträge, vollständige Steuerberechnung | Expo Go |
| 6 | Datensicherung, App-Sperre, Erinnerungen, App-Icon, Datenschutztext, Beta | TestFlight, Play-Test |
| 7 (nach Entscheidung) | Lohnsteuerbescheinigung automatisch auslesen | je nach Weg |
| 8 (später) | Login und Sync über Supabase Frankfurt, DATEV-Export | TestFlight, Play-Test |

Details stehen in `SPEC.md`, Abschnitt 13. Phase 0 (Web-App) entfällt.

## 5. Arbeitsweise, die sich bewährt

- **Kleine Schritte.** Eine Phase pro Sitzung, nicht alles auf einmal.
- **Erst Plan, dann Code.** Für größere Schritte den Modus **Plan** wählen. Claude Code schlägt dann vor, ohne etwas zu ändern.
- **Nach jeder funktionierenden Phase committen** („Bitte committe den Stand mit einer kurzen Beschreibung“). So kannst du jederzeit zurück.
- **Fehler einfach reinkopieren.** Rote Fehlermeldung aus Expo Go oder dem Terminal kopieren und Claude Code geben.
- **Fachliche Werte prüfst du.** Pauschbeträge, Kilometersätze und Leitfadentexte stehen in einer eigenen Datei (`SPEC.md`, Abschnitt 8, mit Status je Wert). Claude Code soll sie nicht selbst festlegen.
- **Neue Sitzung, wenn es zäh wird.** `CLAUDE.md` und `SPEC.md` sorgen dafür, dass eine neue Sitzung sofort wieder Bescheid weiß.

## 6. Vor der Veröffentlichung im Store (Checkliste für dich)

- [ ] Datenschutzerklärung (beide Stores verlangen sie)
- [ ] Impressum, sobald die App öffentlich oder geschäftsmäßig angeboten wird
- [ ] Hinweis „keine Steuerberatung“ in App und Store-Beschreibung, Abgrenzung zum Steuerberatungsgesetz
- [ ] Nebentätigkeit beim Arbeitgeber anzeigen bzw. genehmigen lassen
- [ ] Datenschutzangaben in App Store Connect und Google Play („Daten werden nicht erfasst“, solange alles lokal bleibt)
- [ ] Fachliche Durchsicht aller Jahreswerte und Leitfadentexte für das jeweilige Steuerjahr
- [ ] Sobald es Nutzerkonten gibt: Konto muss in der App löschbar sein (Apple-Vorgabe)
