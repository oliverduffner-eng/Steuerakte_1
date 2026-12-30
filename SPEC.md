# Steuerakte – Spezifikation

Version 2.1, Stand: 19.12.2026. Ersetzt Version 1 vom 31.10.2026.
Grundlage sind der Web-Prototyp in `referenz/prototyp-steuerakte.jsx` und Olis Entscheidungen aus der Durchsicht vom 12. bis 19.12.2026 (Abschnitt 0). Die Datei beschreibt die App-Version (Expo, iOS und Android). Wo sie vom Prototyp abweicht, gilt diese Datei.

**Kennzeichnung:** Alles, was fachlich noch von Oli freigegeben werden muss, ist mit **[Oli prüfen]** markiert. Werte aus Gesetzentwürfen sind mit **[Entwurf]** markiert.

---

## 0. Was sich gegenüber Version 1 ändert

| Bereich | Neu in Version 2 | Abschnitt |
|---|---|---|
| Veranlagung | Einzel- und Zusammenveranlagung, Personen A/B, mit oder ohne Kirchensteuer | 4, 6 |
| Steuerberechnung | So genau wie möglich: Tarif nach §32a (Grund- und Splittingtarif), Soli, Kirchensteuer, Progressionsvorbehalt, §35a, statt eines Prozentsatzes | 6 |
| Arbeitslohn | Kommt aus der Lohnsteuerbescheinigung (Formular nach deren Zeilen); automatisches Auslesen kommt als späterer Ausbauschritt | 5.1, 13 |
| Neues Modul | V Privat: Sonderausgaben, außergewöhnliche Belastungen, §35a, Kinder, Kapitalerträge (inkl. Altersvorsorgedepot in der Vorsorge) | 5.4, 5.5 |
| Arbeitnehmer | Viele eigene Kategorien, Maske für besondere Lohnfälle (Abfindung, DBA, Lohnersatz) | 5.1 |
| Pendler/Homeoffice | Wochenmuster (z. B. 3 Tage Büro, 2 Tage HO), Tage werden nicht doppelt gezählt | 8.3 |
| Vermietung | Objekt mit Kaufdaten und Kaufpreisaufteilung, AfA-Rechner, 15-%-Prüfung, Miteigentum | 4, 8.3 |
| Anlagen | Anlagenverzeichnis: GWG-Grenze, Nutzungsdauer nach AfA-Tabelle (Handy 5 Jahre, Computer/Tablet 1 Jahr) | 4, 8.3 |
| §18 | Steuerfreie Einnahmen (§3 Nr. 26/26a), Kleinunternehmer-Überwachung | 5.3 |
| Buchungen | Person, beruflicher Anteil in %, Wiederholung, Duplizieren, Papierkorb | 4, 5 |
| Belege | Eigene Belegliste, „erst der Beleg“ mit Eingangskorb, Aufbewahrungsfristen | 7 |
| Jahreswerte | 2023 bis 2027, immer aktuell halten, Status je Wert, Fristen | 8 |
| Export | Steuerberater-Paket, Zuordnung zu ELSTER-Anlage und Zeile, Ausblick DATEV | 9 |
| Sicherheit | App-Sperre mit Face ID oder Code | 10 |
| Qualität | Jede Code-Änderung prüft ein separater KI-Prüfer, Oli bekommt eine Zusammenfassung | 13 |
| Erinnerungen | Belege, Jahresende, Abgabefristen, Vorauszahlungen | 11 |
| Leitfaden | Texte zu Homeoffice/Pendler, §147a AO, 10-Tage-Regel, GWG, Aufbewahrung angepasst | 14 |

---

## 1. Ziel

Steuerpflichtige erfassen laufend, was sie für die Einkommensteuererklärung brauchen: Einnahmen, Werbungskosten bzw. Betriebsausgaben, private Abzüge und Belege. Am Jahresende haben sie eine saubere Aufstellung und eine möglichst genaue Schätzung von Erstattung oder Nachzahlung. Die Aufstellung übertragen sie selbst in ELSTER oder geben sie an Steuerberater weiter.

Nutzen in einem Satz: Im Frühjahr nichts mehr suchen müssen und vorher wissen, was ungefähr herauskommt.

## 2. Zielgruppe und Abgrenzung

**Zielgruppe**
- Arbeitnehmer (Anlage N), allein oder als Ehepaar bzw. eingetragene Lebenspartner
- Private Vermieter mit wenigen Objekten (Anlage V)
- Kleine selbständige Nebentätigkeit nach §18 EStG (Anlage S, EÜR)
- Für alle: Sonderausgaben, außergewöhnliche Belastungen, §35a, Kinder (Modul V)

**Nicht Teil der App (vorerst)**
- Keine Abgabe an das Finanzamt, keine ELSTER-Schnittstelle
- Keine Steuerberatung; die Berechnung ist eine Schätzung, kein Bescheid
- Keine Gewerbebetriebe (§15), keine Bilanzierung, keine Regelbesteuerung bei der Umsatzsteuer
- Renten (Anlage R): vorerst nicht erfasst; die Steuerberechnung bietet ein Feld „weitere Einkünfte (geschätzt)“. Eigenes Modul später.
- Kapitalerträge (Anlage KAP) **sind** Teil der App (5.5), weil ETFs, Aktien und ab 2027 das Altersvorsorgedepot für fast alle relevant werden.

## 3. Bildschirme und Navigation

Tab-Leiste unten mit fünf Reitern (römische Ziffern wie im Prototyp). Mehr als fünf Reiter zeigt iOS nicht sauber an, deshalb wandert der Leitfaden aus der Tab-Leiste in die Kopfzeile.

| Reiter | Inhalt |
|---|---|
| I Übersicht | Jahresaufstellung, Steuerberechnung, Fristen, Eingangskorb, Export |
| II Arbeitnehmer | Lohnsteuerbescheinigungen, Werbungskosten, Wochenmuster |
| III Vermietung | Objekte, Buchungen je Objekt, AfA und 15-%-Prüfung |
| IV §18 EStG | Einnahmen, Betriebsausgaben, Anlagen, Kleinunternehmer |
| V Privat | Drei Bereiche oben umschaltbar: Abzüge (Sonderausgaben, agB, §35a), Kapital (5.5), Kinder |

Weitere Elemente:
- **Kopfzeile auf jedem Reiter:** Jahreswahl (Standard: laufendes Jahr), Personenwahl (A, B, beide; nur bei Zusammenveranlagung), Leitfaden-Symbol (Buch), auf der Übersicht zusätzlich Zahnrad für Einstellungen.
- **Leitfaden** öffnet sich als eigene Seite. Zusätzlich führen kleine „?“-Verweise in Formularen direkt zum passenden Tipp.
- **Plus-Knopf** auf den Erfassungsreitern öffnet das Formular als Bottom Sheet. Langes Drücken öffnet die Kamera („erst der Beleg“, Abschnitt 7).
- **Erster Start:** (1) Einzel- oder Zusammenveranlagung, Namen bzw. Kürzel der Personen, Bundesland, Kirchensteuerpflicht je Person. (2) „Welche Einkünfte habt ihr?“ (Arbeitnehmer, Vermietung, §18, Mehrfachauswahl; Modul V ist immer an, lässt sich aber ausblenden). (3) Angebot, die App-Sperre einzuschalten. Alles ist später in den Einstellungen änderbar.
- **Einstellungen:** Haushalt und Personen, Module ein/aus, Jahreswerte ansehen (mit Status), App-Sperre, Erinnerungen, Datensicherung, Papierkorb, alle Daten löschen (mit Bestätigung im Bildschirm, nicht nur ein System-Dialog), Hinweise, Datenschutz, Impressum.
- **Einträge:** Tippen öffnet zum Bearbeiten. Wischen nach links: löschen (in den Papierkorb, mit „Rückgängig“ für einige Sekunden). Wischen nach rechts: duplizieren.
- **Suche und Filter** in allen Listen: Text, Kategorie, Person, „ohne Beleg“, „wiederkehrend“.

## 4. Datenmodell

Speicher: `expo-sqlite`, Migrationen nummeriert. Beträge in Cent (Integer), Prozentwerte in Hundertstel-Prozent (Integer, 66,67 % = 6667). Datum `YYYY-MM-DD`.

