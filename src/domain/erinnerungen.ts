/**
 * Erinnerungen als lokale Benachrichtigungen (SPEC Funktion J, Phase 6). Reine Planung:
 * Welche Erinnerung kommt wann? Das Einplanen auf dem Gerät übernimmt src/ui/erinnerungen.ts.
 * Geplant werden feste Termine (keine Wiederholungs-Trigger), höchstens MAX_ERINNERUNGEN,
 * weil iOS nur 64 ausstehende Benachrichtigungen zulässt. Bei jedem App-Start wird neu geplant.
 * SPEC §11: Vorauszahlung eine Woche vorher, Jahresend-Hinweis im Dezember, Ablauf der freiwilligen
 * Erklärung, Datensicherung älter als 30 Tage.
 * TODO Oli prüfen: Vorlauf Abgabefrist (4 Wochen und 1 Woche), freiwillige Erklärung (8 Wochen vorher),
 * Jahresend-Hinweis am 01.12., Uhrzeiten (Fristen 9 Uhr, sonst 18 Uhr).
 */
import { abgabefrist, abgabefristBerater, freiwilligFrist, vorauszahlungstermine } from './fristen';
import type { Bundesland } from './typen';

export type BelegRhythmus = 'aus' | 'woechentlich' | 'monatlich';

export interface ErinnerungsOptionen {
  fristen: boolean;
  vorauszahlungen: boolean;
  belege: BelegRhythmus;
  mitBerater: boolean;
  /** Tag der letzten Datensicherung (YYYY-MM-DD) oder null; erinnert, wenn älter als 30 Tage */
  letzteSicherung?: string | null;
  /** Erinnerung an die Datensicherung (SPEC 9.5) */
  sicherung?: boolean;
}

export interface Erinnerung {
  /** eindeutiger Schlüssel, z. B. abgabe-2026-28 */
  id: string;
  /** Tag (YYYY-MM-DD) und Uhrzeit (HH:MM) in Ortszeit */
  datum: string;
  uhrzeit: string;
  titel: string;
  text: string;
}

export const MAX_ERINNERUNGEN = 50;
const ABGABE_VORLAUF = [28, 7];
const VZ_VORLAUF = 7;
const FREIWILLIG_VORLAUF = 56;
const SICHERUNG_TAGE = 30;

function plusTage(iso: string, tage: number): string {
  const [j, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(j, m - 1, d + tage));
  return t.toISOString().slice(0, 10);
}

function wochentag(iso: string): number {
  const [j, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(j, m - 1, d)).getUTCDay(); // 0 = Sonntag
}

const deutsch = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/**
 * Plant alle Erinnerungen ab morgen; heute nur Nachhol-Termine, deren Uhrzeit noch nicht vorbei ist (`uhrzeitJetzt`, HH:MM)
 * bis etwa 13 Monate voraus, sortiert nach Zeitpunkt.
 */
