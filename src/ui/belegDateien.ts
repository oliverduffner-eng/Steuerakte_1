/**
 * Belegdateien im App-Speicher (Ordner „belege“ im Dokumente-Verzeichnis).
 * Fotos werden auf etwa 1.600 px lange Kante verkleinert und als JPEG gespeichert,
 * PDF unverändert kopiert (SPEC 7). Erst wird die Datei geschrieben, dann der
 * Datenbank-Eintrag angelegt; scheitert die Datenbank, wird die neue Datei wieder entfernt.
 */
import * as DocumentPicker from 'expo-document-picker';
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import type { BelegArt } from '../domain/belege';
import { fuegeBelegDateiHinzu, legeBelegAn } from '../db/belege';
import type { Umgebung } from '../db/repository';
import { SpeicherFehler } from '../db/schnittstelle';

export const LANGE_KANTE = 1600;
export type Quelle = 'kamera' | 'fotos' | 'pdf';

function ordner(): Directory {
  const d = new Directory(Paths.document, 'belege');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

export function belegDatei(name: string): File {
  return new File(Paths.document, 'belege', name);
}

export function belegUri(name: string): string {
  return belegDatei(name).uri;
}

/** Entfernt eine Belegdatei. Fehler werden gemeldet, nicht verschluckt. */
export function belegDateiLoeschen(name: string): void {
  const f = belegDatei(name);
  if (f.exists) f.delete();
}

async function fotoSpeichern(uri: string, breite: number, hoehe: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(breite, hoehe) > LANGE_KANTE) {
    ctx.resize(breite >= hoehe ? { width: LANGE_KANTE } : { height: LANGE_KANTE });
  }
  const bild = await ctx.renderAsync();
  const ergebnis = await bild.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const name = `${randomUUID()}.jpg`;
  new File(ergebnis.uri).move(new File(ordner(), name));
  return name;
}

/** Holt Dateien aus Kamera, Fotos oder Dateien-App und speichert sie. null = abgebrochen. */
export async function dateienHolen(quelle: Quelle): Promise<{ name: string; art: BelegArt }[] | null> {
  if (Platform.OS === 'web') {
    throw new SpeicherFehler('Belege lassen sich nur in der App auf dem iPhone, iPad oder Android-Gerät aufnehmen, nicht in der Browser-Vorschau.');
  }
  try {
    if (quelle === 'pdf') {
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
      if (r.canceled || r.assets.length === 0) return null;
      const name = `${randomUUID()}.pdf`;
      new File(r.assets[0].uri).copy(new File(ordner(), name));
      return [{ name, art: 'pdf' }];
    }
    if (quelle === 'kamera') {
      const erlaubt = await ImagePicker.requestCameraPermissionsAsync();
      if (!erlaubt.granted) throw new SpeicherFehler('Ohne Kamera-Zugriff kann die App keinen Beleg fotografieren. Bitte in den Einstellungen des Geräts erlauben.');
    }
    const r =
      quelle === 'kamera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: false });
    if (r.canceled || r.assets.length === 0) return null;
    const a = r.assets[0];
    return [{ name: await fotoSpeichern(a.uri, a.width, a.height), art: 'bild' }];
  } catch (e) {
    if (e instanceof SpeicherFehler) throw e;
    throw new SpeicherFehler(`Der Beleg konnte nicht übernommen werden: ${e instanceof Error ? e.message : String(e)}`, e);
  }
}

/** Neuer Beleg aus einer Quelle. null = abgebrochen. */
export async function neuerBeleg(u: Umgebung, quelle: Quelle, notiz = ''): Promise<string | null> {
  const dateien = await dateienHolen(quelle);
  if (!dateien) return null;
  try {
    return await legeBelegAn(u, dateien, notiz);
  } catch (e) {
    for (const d of dateien) {
      try {
        belegDateiLoeschen(d.name);
      } catch {
        // Die Datei bleibt dann als Rest im Speicher; der eigentliche Fehler wird unten gemeldet.
      }
    }
    throw e;
  }
}

/** Weitere Seite zu einem vorhandenen Beleg. false = abgebrochen. */
export async function seiteHinzufuegen(u: Umgebung, belegId: string, quelle: Quelle): Promise<boolean> {
  const dateien = await dateienHolen(quelle);
  if (!dateien) return false;
  try {
    await fuegeBelegDateiHinzu(u, belegId, dateien[0]);
  } catch (e) {
    try {
      belegDateiLoeschen(dateien[0].name);
    } catch {
      // siehe oben
    }
    throw e;
  }
  return true;
}