```ts
type Einkunftsart = "arbeitnehmer" | "vuv" | "par18" | "privat";
type Typ = "einnahme" | "ausgabe";
type PersonId = "A" | "B";
type Zuordnung = PersonId | "gemeinsam";   // "gemeinsam" bei Zusammenveranlagung (hälftig verteilt, wo nötig); bei Vermietung auch bei Einzelveranlagung für Miteigentum, verteilt nach den Eigentumsanteilen des Objekts (Olis Entscheidung 21.12.2026, E-21)

interface Haushalt {
  veranlagung: "einzel" | "zusammen";
  bundesland: Bundesland;                 // bestimmt Kirchensteuersatz 8 % (BY, BW) oder 9 %
  personen: Person[];                     // 1 oder 2
}

interface Person {
  id: PersonId;
  name: string;                           // frei, z. B. "Oli"
  geburtsjahr?: number;                   // für spätere Altersgrenzen
  kirchensteuerpflichtig: boolean;
}

interface Buchung {
  id: string;                             // UUID
  einkunftsart: Einkunftsart;
  person: Zuordnung;
  objektId?: string;                      // nur vuv, Pflicht
  typ: Typ;
  datum: string;
  steuerjahr: number;                     // Standard: Jahr aus datum, überschreibbar (10-Tage-Regel, 5.6)
  kategorie: string;                      // id aus Abschnitt 5
  betragCent: number;                     // Bruttobetrag laut Beleg, immer positiv
  anteilProzent: number;                  // beruflicher/betrieblicher Anteil, Standard 10000 (= 100 %)
  // angesetzter Betrag = betragCent × anteilProzent / 10000, wird berechnet, nicht gespeichert
  steuerfrei: boolean;                    // z. B. Übungsleiter, Ehrenamt
  arbeitskostenCent?: number;             // nur §35a: begünstigter Anteil (Arbeits-, Fahrt-, Maschinenkosten)
  kindId?: string;                        // nur bei kindbezogenen Kategorien
  wirtschaftsgutId?: string;              // gesetzt, wenn die Buchung aus dem Anlagenverzeichnis erzeugt wurde
  serieId?: string;                       // gesetzt, wenn die Buchung aus einer Wiederholung stammt
  bewirtung?: { kreis: "geschaeftlich" | "kollegen"; anlass: string; teilnehmer: string }; // nur Kategorie bewirtung (E-82)
  beschreibung: string;
  belegVerweis: string;                   // Freitext: wo das Original liegt
  erstelltAm: string;                     // ISO-Zeitstempel
  geaendertAm: string;
  geloeschtAm?: string;                   // Papierkorb; endgültig gelöscht nach 30 Tagen
}

interface Serie {                         // wiederkehrende Buchung
  id: string;
  vorlage: Omit<Buchung, "id" | "datum" | "steuerjahr" | "serieId" | "erstelltAm" | "geaendertAm">;
  rhythmus: "monatlich" | "vierteljaehrlich" | "halbjaehrlich" | "jaehrlich";
  tagImMonat: number;
  beginn: string;
  ende?: string;
  // Buchungen werden bis zum heutigen Datum erzeugt; Änderung der Serie gilt für künftige Buchungen
}

interface Beleg {                         // eigene Liste, ein Beleg kann zu mehreren Buchungen gehören
  id: string;
  dateien: string[];                      // lokale Pfade im App-Speicher (Fotos, PDF)
  aufgenommenAm: string;
  notiz?: string;
  geloeschtAm?: string;
}
interface BuchungBeleg { buchungId: string; belegId: string; }
// Ein Beleg ohne Verknüpfung liegt im Eingangskorb.

interface Objekt {                        // Vermietung
  id: string;
  name: string;
  art: "wohnung" | "haus" | "sonstiges";
  eigentum: { person: PersonId; anteilProzent: number }[];   // Miteigentum, Summe 100 %
  vermieteterAnteilProzent: number;       // < 100 % bei teilweiser Eigennutzung
  kaufdatum?: string;                     // Übergang Nutzen und Lasten
  fertigstellungsjahr?: number;           // bestimmt AfA-Satz
  kaufpreisCent?: number;
  anschaffungsnebenkostenCent?: number;   // Grunderwerbsteuer, Notar, Grundbuch, Makler
  gebaeudeanteilProzent?: number;         // aus Kaufvertrag oder BMF-Arbeitshilfe (8.3)
  gebaeudeanteilQuelle?: "kaufvertrag" | "bmf_arbeitshilfe" | "gutachten";
  afaSatzProzent?: number;                // 2 / 2,5 / 3 (lt. Gesetz, 8.3)
  notiz?: string;
  archiviert: boolean;
}

interface Wirtschaftsgut {                // Anlagenverzeichnis (Arbeitnehmer und §18)
  id: string;
  einkunftsart: "arbeitnehmer" | "par18";
  person: PersonId;
  bezeichnung: string;                    // z. B. "Smartphone"
  art: string;                            // Schlüssel in AfA-Tabelle, z. B. "smartphone", "computer"
  anschaffungsdatum: string;
  kostenCent: number;                     // AN: brutto; §18 Kleinunternehmer: brutto
  anteilProzent: number;
  nutzungsdauerJahre: number;             // Vorschlag lt. AfA-Tabelle/BMF, änderbar nur mit Begründung
  belegId?: string;
  ausgeschiedenAm?: string;
}
// Die App erzeugt daraus je Jahr eine Buchung "afa" (pro rata temporis im ersten Jahr,
// bei Nutzungsdauer 1 Jahr ganz im Anschaffungsjahr).

interface Lohnsteuerbescheinigung {      // je Person, Jahr und Arbeitgeber
  id: string;
  person: PersonId;
  jahr: number;
  arbeitgeber: string;
  zeilen: Record<string, number>;         // Cent-Werte je Zeile, z. B. "3" Bruttoarbeitslohn, "4" Lohnsteuer,
                                          // "5" Soli, "6"/"7" Kirchensteuer, "17" steuerfreie AG-Leistungen
                                          // Fahrten, "22a/b"–"28" Sozialversicherung; Zeilenliste je Jahr
                                          // in jahreswerte.ts [Oli prüfen]
  dateiPfad?: string;                     // hochgeladenes PDF/Foto der Bescheinigung
}

interface Lohnersatz {                    // für Progressionsvorbehalt
  id: string;
  person: PersonId;
  jahr: number;
  art: "elterngeld" | "krankengeld" | "alg1" | "kurzarbeitergeld" | "sonstiges";
  betragCent: number;
}

interface Jahressteuerbescheinigung {   // Kapitalerträge, je Person, Jahr und Bank
  id: string;
  person: Zuordnung;                      // "gemeinsam" bei Gemeinschaftskonto
  jahr: number;
  bank: string;
  felder: Record<string, number>;         // Cent-Werte: Erträge, Aktiengewinne, Verluste, Vorabpauschale,
                                          // KapESt, Soli, KiSt, ausl. Quellensteuer, genutzter Pauschbetrag
  dateiPfad?: string;
}

interface BesondererLohnfall {            // Abfindung, mehrjährig, ohne LStB, steuerfrei DBA
  id: string; person: PersonId; jahr: number; art: string; betragCent: number; beschreibung: string;
}

interface Kind {
  id: string;
  name: string;
  geburtsdatum: string;
  zuordnung: Zuordnung;                   // bei Einzelveranlagung: welcher Elternteil
  kindergeldMonate: Record<number, number>; // je Jahr Anzahl Monate mit Anspruch
}

interface Wochenmuster {                  // für Pendler- und Homeoffice-Pauschale
  id: string;
  person: PersonId;
  gueltigAb: string;
  gueltigBis?: string;
  tage: Record<"mo"|"di"|"mi"|"do"|"fr"|"sa"|"so", "buero" | "homeoffice" | "frei">;
  entfernungKm: number;                   // einfache Entfernung zur ersten Tätigkeitsstätte
  keinAndererArbeitsplatz: boolean;       // Ausnahme: HO-Pauschale auch an Bürotagen (8.3)
  eigenerPkw: boolean;                    // für den Höchstbetrag 4.500 €
}
interface Abwesenheit {                   // Urlaub, Krankheit, Feiertage zählen nicht
  id: string; person: PersonId; von: string; bis: string; art: "urlaub" | "krank" | "sonstiges";
}

interface JahresEinstellungen {
  jahr: number;
  vorauszahlungenCent?: number;           // ESt-Vorauszahlungen gesamt
  vorauszahlungenSoliCent?: number;
  vorauszahlungenKiStCent?: number;
  kleinunternehmer: Record<PersonId, boolean>;     // nur §18
  weitereEinkuenfteCent?: Record<PersonId, number>; // KAP, Renten usw., grob (Abschnitt 2)
}

interface AppEinstellungen {
  aktiveModule: Einkunftsart[];
  ersterStartErledigt: boolean;
  appSperre: "aus" | "biometrie" | "code";
  erinnerungen: Record<ErinnerungsArt, boolean>;
  letzteSicherung?: string;
  zuletztGewaehlteKategorie: Record<Einkunftsart, string>;
  zuletztGewaehlterAnteil: Record<string, number>;  // je Kategorie
}
```

## 5. Erfassung je Einkunftsart

Formularfelder für alle Module: Typ (Einnahme/Ausgabe), Person (bei Zusammenveranlagung), Datum, Kategorie, Betrag, beruflicher Anteil (Standard 100 %, die App merkt sich je Kategorie den zuletzt genutzten Wert; es gibt **keine** feste Vorgabe wie 2/3, weil es dafür keine allgemeine Regel gibt), Beschreibung, Belege, Verweis. Bei Vermietung zusätzlich Objekt. Darunter: „Wiederholen“ (Serie) und „steuerfrei“, wo sinnvoll.

Kategorien liegen als Konstanten in `src/domain/kategorien.ts`. Jede Kategorie hat: id, Anzeige, Typ, Einkunftsart, ELSTER-Zuordnung je Jahr (9.3), optional Leitfaden-Verweis und Hinweisregeln. Neue Kategorien sind mit **[Oli prüfen]** markiert.

### 5.1 Arbeitnehmer

**Einnahmen** kommen aus der **Lohnsteuerbescheinigung** (je Person, Jahr und Arbeitgeber). Das Formular zeigt die Zeilen in der Reihenfolge des amtlichen Vordrucks. Bis zum automatischen Auslesen (Phase 7) wird abgetippt; die Bescheinigung kann trotzdem schon als PDF oder Foto abgelegt werden. Dazu kommen Lohnersatzleistungen (Elterngeld, Krankengeld, ALG I, Kurzarbeitergeld) für den Progressionsvorbehalt.
Die Einnahme-Kategorien aus Version 1 (`bruttolohn`, `sonderzahlung`, `geldwerter_vorteil`) entfallen, weil diese Beträge schon in Zeile 3 der Bescheinigung stecken.

**Sonderfälle** bekommen eine eigene Eingabemaske „Besondere Lohnfälle“ (Entscheidung Oli, 19.12.2026), weil sie die Berechnung verändern:

| id | Anzeige | Wirkung |
|---|---|---|
| `abfindung` | Abfindung / Entschädigung | ermäßigte Besteuerung (Fünftelregelung §34) **[Oli prüfen]** |
| `mehrjaehrig` | Arbeitslohn für mehrere Jahre | Fünftelregelung **[Oli prüfen]** |
| `ohne_lstb` | Arbeitslohn ohne Lohnsteuerabzug (z. B. ausländischer Arbeitgeber) | voll steuerpflichtig |
| `steuerfrei_dba` | Steuerfreier Arbeitslohn (DBA, Auslandstätigkeitserlass) | Progressionsvorbehalt |
| Lohnersatz | Elterngeld, Krankengeld, ALG I, Kurzarbeitergeld | Progressionsvorbehalt |

Die Maske ist standardmäßig zugeklappt („Hattest du Sonderfälle?“), damit sie Normalfälle nicht verwirrt.

**Werbungskosten**

| id | Anzeige | Hinweis |
|---|---|---|
| `fahrt` | Fahrtkosten / Pendlerpauschale | meist aus Wochenmuster (8.3) |
| `homeoffice` | Home-Office-Pauschale | meist aus Wochenmuster (8.3) |
| `arbeitsmittel` | Arbeitsmittel | GWG-Hinweis, Anlagenverzeichnis (8.3) |
| `afa` | Abschreibung Arbeitsmittel | nur automatisch aus Anlagenverzeichnis |
| `telefon` | Telefon und Internet | Rechner 20 %, höchstens 20 € je Monat **[Oli prüfen]** |
| `fortbildung` | Fortbildung | |
| `reisekosten` | Dienstreisen / Auswärtstätigkeit | Verpflegungspauschalen **[Oli prüfen]** |
| `bewirtung` | Bewirtung | geschäftlich 70 %, nur Kollegen voll; Anlass, Teilnehmer, Musterbeleg (E-82) **[Oli prüfen]** |
| `berufsverband` | Gewerkschaft und Berufsverbände | **[Oli prüfen]** |
| `bewerbung` | Bewerbungskosten | |
| `umzug` | Beruflicher Umzug | **[Oli prüfen]** |
| `dhh` | Doppelte Haushaltsführung | |
| `konto` | Kontoführungsgebühren | |
| `arbeitgeber_erstattung` | Steuerfreie Erstattung durch Arbeitgeber | wird abgezogen (z. B. Fahrtkostenzuschuss) **[Oli prüfen]** |
| `arbeitskleidung` | Typische Berufskleidung und Reinigung | **[Oli prüfen]** |
| `fachliteratur` | Fachliteratur | **[Oli prüfen]** |
| `arbeitszimmer` | Häusliches Arbeitszimmer (Mittelpunkt) | Jahrespauschale oder tatsächliche Kosten **[Oli prüfen]** |
| `versicherung` | Berufliche Versicherungen (Berufshaftpflicht, Rechtsschutz beruflich) | **[Oli prüfen]** |
| `steuerberatung` | Steuerberatungskosten (beruflicher Anteil) | **[Oli prüfen]** |
| `unfall` | Unfallkosten auf Arbeitsweg oder Dienstreise | **[Oli prüfen]** |
| `uebernachtung_lkw` | Übernachtungspauschale Berufskraftfahrer | **[Oli prüfen]** |
| `sonstiges` | Sonstiges | |

Ziel bei Arbeitnehmern: **möglichst viele eigene Masken**, damit niemand etwas vergisst. Jede Kategorie bekommt einen Satz „Was gehört dazu?“ mit Beispielen.

### 5.2 Vermietung und Verpachtung

Zuerst wird mindestens ein Objekt angelegt. Buchungen hängen immer an einem Objekt. Bei Miteigentum verteilt die App das Ergebnis nach den Anteilen auf die Personen. Bei teilweiser Eigennutzung werden Ausgaben, die das ganze Objekt betreffen, mit dem vermieteten Anteil angesetzt.

| Typ | id | Anzeige |
|---|---|---|
| Einnahme | `miete` | Miete (kalt) |
| Einnahme | `nk_vorauszahlung` | Nebenkostenvorauszahlung |
| Einnahme | `nk_nachzahlung` | Nebenkostennachzahlung des Mieters **[Oli prüfen]** |
| Einnahme | `sonstige_einnahme` | Sonstige Einnahme |
| Ausgabe | `afa` | AfA (automatisch aus Objektdaten, 8.3) |
| Ausgabe | `erhaltung` | Erhaltungsaufwand (zählt für 15-%-Prüfung) |
| Ausgabe | `herstellung` | Herstellungsaufwand (anschaffungsnah) |
| Ausgabe | `schuldzinsen` | Schuldzinsen |
| Ausgabe | `geldbeschaffung` | Geldbeschaffungskosten / Disagio **[Oli prüfen]** |
| Ausgabe | `grundsteuer` | Grundsteuer |
| Ausgabe | `versicherung` | Versicherung |
| Ausgabe | `verwaltung` | Hausverwaltung |
| Ausgabe | `nk_ausgabe` | Umlagefähige Nebenkosten |
| Ausgabe | `nk_erstattung` | Erstattung Nebenkosten an Mieter **[Oli prüfen]** |
| Ausgabe | `fahrt` | Fahrten zum Objekt **[Oli prüfen]** |
| Ausgabe | `sonstige_ausgabe` | Sonstige Ausgabe |

### 5.3 §18 EStG (selbständige Arbeit)

| Typ | id | Anzeige | Hinweis |
|---|---|---|---|
| Einnahme | `honorar` | Honorar / Rechnung | |
| Einnahme | `uebungsleiter` | Übungsleitertätigkeit (§3 Nr. 26) | steuerfrei bis Freibetrag |
| Einnahme | `ehrenamt` | Ehrenamt (§3 Nr. 26a) | steuerfrei bis Freibetrag |
| Einnahme | `sonstige_einnahme` | Sonstige Einnahme | |
| Ausgabe | `arbeitsmittel` | Arbeitsmittel / Ausstattung | GWG-Hinweis |
| Ausgabe | `afa` | Abschreibung | automatisch aus Anlagenverzeichnis |
| Ausgabe | `software` | Software & Tools | |
| Ausgabe | `telefon` | Telefon und Internet (betrieblicher Anteil) | **[Oli prüfen]** |
| Ausgabe | `fahrt` | Fahrtkosten | |
| Ausgabe | `reisekosten` | Reisekosten / Verpflegung | **[Oli prüfen]** |
| Ausgabe | `bewirtung` | Bewirtung (Geschäftsessen) | 70 % abziehbar, Anlass und Teilnehmer, Musterbeleg (E-82) **[Oli prüfen]** |
| Ausgabe | `fortbildung` | Fortbildung | |
| Ausgabe | `fachliteratur` | Fachliteratur | **[Oli prüfen]** |
| Ausgabe | `werbung` | Werbung & Marketing | |
| Ausgabe | `versicherung` | Versicherung (betrieblich) | |
| Ausgabe | `beitraege` | Kammer- und Verbandsbeiträge | **[Oli prüfen]** |
| Ausgabe | `homeoffice_anteil` | Arbeitszimmer / Homeoffice-Anteil | |
| Ausgabe | `sonstige_ausgabe` | Sonstige Betriebsausgabe | |

**Steuerfreie Einnahmen:** Die Übersicht zeigt je Person, wie viel vom Übungsleiter- und vom Ehrenamtsfreibetrag verbraucht ist. Ausgaben, die mit steuerfreien Einnahmen zusammenhängen, wirken nur, soweit sie den Freibetrag übersteigen **[Oli prüfen]**. Dafür kann eine Ausgabe als „gehört zu Übungsleiter/Ehrenamt“ markiert werden.

**Kleinunternehmer (§19 UStG):** Schalter je Person und Jahr. Die App summiert den Umsatz und warnt bei 80 % und 100 % der Grenzen (Vorjahr / laufendes Jahr, Werte in 8.1). Regelbesteuerung mit Umsatzsteuer und Vorsteuer bleibt außen vor. Ist der Schalter aus, zeigt die App einen Hinweis, dass die Umsatzsteuer nicht abgebildet ist.

### 5.4 Private Abzüge (neues Modul V)

Zunächst wird gesammelt; die Berechnung in 6.3 nutzt die Beträge, sobald Phase 5 fertig ist. Jede Kategorie gehört zu einer Gruppe.

| Gruppe | id | Anzeige | Hinweis |
|---|---|---|---|
| Vorsorge | `kv_pv_privat` | Kranken- und Pflegeversicherung (nicht über Lohn) | Basisabsicherung getrennt erfassen **[Oli prüfen]** |
| Vorsorge | `basisrente` | Basisrente (Rürup) | |
| Vorsorge | `riester` | Riester-Beiträge (Altverträge) | Anlage AV |
| Vorsorge | `altersvorsorgedepot` | Altersvorsorgedepot (ab 2027) | Anlage AV, Günstigerprüfung Zulage/Sonderausgabe **[Oli prüfen]** |
| Vorsorge | `sonstige_vorsorge` | Haftpflicht, Unfall, BU, Arbeitslosenvers. | meist durch Höchstbetrag ausgeschöpft |
| Sonderausgaben | `kirchensteuer_gezahlt` | Gezahlte Kirchensteuer (nicht über Lohn) | |
| Sonderausgaben | `kirchensteuer_erstattet` | Erstattete Kirchensteuer | mindert |
| Sonderausgaben | `spende` | Spenden und Mitgliedsbeiträge | |
| Sonderausgaben | `spende_partei` | Spenden an Parteien | §34g |
| Sonderausgaben | `kinderbetreuung` | Kinderbetreuungskosten | je Kind, nur unbar gezahlt |
| Sonderausgaben | `schulgeld` | Schulgeld | je Kind |
| Sonderausgaben | `erstausbildung` | Kosten der ersten Ausbildung | |
| Sonderausgaben | `unterhalt_realsplitting` | Unterhalt an Ex-Partner (Realsplitting) | **[Oli prüfen]** |
| agB | `krankheit` | Krankheitskosten | zumutbare Belastung |
| agB | `pflege` | Pflegekosten | |
| agB | `behinderung` | Behinderten-Pauschbetrag (GdB) | je Person **[Oli prüfen]** |
| agB | `unterhalt_33a` | Unterhalt an bedürftige Angehörige | **[Oli prüfen]** |
| §35a | `haushaltsnahe_dl` | Haushaltsnahe Dienstleistungen | nur Arbeitskosten, unbar |
| §35a | `handwerker` | Handwerkerleistungen | nur Arbeitskosten, unbar |
| §35a | `minijob_haushalt` | Minijob im Haushalt | |