export function planeErinnerungen(heute: string, land: Bundesland, o: ErinnerungsOptionen, uhrzeitJetzt = '24:00'): Erinnerung[] {
  const morgen = plusTage(heute, 1);
  // Nachhol-Termin um 18 Uhr: heute, falls noch vor 18 Uhr, sonst morgen. Ein erneutes Öffnen am selben
  // Tag plant denselben Termin, deshalb verschiebt tägliches Öffnen ihn nicht.
  const nachholTag = uhrzeitJetzt < '18:00' ? heute : morgen;
  const bis = plusTage(heute, 400);
  const liste: Erinnerung[] = [];
  const jahr = Number(heute.slice(0, 4));
  if (o.fristen) {
    for (const j of [jahr - 2, jahr - 1, jahr]) {
      const f = o.mitBerater ? abgabefristBerater(j, land) : abgabefrist(j, land);
      for (const vorlauf of ABGABE_VORLAUF) {
        const tag = plusTage(f.datum, -vorlauf);
        liste.push({
          id: `abgabe-${j}-${vorlauf}`,
          datum: tag,
          uhrzeit: '09:00',
          titel: `Steuererklärung ${j}: noch ${vorlauf === 7 ? 'eine Woche' : `${vorlauf / 7} Wochen`}`,
          text: `Die Abgabefrist endet am ${deutsch(f.datum)}. Prüfe unter „Was fehlt noch?“, ob alles erfasst ist.`,
        });
      }
    }
  }
  if (o.fristen) {
    // Freiwillige Erklärung: endet am 31.12. des vierten Folgejahres
    for (const j of [jahr - 4, jahr - 3]) {
      const f = freiwilligFrist(j, land);
      liste.push({
        id: `freiwillig-${j}`,
        // Vorlauf schon vorbei, Frist aber nicht: nachholen (um 18 Uhr), nie nach dem Fristende
        ...(plusTage(f.datum, -FREIWILLIG_VORLAUF) <= heute
          ? { datum: nachholTag <= f.datum ? nachholTag : '0000-00-00', uhrzeit: '18:00' }
          : { datum: plusTage(f.datum, -FREIWILLIG_VORLAUF), uhrzeit: '09:00' }),
        titel: `Freiwillige Erklärung ${j}: letzte Chance`,
        text: `Eine freiwillige Steuererklärung für ${j} ist nur noch bis ${deutsch(f.datum)} möglich. Falls schon abgegeben: ignorieren.`,
      });
    }
    for (const j of [jahr, jahr + 1]) {
      liste.push({
        id: `jahresende-${j}`,
        datum: `${j}-12-01`,
        uhrzeit: '18:00',
        titel: `Jahresende ${j}`,
        text: 'Was noch in dieses Jahr gehört (z. B. Arbeitsmittel, Spenden, Handwerkerrechnungen), muss bis 31.12. bezahlt sein.',
      });
    }
  }
  if (o.sicherung) {
    const faellig = o.letzteSicherung ? plusTage(o.letzteSicherung, SICHERUNG_TAGE) : '0000-00-00';
    liste.push({
      id: 'sicherung',
      datum: faellig <= heute ? nachholTag : faellig,
      uhrzeit: '18:00',
      titel: 'Datensicherung',
      text: o.letzteSicherung ? 'Deine letzte Sicherung ist älter als 30 Tage. Einstellungen → Sicherung erstellen.' : 'Du hast noch keine Datensicherung. Einstellungen → Sicherung erstellen.',
    });
  }
  if (o.vorauszahlungen) {
    for (const j of [jahr, jahr + 1]) {
      for (const f of vorauszahlungstermine(j, land)) {
        liste.push({
          id: `vz-${f.datum}`,
          datum: plusTage(f.datum, -VZ_VORLAUF),
          uhrzeit: '09:00',
          titel: 'Vorauszahlung fällig',
          text: `${f.titel}: fällig am ${deutsch(f.datum)} (Einkommensteuer laut Bescheid).`,
        });
      }
    }
  }
  if (o.belege !== 'aus') {
    for (let tag = morgen; tag <= bis; tag = plusTage(tag, 1)) {
      const passt = o.belege === 'woechentlich' ? wochentag(tag) === 0 : tag.endsWith('-01');
      if (!passt) continue;
      liste.push({
        id: `belege-${tag}`,
        datum: tag,
        uhrzeit: '18:00',
        titel: 'Belege erfassen',
        text: o.belege === 'woechentlich' ? 'Hast du diese Woche Belege bekommen? Kurz fotografieren und erfassen.' : 'Neuer Monat: Belege vom letzten Monat erfassen und den Eingangskorb leeren.',
      });
    }
  }
  return liste
    .filter((e) => (e.datum > heute || (e.datum === heute && e.uhrzeit > uhrzeitJetzt)) && e.datum <= bis)
    .sort((a, b) => (a.datum + a.uhrzeit < b.datum + b.uhrzeit ? -1 : a.datum + a.uhrzeit > b.datum + b.uhrzeit ? 1 : 0))
    .slice(0, MAX_ERINNERUNGEN);
}
