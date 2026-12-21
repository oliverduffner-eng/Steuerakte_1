/**
 * Datensicherung auf dem Gerät: ZIP erstellen und teilen (z. B. in „Dateien“/iCloud sichern),
 * Sicherung aus der Dateien-App wählen und einspielen.
 * Vor dem Einspielen wird der aktuelle Datenbank-Stand automatisch im App-Speicher gesichert
 * (Ordner „sicherungen“); Belegdateien bleiben ohnehin erhalten und werden nur ergänzt.
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { Umgebung } from '../db/repository';
import { SpeicherFehler } from '../db/schnittstelle';
import { entpackeSicherung, leseSicherung, sicherungZip, spieleSicherungEin, uebersicht, type Sicherung, type SicherungUebersicht } from '../db/sicherung';
import { belegDatei } from './belegDateien';

function nurAufGeraet() {
  if (Platform.OS === 'web') {
    throw new SpeicherFehler('Datensicherung geht nur in der App auf dem iPhone, iPad oder Android-Gerät, nicht in der Browser-Vorschau.');
  }
}

function schreibe(f: File, bytes: Uint8Array) {
  if (f.exists) f.delete();
  f.create();
  f.writeSync(bytes);
  if (!f.exists || f.size !== bytes.length) throw new SpeicherFehler(`Die Datei ${f.name} konnte nicht vollständig gespeichert werden.`);
}

/** Ortszeit für Dateinamen, z. B. 2026-12-21_21-05-09 */
function zeitstempel(d = new Date()): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
}

function sicherungsOrdner(): Directory {
  const ordner = new Directory(Paths.document, 'sicherungen');
  if (!ordner.exists) ordner.create({ intermediates: true, idempotent: true });
  return ordner;
}

/** Neueste automatische Sicherung (vor einer Wiederherstellung angelegt) oder null. */
export function neuesteAutomatischeSicherung(): File | null {
  if (Platform.OS === 'web') return null;
  const ordner = new Directory(Paths.document, 'sicherungen');
  if (!ordner.exists) return null;
  const dateien = ordner.list().filter((x): x is File => x instanceof File && x.name.endsWith('.zip'));
  dateien.sort((a, b) => (a.name < b.name ? 1 : -1));
  return dateien[0] ?? null;
}

/** Löscht frühere Sicherungs-Kopien im Cache (keine Steuerdaten unnötig liegen lassen). */
export function cacheSicherungenAufraeumen(): void {
  if (Platform.OS === 'web') return;
  const cache = new Directory(Paths.cache);
  for (const x of cache.list()) {
    if (x instanceof File && /^Steuerakte-Sicherung_.*\.zip$/.test(x.name)) x.delete();
  }
}

/** Teilt eine Datei aus dem App-Speicher (z. B. die automatische Sicherung), damit sie erreichbar ist. */
export async function dateiTeilen(f: File): Promise<void> {
  nurAufGeraet();
  if (!(await Sharing.isAvailableAsync())) throw new SpeicherFehler('Teilen ist auf diesem Gerät nicht verfügbar.');
  await Sharing.shareAsync(f.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: 'Steuerakte-Sicherung speichern' });
}

/** Erstellt die Sicherung und öffnet das Teilen-Menü. Gibt fehlende Belegdateien zurück. */
export async function sicherungErstellenUndTeilen(u: Umgebung): Promise<{ fehlend: string[]; datei: string }> {
  nurAufGeraet();
  const s = await leseSicherung(u.db, u.jetzt());
  const { zip, fehlend } = sicherungZip(s, (name) => {
    const b = belegDatei(name);
    return b.exists ? b.bytesSync() : null;
  });
  // Frühere Kopien erst jetzt löschen: Android liest die geteilte Datei oft erst nach dem Teilen-Menü.
  cacheSicherungenAufraeumen();
  const name = `Steuerakte-Sicherung_${zeitstempel()}.zip`;
  const f = new File(Paths.cache, name);
  schreibe(f, zip);
  await dateiTeilen(f);
  return { fehlend, datei: name };
}

export interface GewaehlteSicherung {
  sicherung: Sicherung;
  dateien: Map<string, Uint8Array>;
  uebersicht: SicherungUebersicht;
}

/** Lässt eine Sicherung wählen und prüft sie. null = abgebrochen. */
export async function sicherungWaehlen(u: Umgebung): Promise<GewaehlteSicherung | null> {
  nurAufGeraet();
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'], copyToCacheDirectory: true, multiple: false });
  if (r.canceled || r.assets.length === 0) return null;
  let bytes: Uint8Array;
  const kopie = new File(r.assets[0].uri);
  try {
    bytes = kopie.bytesSync();
  } catch (e) {
    throw new SpeicherFehler('Die gewählte Datei konnte nicht gelesen werden.', e);
  } finally {
    // Kopie im Cache (copyToCacheDirectory) nicht liegen lassen
    try {
      if (kopie.exists) kopie.delete();
    } catch {
      // Nur Aufräumen im Cache; das Original in „Dateien“ bleibt unberührt, die Sicherung ist gelesen.
    }
  }
  const { sicherung, dateien } = await entpackeSicherung(u.db, bytes);
  return { sicherung, dateien, uebersicht: uebersicht(sicherung, dateien, (n) => belegDatei(n).exists) };
}

/**
 * Spielt die gewählte Sicherung ein:
 * 1. aktueller Datenbank-Stand → App-Speicher „sicherungen/vor-wiederherstellung_<Zeit>.zip“,
 * 2. fehlende Belegdateien ergänzen (vorhandene nie überschreiben),
 * 3. Datenbank in einer Transaktion ersetzen.
 */
export async function sicherungEinspielen(u: Umgebung, g: GewaehlteSicherung): Promise<{ automatischeSicherung: string }> {
  nurAufGeraet();
  const vorher = await leseSicherung(u.db, u.jetzt());
  const ordner = sicherungsOrdner();
  const name = `vor-wiederherstellung_${zeitstempel()}.zip`;
  // Nur die Datenbank: die Belegdateien bleiben auf dem Gerät und werden nie gelöscht.
  schreibe(new File(ordner, name), sicherungZip(vorher, () => null).zip);

  const belegOrdner = new Directory(Paths.document, 'belege');
  if (!belegOrdner.exists) belegOrdner.create({ intermediates: true, idempotent: true });
  for (const [datei, inhalt] of g.dateien) {
    const f = belegDatei(datei);
    if (!f.exists) schreibe(f, inhalt);
  }
  await spieleSicherungEin(u, g.sicherung);
  return { automatischeSicherung: name };
}