Bei §35a fragt das Formular zusätzlich den Anteil Arbeits-, Fahrt- und Maschinenkosten ab und erinnert daran, dass bar gezahlte Rechnungen nicht zählen. Handwerkerleistungen für ein vermietetes Objekt gehören in Modul III, nicht hierher; die App weist darauf hin.

**Kinder** werden in diesem Modul angelegt (Name, Geburtsdatum, Zuordnung, Monate mit Kindergeld). Sie werden für Kinderbetreuung, Schulgeld, Kinderfreibeträge und die Günstigerprüfung gebraucht.

### 5.5 Kapitalerträge (neu, Teil von Reiter V)

Erfasst wird je Person und Bank die **Jahressteuerbescheinigung** (ähnlich wie bei der Lohnsteuerbescheinigung: Formular nach deren Zeilen, Datei kann abgelegt werden). Felder **[Oli prüfen]**:
- Kapitalerträge gesamt, davon Gewinne aus Aktienveräußerungen, Vorabpauschale
- Verluste aus Aktien und sonstige Verluste (mit Verlustbescheinigung)
- Einbehaltene Kapitalertragsteuer, Soli, Kirchensteuer
- Anrechenbare ausländische Quellensteuer
- Genutzter Sparer-Pauschbetrag (Freistellungsauftrag)
- Kapitalerträge ohne Steuerabzug (z. B. ausländischer Broker, private Darlehen)

Die Übersicht prüft, ob eine Angabe in der Erklärung lohnt: Freistellungsauftrag nicht ausgeschöpft, Günstigerprüfung (§32d Abs. 6), ausländische Quellensteuer, Verlustverrechnung zwischen Banken, Kirchensteuer nicht einbehalten. Die Berechnung (6.3) bezieht Abgeltungsteuer und Günstigerprüfung ein. Das Altersvorsorgedepot gehört in die Vorsorge (Anlage AV), nicht hierher; die App weist darauf hin.

### 5.6 Hinweise beim Erfassen

- **10-Tage-Regel (§11 EStG)** (niedrige Priorität, „schöner Nebeneffekt“): Liegt das Datum zwischen 22.12. und 10.01. und die Kategorie ist Miete, NK-Vorauszahlung, Schuldzinsen, Abo oder Versicherungsbeitrag, erscheint ein kurzer, verständlicher Hinweis mit Beispiel: „Bezahlt am 5. Januar, aber für Dezember? Dann zählt es noch zum alten Jahr.“ Mit einem Tipp lässt sich das Steuerjahr umstellen; „Mehr dazu“ führt in den Leitfaden.
- **GWG:** Arbeitsmittel über der GWG-Grenze (8.1) → Angebot, es ins Anlagenverzeichnis zu übernehmen (8.3).
- **15-%-Grenze:** siehe 8.3.
- **Bar gezahlt** bei §35a → Warnung.

## 6. Übersicht und Steuerberechnung

### 6.1 Jahresaufstellung

Für das gewählte Jahr, je Person und für den Haushalt:

| Zeile | Wert | Zusatzinfo |
|---|---|---|
| II Arbeitslohn | Summe Zeile 3 aller Bescheinigungen | Lohnersatzleistungen getrennt |
| II Werbungskosten | Summe angesetzte Beträge | Vergleich mit Pauschbetrag je Person |
| III VuV je Objekt | Einnahmen − Ausgaben | Anteil je Person bei Miteigentum, 15-%-Ampel |
| IV §18 Gewinn | Einnahmen − Ausgaben | steuerfreie Einnahmen und Freibetrag getrennt; Kleinunternehmer-Ampel |
| V Private Abzüge | je Gruppe | Wirkung nach Höchstbeträgen und zumutbarer Belastung |
| V Kapitalerträge | je Person | Abgeltungsteuer, Hinweise, ob Angabe lohnt |

Negative Ergebnisse in der Warnfarbe. Je Modul ein waagrechtes Balkendiagramm „nach Kategorie“ (nur Kategorien mit Betrag, absteigend). Dazu: Anzahl Buchungen ohne Beleg je Modul, antippbar als Filter; Anzahl Belege im Eingangskorb; nächste Frist (11).

### 6.2 Einkünfte (reine Funktionen in `src/domain/berechnung/`)

Alles je Person; bei Zusammenveranlagung werden die Einkünfte danach zusammengerechnet.
- `einkuenfteArbeitnehmer = arbeitslohn − max(werbungskosten, arbeitnehmerPauschbetrag(jahr))`; der Pauschbetrag höchstens bis zur Höhe des Arbeitslohns.
- `einkuenfteVuv = Σ je Objekt (einnahmen − ausgaben) × Eigentumsanteil`
- `einkuenftePar18 = steuerpflichtige Einnahmen − abziehbare Ausgaben`, mit Freibeträgen §3 Nr. 26/26a
- `summeEinkuenfte` = Summe aller Einkunftsarten inklusive „weitere Einkünfte (geschätzt)“. Verluste werden verrechnet.

### 6.3 Steuerberechnung (Schätzung, so genau wie möglich)

Bleibt deutlich als Schätzung beschriftet. Ablauf (jede Stufe ist eine eigene, getestete Funktion; alle Beträge, Grenzen und Formeln aus `jahreswerte.ts`):

1. Summe der Einkünfte (6.2)
2. − Entlastungsbetrag für Alleinerziehende (§24b), falls zutreffend = Gesamtbetrag der Einkünfte
3. − Sonderausgaben: Unterhalt an geschiedene/getrennt lebende Ehegatten (Realsplitting, mit Zustimmung des Empfängers), Vorsorgeaufwendungen (aus Lohnsteuerbescheinigung und Modul V, mit Höchstbeträgen und Günstigerprüfung), übrige Sonderausgaben mit Höchstbeträgen, mindestens Sonderausgaben-Pauschbetrag
4. − außergewöhnliche Belastungen nach Abzug der zumutbaren Belastung (gestufte Berechnung), Unterhalt an bedürftige Personen (§33a), Behinderten-Pauschbetrag und Pflege-Pauschbetrag
5. = Einkommen; − Kinderfreibeträge, wenn günstiger als Kindergeld (Günstigerprüfung) = zu versteuerndes Einkommen
6. Tarif nach §32a: Grundtarif oder Splittingtarif; Progressionsvorbehalt (§32b); Fünftelregelung (§34) für Abfindungen; Kapitalerträge mit Abgeltungsteuer (§32d) oder Günstigerprüfung
7. − Steuerermäßigungen: §35a, §34g = festzusetzende Einkommensteuer
8. Solidaritätszuschlag mit Freigrenze und Milderungszone; Kirchensteuer 8 % oder 9 % je Bundesland (Bemessungsgrundlage mit Kinderfreibeträgen)
9. Anrechnung: Lohnsteuer, Soli, Kirchensteuer laut Bescheinigungen und Vorauszahlungen
10. Ergebnis: „voraussichtliche Nachzahlung“ (Warnfarbe) oder „voraussichtliche Erstattung“ (grün), aufgeschlüsselt nach ESt, Soli, KiSt

**Steuersätze und Erklärung** (Wunsch Oli, 20.12.2026): Zum Ergebnis zeigt die App
- den **Grenzsteuersatz** (Steuer auf den nächsten verdienten oder abgesetzten Euro, aus der Tarifformel §32a abgeleitet, inkl. Soli und KiSt) mit Satz wie „Jeder weitere Euro Werbungskosten spart dir etwa 0,42 €“,
- den **Durchschnittssteuersatz** (festzusetzende ESt ÷ zu versteuerndes Einkommen) und den persönlichen Steuersatz bezogen auf die Summe der Einkünfte,
- je Stufe eine kurze Erklärung in einfacher Sprache.

**Was fehlt noch? (Spartipps)** (Wunsch Oli, 20.12.2026): Unter der Berechnung eine Liste konkreter, regelbasierter Hinweise aus den eingetragenen Daten, z. B. „Werbungskosten liegen 180 € unter dem Pauschbetrag: Einzelnachweis lohnt sich noch nicht“, „Keine Homeoffice-Tage eingetragen“, „Kontoführungspauschale fehlt“, „Handwerkerrechnungen (§35a) noch nicht erfasst“, „Übungsleiterfreibetrag nicht ausgeschöpft“. Jede Regel steht mit Fundstelle in `src/domain/` und hat Tests. Keine Beratung im Einzelfall; Hinweis bleibt sichtbar.

