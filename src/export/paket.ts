/**
 * Steuerberater-Paket (SPEC 9.2): ZIP mit Excel, PDF-Bericht und allen Belegen des Jahres,
 * Dateinamen nach `<Datum>_<Modul>_<Kategorie>_<Betrag>.<endung>`, Ordner je Modul.
 * Reine Funktion: Dateiinhalte werden über `lies` geholt, damit sie ohne Gerät testbar ist.
 */
import { zipSync, type Zippable } from 'fflate';
import { paketPfad, type Beleg } from '../domain/belege';
import type { Buchung } from '../domain/typen';

export interface PaketInhalt {
  dateien: Zippable;
  /** Zuordnung Pfad im ZIP → Dateiname im App-Speicher (für Tests und Kontrolle) */
  belegPfade: { pfad: string; datei: string }[];
  /** Dateien, die im App-Speicher fehlen (lies → null); sie werden gemeldet, nicht verschwiegen */
  fehlend: string[];
}

/**
 * Jeder Beleg erscheint einmal je verknüpfter Buchung des Jahres (ein Foto zu zwei Buchungen
 * liegt also in beiden Ordnern). Mehrseitige Belege bekommen _S2, _S3 … angehängt.
 */
export function paketInhalt(
  jahr: number,
  excel: Uint8Array,
  pdf: Uint8Array | null,
  belege: readonly Beleg[],
  buchungen: readonly Buchung[],
  lies: (dateiname: string) => Uint8Array | null,
): PaketInhalt {
  const dateien: Zippable = {};
  dateien[`Steuerakte_${jahr}.xlsx`] = excel;
  if (pdf) dateien[`Steuerakte_${jahr}.pdf`] = pdf;
  const vergeben = new Set<string>();
  const belegPfade: { pfad: string; datei: string }[] = [];
  const fehlend: string[] = [];
  const nachId = new Map(buchungen.map((b) => [b.id, b]));
  for (const beleg of belege) {
    const zugehoerig = beleg.buchungIds
      .map((id) => nachId.get(id))
      .filter((b): b is Buchung => !!b && !b.geloeschtAm && b.steuerjahr === jahr);
    for (const b of zugehoerig) {
      const seiten = [...beleg.dateien].sort((x, y) => x.reihenfolge - y.reihenfolge);
      if (seiten.length === 0) continue;
      // Ein Name je Beleg und Buchung; mehrseitige Belege: <Name>_S1, _S2 …
      const basis = paketPfad(b, seiten[0].art === 'pdf' ? 'pdf' : 'jpg', vergeben).replace(/\.(jpg|pdf)$/, '');
      seiten.forEach((s, i) => {
        const endung = s.art === 'pdf' ? 'pdf' : 'jpg';
        let pfad = seiten.length > 1 ? `${basis}_S${i + 1}.${endung}` : `${basis}.${endung}`;
        // Nie eine vorhandene Datei überschreiben (z. B. gemischte Seiten mehrerer Belege)
        for (let n = 2; pfad in dateien; n++) pfad = `${basis}${seiten.length > 1 ? `_S${i + 1}` : ''}_${n}.${endung}`;
        const inhalt = lies(s.name);
        if (!inhalt) {
          if (!fehlend.includes(s.name)) fehlend.push(s.name);
          return;
        }
        dateien[pfad] = inhalt;
        belegPfade.push({ pfad, datei: s.name });
      });
    }
  }
  return { dateien, belegPfade, fehlend };
}

export function paketZip(inhalt: PaketInhalt): Uint8Array {
  // Bilder und PDF sind schon komprimiert: Stufe 0 spart Rechenzeit auf dem Gerät.
  return zipSync(inhalt.dateien, { level: 0 });
}
