/**
 * Export (SPEC 9): Excel, PDF-Jahresbericht und Steuerberater-Paket (ZIP) für das gewählte Jahr.
 * Dateien entstehen im Cache-Ordner der App und werden über das Teilen-Menü weitergegeben
 * (z. B. „In Dateien sichern“ oder an den Steuerberater). Nichts wird automatisch hochgeladen.
 */
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Platform, ScrollView } from 'react-native';
import type { Datenbestand } from '../domain/berechnung/einkuenfte';
import { heuteIso } from '../domain/datum';
import { ladeBelegeFuerJahre } from '../db/belege';
import { ladeLohnsteuerbescheinigungen } from '../db/lohnsteuer';
import { ladeObjekte } from '../db/objekte';
import { ladeBuchungenJahre } from '../db/repository';
import { erstelleBericht } from '../export/bericht';
import { ladeWirtschaftsgueter } from '../db/anlagen';
import { erstelleExcel, excelBytes } from '../export/excel';
import { paketInhalt, paketZip } from '../export/paket';
import { useApp } from '../ui/AppZustand';
import { belegDatei } from '../ui/belegDateien';
import { fehlerText } from '../ui/daten';
import { Karte, KeineBeratung, Knopf, Meldung, T } from '../ui/komponenten';
import { useFarben } from '../ui/theme';

type Art = 'excel' | 'pdf' | 'paket';

const MIME: Record<Art, { mimeType: string; UTI: string }> = {
  excel: { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', UTI: 'org.openxmlformats.spreadsheetml.sheet' },
  pdf: { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' },
  paket: { mimeType: 'application/zip', UTI: 'public.zip-archive' },
};

function schreibeCache(name: string, bytes: Uint8Array): File {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(bytes);
  if (!f.exists || f.size !== bytes.length) throw new Error(`Die Datei ${name} konnte nicht vollständig gespeichert werden.`);
  return f;
}

async function pdfBytes(html: string): Promise<Uint8Array> {
  const { uri } = await Print.printToFileAsync({ html });
  const f = new File(uri);
  const b = f.bytesSync();
  try {
    f.delete(); // Nur die Zwischendatei von expo-print im Cache
  } catch {
    // Der Cache wird vom System geleert; kein Datenverlust.
  }
  return b;
}

export default function ExportSeite() {
  const f = useFarben();
  const { umgebung, jahr, haushalt, einstellungen } = useApp();
  const [laeuft, setLaeuft] = useState<Art | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: 'fehler' | 'info' } | null>(null);

  const ausfuehren = async (art: Art) => {
    if (!haushalt) return;
    setLaeuft(art);
    setMeldung(null);
    try {
      if (Platform.OS === 'web') throw new Error('Der Export funktioniert nur in der App auf dem Handy oder Tablet.');
      if (!(await Sharing.isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
      const [buchungen, lstb, objekte, anlagen] = await Promise.all([
        ladeBuchungenJahre(umgebung.db, [jahr]),
        ladeLohnsteuerbescheinigungen(umgebung.db, jahr),
        ladeObjekte(umgebung.db, true),
        ladeWirtschaftsgueter(umgebung.db),
      ]);
      const d: Datenbestand = { buchungen, lstb, objekte };
      const module = einstellungen.aktiveModule;
      let datei: File;
      let hinweis = '';
      if (art === 'excel') {
        datei = schreibeCache(`Steuerakte_${jahr}.xlsx`, excelBytes(erstelleExcel(d, haushalt, jahr, module, anlagen)));
      } else if (art === 'pdf') {
        datei = schreibeCache(`Steuerakte_${jahr}.pdf`, await pdfBytes(erstelleBericht(d, haushalt, jahr, module, heuteIso())));
      } else {
        const belege = await ladeBelegeFuerJahre(umgebung.db, [jahr]);
        const excel = excelBytes(erstelleExcel(d, haushalt, jahr, module, anlagen));
        const pdf = await pdfBytes(erstelleBericht(d, haushalt, jahr, module, heuteIso()));
        const inhalt = paketInhalt(jahr, excel, pdf, belege, buchungen, (name) => {
          const b = belegDatei(name);
          return b.exists ? b.bytesSync() : null;
        });
        datei = schreibeCache(`Steuerakte_${jahr}_Steuerberater.zip`, paketZip(inhalt));
        hinweis = inhalt.fehlend.length
          ? ` Achtung: ${inhalt.fehlend.length} Belegdatei(en) fehlen im Speicher der App und sind nicht im Paket.`
          : ` Enthält ${inhalt.belegPfade.length} Belegdatei(en).`;
      }
      await Sharing.shareAsync(datei.uri, { ...MIME[art], dialogTitle: `Steuerakte ${jahr}` });
      setMeldung({ text: `Datei erstellt.${hinweis}`, art: hinweis.startsWith(' Achtung') ? 'fehler' : 'info' });
    } catch (e) {
      setMeldung({ text: `Export fehlgeschlagen: ${fehlerText(e)}`, art: 'fehler' });
    } finally {
      setLaeuft(null);
    }
  };

  return (
    <ScrollView style={{ backgroundColor: f.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
      <T art="titel">Export {jahr}</T>
      <T art="klein">Die Datei wird auf dem Gerät erstellt. Danach wählst du im Teilen-Menü, wohin sie soll, zum Beispiel „In Dateien sichern“ oder Mail.</T>
      {meldung ? <Meldung text={meldung.text} art={meldung.art} /> : null}
      <Karte>
        <T art="textFett">Excel-Tabelle</T>
        <T art="klein">Ein Blatt je Einkunftsart, dazu Übersicht, Lohnsteuer und Objekte. Beträge sind echte Zahlen, du kannst damit rechnen.</T>
        <Knopf titel="Excel erstellen" symbol="grid" beschaeftigt={laeuft === 'excel'} deaktiviert={laeuft !== null} onPress={() => ausfuehren('excel')} />
      </Karte>
      <Karte>
        <T art="textFett">PDF-Jahresbericht</T>
        <T art="klein">Übersicht der Einkünfte und alle Einträge mit Hinweis, wo ein Beleg fehlt.</T>
        <Knopf titel="PDF erstellen" symbol="file-text" beschaeftigt={laeuft === 'pdf'} deaktiviert={laeuft !== null} onPress={() => ausfuehren('pdf')} />
      </Karte>
      <Karte>
        <T art="textFett">Steuerberater-Paket</T>
        <T art="klein">ZIP-Datei mit Excel, PDF und allen Belegen des Jahres, sortiert nach Einkunftsart und benannt nach Datum, Kategorie und Betrag.</T>
        <Knopf titel="Paket erstellen" symbol="package" beschaeftigt={laeuft === 'paket'} deaktiviert={laeuft !== null} onPress={() => ausfuehren('paket')} />
      </Karte>
      <KeineBeratung />
    </ScrollView>
  );
}