**Vorauszahlungen** (Wunsch Oli, 20.12.2026): ESt-, Soli- und KiSt-Vorauszahlungen (Datenmodell `JahresEinstellungen`) werden auf der Übersicht in einer eigenen Karte „Vorauszahlungen“ je Quartal eingetragen (10.03., 10.06., 10.09., 10.12.) und in Stufe 9 angerechnet. Die Fristen erscheinen in der Fristenliste (Phase 4).

**Gegenüberstellung der Veranlagungsformen** (Entscheidung Oli): Bei zwei Personen gibt es am Ende der Berechnung einen Schalter bzw. Knopf „Veranlagungsformen vergleichen“. Die App rechnet Zusammen- und Einzelveranlagung nebeneinander und zeigt die Differenz. Sinnvoll erst, wenn alles eingetragen ist; die App sagt das dazu.

Jede Stufe ist in der App aufklappbar, damit man die Rechnung nachvollziehen kann. Die Tarifformeln übernimmt Claude Code wörtlich aus dem Gesetzestext je Jahr; Oli gibt sie frei. Tests mit konkreten Zahlen, abgeglichen mit dem amtlichen Rechner des BMF (Einkommensteuerrechner auf bmf-steuerrechner.de).

## 7. Belege

- **Belegliste** als eigene Tabelle (4). Ein Beleg kann zu mehreren Buchungen gehören (z. B. ein Baumarkt-Bon mit Arbeitsmittel und Privatem), eine Buchung kann mehrere Belege haben.
- **Erst der Beleg:** Langes Drücken auf Plus oder Knopf „Beleg fotografieren“ → Foto → fertig. Der Beleg liegt im **Eingangskorb** und wird später einer Buchung zugeordnet oder als neue Buchung erfasst.
- Quellen: Kamera, Fotomediathek, Dateien (PDF, z. B. Rechnung per Mail) über `expo-document-picker`.
- **Foto direkt beim Erfassen** (Wunsch Oli, 20.12.2026): Im Eintragsformular gibt es den Knopf „Beleg fotografieren“. Eintragen, fotografieren, speichern: fertig. Der Beleg ist sofort mit dem Eintrag verknüpft und erscheint mit Stempel „erfasst“. Der Eingangskorb bleibt für den umgekehrten Weg („erst der Beleg“).
- Gespeichert wird eine **Kopie im App-Speicher**, Fotos verkleinert auf etwa 1.600 px lange Kante, JPEG, gut lesbar; PDF unverändert.
- In der Liste: kleines Vorschaubild oder Stempel „erfasst“. Tippen öffnet Vollbild mit Zoom.
- Löschen einer Buchung fragt, ob die verknüpften Belege mit in den Papierkorb sollen. Belege werden **nie automatisch** gelöscht.
- **Aufbewahrungsfristen:** Die App zeigt je Modul die maßgebliche Frist **[Oli prüfen]**:
  - §18: Aufzeichnungen 10 Jahre, Buchungsbelege 8 Jahre (seit 2025, Bürokratieentlastungsgesetz IV)
  - Überschusseinkünfte über 500.000 € (§147a AO): 6 Jahre
  - Arbeitnehmer und private Vermieter darunter: keine gesetzliche Pflicht; Empfehlung: bis zur Bestandskraft, bei Anschaffungen (Objekt, Anlagen) bis zum Ende der Abschreibung
  - Vor dem endgültigen Löschen aus dem Papierkorb warnt die App, wenn eine Frist noch läuft.

## 8. Jahreswerte, Fristen und Rechner

Alle steuerlichen Werte liegen in `src/domain/jahreswerte.ts`, je Jahr, jeder Wert mit `status: "ungeprueft" | "entwurf" | "geprueft"` und Quelle. Die App zeigt ungeprüfte Werte mit „Wert noch nicht geprüft“ und Entwurfswerte mit „Gesetzentwurf, noch nicht beschlossen“. **Oli prüft und gibt frei.** Jahreswerte werden laufend aktuell gehalten; sobald ein Gesetz verkündet ist, wird aus „entwurf“ „ungeprueft“ und nach Olis Prüfung „geprueft“. Werte für ein neues Jahr kommen per App-Update.

### 8.1 Vorbelegung (Stand Recherche 12.–19.12.2026, **von Oli bestätigt am 19.12.2026**)

Die Werte dieser Tabelle hat Oli bestätigt; sie werden in `jahreswerte.ts` mit Status `geprueft` angelegt. Ausnahmen: Werte mit [Entwurf] bleiben `entwurf`, bis das Gesetz verkündet ist; die Soli-Freigrenze 2027 bleibt leer, bis sie feststeht.


| Wert | 2023 | 2024 | 2025 | 2026 | 2027 |
|---|---|---|---|---|---|
| Arbeitnehmer-Pauschbetrag | 1.230 € | 1.230 € | 1.230 € | 1.230 € | 1.430 € [Entwurf] |
| Entfernungspauschale | 0,30 € bis 20 km, 0,38 € ab 21. km | wie 2023 | wie 2023 | 0,38 € ab 1. km | 0,38 € ab 1. km |
| Höchstbetrag ohne eigenen Pkw | 4.500 € | 4.500 € | 4.500 € | 4.500 € | 4.500 € |
| Homeoffice-Pauschale | 6 €/Tag, max. 1.260 € | wie 2023 | wie 2023 | wie 2023 | wie 2023 |
| Kontoführung (Verwaltungspraxis) | 16 € | 16 € | 16 € | 16 € | 16 € |
| GWG-Grenze (netto) | 800 € | 800 € | 800 € | 800 € | 800 € |
| Übungsleiterfreibetrag | 3.000 € | 3.000 € | 3.000 € | 3.300 € | 3.300 € |
| Ehrenamtspauschale | 840 € | 840 € | 840 € | 960 € | 960 € |
| Kleinunternehmer Vorjahr / lfd. Jahr | 22.000 / 50.000 € | 22.000 / 50.000 € | 25.000 / 100.000 € | wie 2025 | wie 2025 |
| Verpflegung über 8 h / 24 h | 14 / 28 € | 14 / 28 € | 14 / 28 € | 14 / 28 € | 14 / 28 € |
| Grundfreibetrag | 10.908 € | 11.784 € | 12.096 € | 12.348 € | 12.564 € [Entwurf] |
| Soli-Freigrenze (Einzel) | 17.543 € | 18.130 € | 19.950 € | 20.350 € | offen, bis feststeht (Oli) |
| Sonderausgaben-Pauschbetrag | 36 / 72 € | wie 2023 | wie 2023 | wie 2023 | wie 2023 |
| §35a Handwerker | 20 %, max. 1.200 € | wie 2023 | wie 2023 | wie 2023 | 15 %, max. 900 € [Entwurf] |
| §35a haushaltsnahe Dienstleistungen | 20 %, max. 4.000 € | wie 2023 | wie 2023 | wie 2023 | offen |
| Kinderbetreuung | 2/3, max. 4.000 € | 2/3, max. 4.000 € | 80 %, max. 4.800 € | wie 2025 | wie 2025 |
| Sparer-Pauschbetrag | 1.000 / 2.000 € | wie 2023 | wie 2023 | wie 2023 | wie 2023 |
| Altersvorsorgedepot: Zulage | – | – | – | – | 50 % auf erste 360 €, 25 % auf weitere 1.440 €, max. 540 €; Kinderzulage bis 300 € |
| Altersvorsorge: Sonderausgaben-Höchstbetrag §10a | 2.100 € | 2.100 € | 2.100 € | 2.100 € | 2.340 € |

Weitere Werte, die die Berechnung braucht und die Oli liefert bzw. prüft: Tarifformeln §32a je Jahr, Höchstbeträge Vorsorgeaufwendungen, zumutbare Belastung, Kinderfreibeträge und Kindergeld, Soli-Milderungszone, Behinderten-Pauschbeträge, Entlastungsbetrag Alleinerziehende, Zeilenliste der Lohnsteuerbescheinigung, ELSTER-Zeilen (9.3). Für 2027 gilt der Stand des Einkommensteuerreformgesetzes 2027 (Regierungsentwurf, 1. Lesung Bundestag 08.10.2026).

### 8.2 Fristen (von Oli bestätigt am 19.12.2026)

| Frist | Regel |
|---|---|
| Abgabe ohne Berater | 31.07. des Folgejahres (Wochenende/Feiertag → nächster Werktag); VZ 2023: 02.09.2024 |
| Abgabe mit Berater | Ende Februar des übernächsten Jahres; Übergang: VZ 2023 bis 02.06.2025, VZ 2024 bis 30.04.2026 |
| ESt-Vorauszahlungen | 10.03., 10.06., 10.09., 10.12. |
| Freiwillige Erklärung (Antragsveranlagung) | 4 Jahre, z. B. VZ 2022 bis 31.12.2026 |
| Kleinunternehmergrenzen | laufend (5.3) |

### 8.3 Rechner

Rechner füllen das Formular vor oder erzeugen Buchungen; der Nutzer sieht das Ergebnis, bevor gespeichert wird.

- **Wochenmuster Pendler/Homeoffice:** Aus Wochenmuster, Abwesenheiten und Feiertagen des Bundeslandes zählt die App Bürotage und Homeoffice-Tage je Person und Jahr. Pendlerpauschale = Bürotage × Entfernung × Satz des Jahres (mit Staffel), gedeckelt auf 4.500 € ohne eigenen Pkw. Homeoffice = HO-Tage × 6 €, max. 1.260 €. **Grundsatz: je Tag entweder Pendler- oder HO-Pauschale.** Ausnahme: Steht dauerhaft kein anderer Arbeitsplatz zur Verfügung (Schalter im Wochenmuster), darf die HO-Pauschale auch an Tagen mit Fahrt angesetzt werden. Ergebnis: je eine Jahresbuchung `fahrt` und `homeoffice`, Beschreibung z. B. „Pendlerpauschale 25 km × 132 Tage“. Einzelne Tage lassen sich im Kalender umstellen.
- **Kontoführung:** ein Tipp, legt 16 € als `konto` an.
- **Telefon/Internet:** Monatsbetrag × 12 × 20 %, höchstens 20 € je Monat; oder höherer Anteil mit Nachweis. **[Oli prüfen]**
- **GWG und Anlagenverzeichnis:** Bei Arbeitsmitteln über 800 € netto (für Arbeitnehmer und Kleinunternehmer brutto 952 €) schlägt die App vor, das Gerät ins Anlagenverzeichnis zu übernehmen. Die Nutzungsdauer richtet sich **immer nach Gesetz bzw. amtlicher AfA-Tabelle und BMF-Schreiben**: Computer, Notebooks, Tablets, Peripherie und Software 1 Jahr (BMF-Schreiben zu digitalen Wirtschaftsgütern, Wahlrecht beachten); Smartphones fallen **nicht** darunter, für sie gilt laut AfA-Tabelle 5 Jahre. Die Liste der Geräteklassen liegt in `jahreswerte.ts`. **[Oli prüfen: Liste]**
- **AfA Gebäude:** Bemessungsgrundlage = (Kaufpreis + Anschaffungsnebenkosten) × Gebäudeanteil × vermieteter Anteil. Gebäudeanteil: **steht im Kaufvertrag eine Aufteilung, gilt diese; sonst das Ergebnis der BMF-Arbeitshilfe zur Kaufpreisaufteilung** (Stand Februar 2026, die App verlinkt die BMF-Seite), oder ein Gutachten. Satz lt. Gesetz nach Fertigstellung: vor 1925 2,5 %, 1925–2022 2 %, ab 2023 3 %. Erstes Jahr monatsgenau. Degressive und Sonder-AfA vorerst nicht. Ergebnis: jährliche Buchung `afa` je Objekt. Hinweis auf geplanten §6f EStG (JStG 2026, Entwurf). **[Oli prüfen]**
- **15-%-Prüfung (anschaffungsnaher Herstellungsaufwand):** Ist ein Kaufdatum hinterlegt, summiert die App Erhaltungsaufwand netto (ohne USt) in den ersten drei Jahren ab Anschaffung und vergleicht mit 15 % der Gebäude-Anschaffungskosten. Hinweis bei 80 % („Grenze bald erreicht“) und bei 100 % („Aufwand wird voraussichtlich Herstellungskosten, nur über AfA“). Jährlich übliche Erhaltungsarbeiten bleiben außen vor; dafür gibt es ein Häkchen „jährlich üblich“. **[Oli prüfen]**
- **Verpflegungsmehraufwand:** Abwesenheit in Stunden/Tagen × Pauschale, für Reisekosten und doppelte Haushaltsführung (erste drei Monate). **[Oli prüfen]**

## 9. Export, Weitergabe und Datensicherung

### 9.1 Excel und PDF
- **Excel** (`xlsx`): ein Blatt je Einkunftsart, Blatt „Private Abzüge“, Blatt „Anlagen“, Blatt „Übersicht“ mit Berechnung. Spalten: Datum, Steuerjahr, Person, Typ, Kategorie, ELSTER-Anlage/Zeile, Beschreibung, Betrag, Anteil, angesetzter Betrag (Zahlen, nicht Text), Beleg vorhanden, Beleg-Verweis, Objekt (nur VuV). Dateiname `Steuerakte_<Jahr>.xlsx`.
- **PDF** (`expo-print`): Jahresbericht mit Hinweis „kein amtliches Dokument“, je Modul Summen und Einzelposten, Berechnung Schritt für Schritt, optional Belegfotos als Anhang.

### 9.2 Steuerberater-Paket
Eine ZIP-Datei je Jahr: PDF, Excel und alle Belege, Dateinamen nach dem Muster `<Datum>_<Modul>_<Kategorie>_<Betrag>.jpg`, Ordner je Modul. Weitergabe über das Teilen-Menü.

### 9.3 ELSTER-Zuordnung
Jede Kategorie trägt je Jahr die Anlage und Zeile, in die der Betrag gehört (z. B. „Anlage N, Zeile …“). Übersicht, Excel und PDF zeigen sie an. Die Zeilen ändern sich jährlich und werden von Oli gepflegt. **[Oli prüfen]**

### 9.4 Ausblick: Datei für DATEV und Co.
Später prüfen: Export im DATEV-Format (dokumentiertes Importformat für Buchungsstapel) für Steuerberater. Für ELSTER gibt es für Privatpersonen keinen vergleichbaren Datei-Import; die ELSTER-Zuordnung (9.3) erleichtert das Abtippen.

### 9.5 Datensicherung
- Export aller Daten und Belege als eine Datei (ZIP mit JSON und Dateien), optional mit Passwort verschlüsselt; Import auf einem neuen Gerät.
- Hinweis in den Einstellungen, wann zuletzt gesichert wurde; Erinnerung, wenn länger als 30 Tage her (11).
- Prüfen und dokumentieren, ob App-Daten im iCloud- bzw. Google-Geräte-Backup enthalten sind.

## 10. Sicherheit und Datenschutz

- Alle Daten bleiben auf dem Gerät. Kein Server, kein Konto, keine Analyse- oder Werbe-SDKs (bis Phase 8).
- **App-Sperre:** Face ID / Touch ID / Fingerabdruck (`expo-local-authentication`) oder eigener Code. Sperre nach einstellbarer Zeit im Hintergrund. Im App-Umschalter wird der Inhalt verdeckt.
- Datenschutzhinweis in der App; Datenschutzangaben in den Stores („Daten werden nicht erfasst“, solange alles lokal bleibt).
- **Abgrenzung:** Die App ist eine Organisations- und Rechenhilfe, keine Steuerberatung und keine Hilfeleistung in Steuersachen im Einzelfall. Hinweis in Übersicht, Steuerberechnung, Leitfaden und Store-Beschreibung. Je genauer die Berechnung, desto deutlicher der Hinweis. **[Oli prüfen: Text, ggf. Abgrenzung zum StBerG fachlich prüfen lassen]**

## 11. Erinnerungen und Fristen

Lokale Benachrichtigungen (`expo-notifications`, ohne Server), jede einzeln abschaltbar:
- Monatlich: „Belege nachtragen?“, mit Anzahl im Eingangskorb
- Dezember: Jahresend-Hinweise (z. B. Ausgaben vorziehen, 10-Tage-Regel, Freibeträge Übungsleiter)
- Abgabefristen (8.2), 4 Wochen und 1 Woche vorher
- ESt-Vorauszahlungen, eine Woche vorher
- Ablauf der Frist für freiwillige Erklärungen (z. B. „Erklärung 2022 nur noch bis 31.12.2026 möglich“)
- Datensicherung älter als 30 Tage
Die Übersicht zeigt die nächste Frist auch ohne Benachrichtigung.

## 12. Gestaltung und Barrierefreiheit

Design Nr. 1 „Champagner & Nachtblau“ (Olis Wahl 23.12.2026, E-78; ersetzt Papier/Braun, Blau und Depot-Cockpit): warmes Elfenbein als Hintergrund, weiße Karten ohne Rahmen mit runden Ecken (18), dunkle Kopfkarte in Nachtblau, Hauptknöpfe in Champagner mit nachtblauer Schrift, hervorgehobene Wörter in Gold („Deine **Belege**“), aktive Auswahl als nachtblaue Pille, breite fette Überschriften und große Zahlen. Kein Braun: Gold nur für einzelne Wörter. Je Modul bleibt eine Akzentfarbe (Kartenrand, Umrandungen), Reiter mit römischen Ziffern, Stempel „erfasst“ bei Einträgen mit Beleg.

Farben hell (Dunkelmodus und Prüfung der Kontraste in `src/ui/theme.ts` bzw. `src/ui/__tests__/theme.test.ts`):

| Token | Wert | Verwendung |
|---|---|---|
| `paper` | `#faf6ec` | Hintergrund (Elfenbein) |
| `paperRaised` | `#ffffff` | Karten, Pillen |
| `ink` | `#14213d` | Text (Nachtblau) |
| `inkSoft` | `#525a6b` | Nebentext |
| `hairline` | `#e2dfd7` | Linien |
| `nachtblau` | `#14213d` | Kopfkarte, aktive Auswahl (Schrift weiß; im Dunkelmodus ist die Auswahl Champagner, damit sie sich abhebt) |
| `champagner` | `#e9d29b` | Hauptknöpfe (Schrift `#14213d`) |
| `betont` | `#8a6a1f` | hervorgehobene Wörter |
| `gold` | `#23507a` | Arbeitnehmer (dunkles Blau; Name historisch) |
| `forest` | `#3f6b55` | Vermietung (Salbei) |
| `slate` | `#2d6870` | §18 EStG (Petrol) |
| `plum` | `#65588a` | Private Abzüge |
| `seal` | `#b0362a` | Stempel, Warnungen, Ausgaben |

Schriften (über `@expo-google-fonts`): Space Grotesk für Überschriften und Beträge, Inter für Text.

**Beleg im Mittelpunkt (Oli 23.12.2026):** Die Übersicht beginnt mit der Karte „Deine Belege“ (erfasste Ausgaben, mit/ohne Beleg, Eingangskorb) und dem Knopf „Beleg erfassen“. Die Schnellerfassung fragt nur Foto/PDF, Betrag, Datum, Bereich, Kategorie (bei Vermietung das Objekt, bei zwei Personen die Person); alles Weitere im vollen Formular. **Zwei Versionen aus einem Code:** Einstellung „Ansicht“ (Nur Belege / Voll); die kostenlose Beleg-App entsteht mit `EXPO_PUBLIC_VARIANTE=belege` (EAS-Profil `belege`, eigener Name und Bundle-ID `de.steuerakte.belege`) und zeigt nur Erfassen, Listen und Export.

**Übersicht kurz und klar (Oli 23.12.2026, E-79):** Erläuterungen stehen hinter einem Info-Zeichen. Reihenfolge: „Deine Belege“, Warn-Knopf „Was fehlt noch?“ (öffnet die Liste), Tipp, zuletzt erfasst, Export, Steuer, Fristen (freiwillig letztmals / Pflichtabgabe / Vorauszahlung), „Deine Einkünfte“ mit einem Knopf je Einkunftsart (Paragraf sichtbar) und Gesamt. Arbeitnehmer-Reiter: Seite „Homeoffice oder Arbeitszimmer?“ mit Prüfung der Voraussetzungen und Vergleich.

**Barrierefreiheit:** dynamische Schriftgröße des Systems wird unterstützt, alle Bedienelemente mit VoiceOver/TalkBack-Beschriftung, Kontrast mindestens WCAG AA, Farbe nie als einziges Signal (Nachzahlung/Erstattung auch als Text), Tippflächen mindestens 44 × 44 pt. Bedienbar mit einer Hand, Beleg in unter 20 Sekunden erfasst.

## 13. Phasen

Jede Phase endet mit einer App, die in Expo Go startet, Tests, die grün sind, einer **unabhängigen Prüfung durch einen separaten KI-Prüfer** (Regel in `CLAUDE.md`, Abschnitt „Unabhängige Prüfung“) mit kurzer Zusammenfassung für Oli, und einem Git-Commit. Die Prüfung gilt auch für jede kleinere Code-Änderung zwischen den Phasen.

**Phase 1: Grundgerüst, Haushalt, Werbungskosten**
Expo-Projekt (TypeScript, Expo Router), Tab-Leiste, Kopfzeile mit Jahres- und Personenwahl, SQLite mit Migration 1 (Datenmodell aus Abschnitt 4, soweit für Phase 1 nötig, aber Personen und Anteil von Anfang an), Kategorien, erster Start (Haushalt, Module), Modul Arbeitnehmer: Werbungskosten anlegen, bearbeiten, duplizieren, löschen (Papierkorb), Liste mit Suche, Summe. Jest mit ersten Tests. Nach Olis Test (20.12.2026) zusätzlich: einfache Rechenhilfe für Pendler- und Homeoffice-Pauschale im Formular (km × Tage × Satz aus `jahreswerte.ts`); das Wochenmuster mit Kalender bleibt Phase 4.
Abnahme: Oli legt für zwei Personen je 5 Einträge an, schließt die App komplett, öffnet sie wieder, alles ist da; ein gelöschter Eintrag lässt sich aus dem Papierkorb zurückholen.

**Phase 2: Vermietung, §18, Wiederholungen, Übersicht**
Objekte (mit Eigentumsanteilen und Kaufdaten), Modul VuV, Modul §18 mit steuerfreien Einnahmen und Kleinunternehmer-Ampel, Serien, Lohnsteuerbescheinigung als Formular, Übersicht mit Jahresaufstellung (6.1) und Einkünften (6.2) mit Tests, Diagramme, 10-Tage-Hinweis.
Abnahme: Summen in der Übersicht stimmen mit Olis Excel-Nachrechnung überein, auch mit Miteigentum und Serie.

**Phase 3: Belege und Export**
Belegliste, Eingangskorb („erst der Beleg“), Kamera, Mediathek, PDF-Dateien, Vollbild, Filter „ohne Beleg“, Excel, PDF, Steuerberater-Paket, Aufbewahrungsfristen.
Abnahme: Excel öffnet sauber auf dem Mac, Beträge sind Zahlen; ein Foto lässt sich zwei Buchungen zuordnen; ZIP enthält alle Belege.

**Phase 4: Jahreswerte, Fristen, Rechner, Leitfaden**
`jahreswerte.ts` 2023–2027 mit Status, Fristen, Wochenmuster mit Kalender, Rechner (8.3: AfA Gebäude, 15-%-Prüfung, Anlagenverzeichnis, GWG, Telefon, Kontoführung, Verpflegung), ELSTER-Zuordnung, Leitfaden (14).
Abnahme: Oli prüft alle Werte und Texte und setzt den Status auf „geprueft“.

**Phase 5: Private Abzüge und vollständige Steuerberechnung**
Reiter V mit Abzügen, Kindern und Kapitalerträgen, besondere Lohnfälle, Steuerberechnung 6.3 (Tarif, Splitting, Progressionsvorbehalt, Fünftelregelung, Abgeltungsteuer und Günstigerprüfung, Soli, KiSt, Vorsorge inkl. Altersvorsorgedepot, Realsplitting, agB inkl. §33a und Behinderten-Pauschbetrag, Alleinerziehende, §35a, Günstigerprüfung Kinder), Gegenüberstellung der Veranlagungsformen, Tests.
Abnahme: Für mindestens 5 erfundene Testfälle stimmt das Ergebnis mit dem BMF-Einkommensteuerrechner auf den Euro überein.

**Phase 6: Beta**
Datensicherung und Import, App-Sperre, Erinnerungen, Einstellungen komplett, App-Icon und Startbild, Datenschutzhinweis, Barrierefreiheit prüfen, Bau über EAS, TestFlight und Google Play (geschlossener Test).
Abnahme: mindestens 12 Tester haben die App 14 Tage installiert.

**Phase 7 (danach, nur nach Olis Entscheidung): Lohnsteuerbescheinigung auslesen**
Hochgeladene Bescheinigung (PDF oder Foto) wird automatisch in die Zeilen übernommen; Oli bestätigt jeden Wert. Vorher entscheidet Oli den Weg: Texterkennung auf dem Gerät (Daten bleiben lokal, braucht einen eigenen Development Build statt Expo Go) oder über einen Online-Dienst (bequemer, Daten verlassen das Gerät, Datenschutz anpassen).

**Phase 8 (später, nur nach Olis Entscheidung): Sync und Erweiterungen**
Login und Synchronisierung über Supabase, Region Frankfurt, Row Level Security, Kontolöschung in der App, Datenschutzerklärung anpassen. Weitere Kandidaten: DATEV-Export (9.4), BMF-Arbeitshilfe zur Kaufpreisaufteilung in der App nachbauen, Modul Renten (Anlage R).

## 14. Leitfaden

Aufbau: oben ein **Schnellcheck** mit einer Karte je Modul und grünen „Ja“- sowie roten „Nein“-Chips, darunter aufklappbare Tipps als Stichpunkte. Texte in `src/content/leitfaden.ts`, damit Oli sie ohne Code-Kenntnisse ändern kann. Formulare verlinken direkt auf den passenden Tipp. Geänderte oder neue Texte sind mit *(neu)* markiert. **[Oli prüfen: alle Texte]**

### Schnellcheck

| Karte | Ja | Nein |
|---|---|---|
| Arbeitnehmer | Arbeitsweg, Home-Office-Tage, Fachliteratur & Kurse, Bewerbungsfahrten | Alltagskleidung, Rein private Anschaffungen |
| Vermietung | Darlehenszinsen, Reparaturen, Hausverwaltung, Grundsteuer | Tilgung, Private Renovierungswünsche |
| §18 EStG | Arbeitsmittel, Software, Kundenfahrten, Werbung | Privatanteil gemischter Kosten, Lebenshaltung |
| Private Abzüge *(neu)* | Spenden, Handwerkerlohn, Kinderbetreuung, Krankheitskosten | Bar bezahlte Handwerker, Materialkosten bei §35a |

### Arbeitnehmer
**Fahrtkosten / Pendlerpauschale**
- Einfache Entfernung Wohnung → erste Tätigkeitsstätte zählt, egal mit welchem Verkehrsmittel.
- *(neu)* Pro Arbeitstag gilt grundsätzlich entweder die Pendlerpauschale oder die Homeoffice-Pauschale. Wer z. B. drei Tage ins Büro fährt und zwei Tage zu Hause arbeitet, setzt drei Tage Pendlerpauschale und zwei Tage Homeoffice-Pauschale an.
- *(neu)* Ausnahme: Steht für die Tätigkeit dauerhaft kein anderer Arbeitsplatz zur Verfügung, ist die Homeoffice-Pauschale auch an Tagen möglich, an denen man zusätzlich zur Arbeitsstätte fährt.
- Keine Belege nötig, nur Tage bzw. Kilometer angeben.
- Ab 2026 gilt 0,38 € ab dem ersten Kilometer.

**Home-Office-Pauschale vs. Arbeitszimmer**
- Tagespauschale: keine Anforderungen an den Raum.
- Eigenes Arbeitszimmer (fast nur beruflich genutzt, abgetrennt) lohnt sich nur, wenn es Mittelpunkt der gesamten Tätigkeit ist — betrifft die wenigsten.

**Arbeitsmittel & Fortbildung**
- Ja: Fachliteratur, Berufskleidung, Laptop/Zubehör (anteilig bei Mischnutzung), Fortbildung inkl. Fahrt & Übernachtung.
- Nein: rein private Anschaffungen ohne Berufsbezug.
- *(neu)* Bis 800 € netto (952 € brutto) sofort absetzbar. Teurere Geräte werden über die Nutzungsdauer verteilt.
- *(neu)* Computer, Notebook, Tablet und Software dürfen mit einer Nutzungsdauer von einem Jahr angesetzt werden. **Smartphones gehören nicht dazu:** Für sie gilt die AfA-Tabelle mit 5 Jahren.
- *(neu)* Bei privater Mitnutzung nur der berufliche Anteil. Für Telefon und Internet gibt es ohne Einzelnachweis eine Vereinfachung (20 %, höchstens 20 € im Monat).

**Bewerbung & doppelte Haushaltsführung**
- Bewerbungskosten zählen auch bei Absage — Fotos, Fahrten, Mappen.
- Zweiter Haushalt aus beruflichem Anlass: Miete, Fahrten, in den ersten drei Monaten auch Verpflegungsmehraufwand.

**Pauschbetrag im Blick behalten**
- Wird automatisch angesetzt — Einzelnachweis lohnt sich erst darüber. Bei Ehepaaren gilt er für jeden Arbeitnehmer einzeln.
- Die Übersicht in dieser Akte zeigt dir das direkt an.

### Vermietung & Verpachtung
**Erhaltungs- vs. Herstellungsaufwand**
- Erhaltungsaufwand (laufende Reparaturen) → sofort in voller Höhe absetzbar.
- Renovierung in den ersten 3 Jahren netto über 15 % der Gebäude-Anschaffungskosten → gilt als Herstellungskosten, nur über AfA verteilt.
- *(neu)* Die Akte rechnet mit, sobald Kaufdatum und Kaufpreisaufteilung beim Objekt hinterlegt sind, und warnt bei 80 % der Grenze.

**AfA und Kaufpreisaufteilung**
- Gebäude linear über die Nutzungsdauer, Grund und Boden nicht.
- *(neu)* Steht im Kaufvertrag eine plausible Aufteilung, gilt sie. Sonst hilft die Arbeitshilfe des BMF zur Kaufpreisaufteilung.
- *(neu)* Satz je nach Fertigstellung: vor 1925 2,5 %, bis 2022 2 %, ab 2023 3 %.

**Schuldzinsen & Finanzierung**
- Zinsen für Finanzierung des Objekts: Werbungskosten. Tilgung: nicht.
- Disagio/Damnum: sofort oder über die Zinsbindung verteilt absetzbar.

**Umlagefähige Nebenkosten**
- Vorauszahlung = Einnahme, tatsächliche Kosten = Ausgabe — beide Seiten sauber erfassen, damit sie sich am Jahresende gegenüberstehen.

**Zahlungen um den Jahreswechsel** *(neu)*
- Regelmäßig wiederkehrende Zahlungen (z. B. Miete, Zinsen), die bis zu 10 Tage vor oder nach dem Jahreswechsel fällig sind und gezahlt werden, gehören in das Jahr, zu dem sie wirtschaftlich gehören (§11 EStG).
- Beispiel: Dezembermiete geht am 5. Januar ein → Einnahme im alten Jahr.

### §18 EStG — Selbständige Nebentätigkeit
**Einnahmen-Überschuss-Rechnung**
- Gewinn = Betriebseinnahmen − Betriebsausgaben, im Zeitpunkt des Zu-/Abflusses (Anlage EÜR zur Anlage S).
- Keine Bilanzierung nötig in diesem Umfang.

**Freiberuflich oder gewerblich?**
- §18 gilt für Katalogberufe (beratend, schriftstellerisch, unterrichtend u. ä.).
- Ohne diesen Bezug: eher Gewerbebetrieb (§15) mit Gewerbesteuerpflicht — im Zweifel kurz prüfen.

**Übungsleiter und Ehrenamt** *(neu)*
- Nebenberufliche Tätigkeit als Übungsleiter, Ausbilder, Betreuer: steuerfrei bis 3.300 € im Jahr (ab 2026).
- Sonstiges Ehrenamt für gemeinnützige Einrichtungen: steuerfrei bis 960 € im Jahr (ab 2026).
- Ausgaben dazu wirken nur, soweit sie den Freibetrag übersteigen.

**Kleinunternehmerregelung (§19 UStG)**
- Bei geringem Umsatz keine Umsatzsteuer auf Rechnungen, aber auch kein Vorsteuerabzug.
- Seit 2025: Vorjahresumsatz höchstens 25.000 €, laufendes Jahr höchstens 100.000 €. Die Akte warnt rechtzeitig.

**Typische Betriebsausgaben**
- Arbeitsmittel, Software-Abos, Fachliteratur, Kundenfahrten, Fortbildung, Werbung.
- Gemischt genutzte Dinge (z. B. Laptop) nur anteilig ansetzen.

### Private Abzüge *(neu)*
**Handwerker und haushaltsnahe Dienstleistungen (§35a)**
- Begünstigt sind nur Arbeits-, Fahrt- und Maschinenkosten, nicht das Material. Die Rechnung muss den Anteil ausweisen.
- Nur unbar bezahlt (Überweisung). Bar bezahlt zählt nicht.
- Die Steuer sinkt direkt um 20 % der Kosten (Handwerker höchstens 1.200 €). Ab 2027 sind 15 % und höchstens 900 € geplant.

**Krankheitskosten**
- Zählen erst oberhalb der zumutbaren Belastung, die vom Einkommen und der Familie abhängt. Die Akte rechnet sie aus.

**Spenden**
- Bis 300 € reicht der Kontoauszug, darüber braucht es eine Zuwendungsbestätigung.

### Aufzeichnungspflichten allgemein
**Belege & Aufbewahrung**
- Für Arbeitnehmer und private Vermieter gibt es keine gesetzliche Aufbewahrungspflicht — aber Belege griffbereit halten bis zur Bestandskraft des Bescheids, bei Anschaffungen bis zum Ende der Abschreibung.
- *(neu)* Wer Überschusseinkünfte (z. B. Lohn, Vermietung, Kapital) von mehr als 500.000 € im Jahr hat, muss Aufzeichnungen und Unterlagen 6 Jahre aufbewahren (§147a AO).
- *(neu)* Bei selbständiger Tätigkeit (§18): Aufzeichnungen 10 Jahre, Buchungsbelege seit 2025 8 Jahre.
- Am einfachsten: zeitnah digitalisieren und direkt hier in der Akte ablegen, statt im Frühjahr zu suchen.

## 15. Offene Prüfpunkte für Oli

Entschieden am 19.12.2026: Arbeitslohn über Lohnsteuerbescheinigung plus Maske für Sonderfälle; möglichst viele Kategorien bei Arbeitnehmern; 10-Tage-Hinweis mit niedriger Priorität und einfachem Text; Ausgaben bei Übungsleiter/Ehrenamt nur über dem Freibetrag; Telefon-Rechner 20 %/20 €; Gegenüberstellung der Veranlagungsformen am Ende; Kapitalerträge als festes Modul, Renten später; Alleinerziehende, Behinderten-Pauschbetrag, §33a und Realsplitting in Phase 5.

Noch offen (vor den jeweiligen Phasen; Claude Code entscheidet diese Punkte nicht):

1. Die in 8.1 unter der Tabelle genannten weiteren Werte (Tarifformeln, Vorsorge-Höchstbeträge usw.) (vor Phase 4/5). Tabelle 8.1 und Fristen 8.2 sind bestätigt.
2. Alle mit [Oli prüfen] markierten Kategorien in 5.1 bis 5.5, besonders die neuen Arbeitnehmer-Kategorien (vor Phase 1 bzw. 2 und 5).
3. Liste der Geräteklassen mit Nutzungsdauer (vor Phase 4).
4. Felder der Jahressteuerbescheinigung (5.5) und Zeilen der Lohnsteuerbescheinigung (vor Phase 2 bzw. 5).
5. Hinweistext „keine Steuerberatung“ und Abgrenzung zum StBerG (vor Phase 6).
6. ELSTER-Zeilen je Kategorie und Jahr (vor Phase 4).
7. Weg für das Auslesen der Lohnsteuerbescheinigung (vor Phase 7).

## 16. Was gegenüber dem Prototyp anders werden muss

| Im Prototyp | In der App |
|---|---|
| Speicher im Chat-Artifact unzuverlässig, Daten waren nach dem Schließen weg | SQLite, jeder Schreibvorgang geprüft, sichtbare Fehlermeldung |
| Einträge nur löschbar | Bearbeiten, Duplizieren, Löschen mit Papierkorb |
| Pauschbetrag 1.230 € fest im Code | `jahreswerte.ts` je Jahr mit Status, von Oli freigegeben |
| Drei Steuersätze, Verluste je Einkunftsart auf 0 gesetzt | Tarif nach §32a, Grund- und Splittingtarif, Verluste verrechnet |
| Keine einbehaltene Lohnsteuer in der Schätzung | Lohnsteuerbescheinigung je Person, Lohnsteuer, Soli, KiSt angerechnet |
| Nur eine Person | Einzel- und Zusammenveranlagung, Personen A/B |
| Pendler- und Homeoffice-Betrag selbst ausrechnen | Wochenmuster und Rechner |
| Belegfoto nur als kleine Vorschau (340 px), ein Foto je Eintrag | Lesbare Kopie (~1.600 px), mehrere Belege, eigene Belegliste, Eingangskorb |
| Beleg nur bei Ausgaben | Bei allen Buchungen |
| Drucken/PDF ging in der veröffentlichten Version nicht | PDF über `expo-print`, Steuerberater-Paket |
| Keine Sicherung | Sicherung und Import als Datei, optional verschlüsselt |
| Alle Reiter für alle Nutzer | Module beim ersten Start wählbar |
| Keine privaten Abzüge | Modul V Private Abzüge |
| Kein Schutz | App-Sperre |
