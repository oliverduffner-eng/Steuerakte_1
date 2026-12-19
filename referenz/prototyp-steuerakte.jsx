/*
 * Steuerakte – Web-Prototyp (Referenz)
 * ------------------------------------
 * Entstanden im Chat mit Claude (Aug.–Okt. 2026). React für den Browser,
 * Speicher über localStorage, Excel über SheetJS (xlsx).
 *
 * Für die App (Expo / React Native) ist diese Datei NUR Vorlage für:
 * Kategorien, Leitfadentexte, Berechnungen, Aufbau der Übersicht und Gestaltung.
 * Nicht 1:1 übernehmen: HTML-Elemente, CSS, recharts und localStorage gibt es
 * in React Native so nicht. Maßgeblich ist SPEC.md.
 */
import { useState, useEffect, useRef } from "react";
import { Plus, Trash2, RotateCcw, ChevronDown, FileCheck2, Car, Home, Briefcase, Check, X, Calculator, Camera, Printer, FileSpreadsheet } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import * as XLSX from "xlsx";

/* ---------- Konstanten & Kategorien ---------- */

const STORAGE_KEYS = {
  arbeitnehmer: "arbeitnehmer-entries",
  vuvObjekte: "vuv-objekte",
  vuvEntries: "vuv-entries",
  par18: "par18-entries",
  steuer: "steuer-schaetzung",
};

const AN_AUSGABEN_KAT = [
  { id: "fahrt", label: "Fahrtkosten / Pendlerpauschale" },
  { id: "homeoffice", label: "Home-Office-Pauschale" },
  { id: "arbeitsmittel", label: "Arbeitsmittel" },
  { id: "fortbildung", label: "Fortbildung" },
  { id: "bewerbung", label: "Bewerbungskosten" },
  { id: "dhh", label: "Doppelte Haushaltsführung" },
  { id: "konto", label: "Kontoführungsgebühren" },
  { id: "sonstiges", label: "Sonstiges" },
];

const AN_EINNAHMEN_KAT = [
  { id: "bruttolohn", label: "Bruttoarbeitslohn" },
  { id: "sonderzahlung", label: "Sonderzahlung (Bonus / Weihnachtsgeld)" },
  { id: "geldwerter_vorteil", label: "Geldwerter Vorteil (z. B. Dienstwagen)" },
  { id: "sonstige_einnahme", label: "Sonstige Einnahme" },
];

const anKategorien = (typ) => (typ === "einnahme" ? AN_EINNAHMEN_KAT : AN_AUSGABEN_KAT);
const anKategorieLabel = (entry) =>
  anKategorien(entry.typ || "ausgabe").find((k) => k.id === entry.kategorie)?.label ?? entry.kategorie;

const SEC18_EINNAHMEN_KAT = [
  { id: "honorar", label: "Honorar / Rechnung" },
  { id: "sonstige_einnahme", label: "Sonstige Einnahme" },
];
const SEC18_AUSGABEN_KAT = [
  { id: "arbeitsmittel", label: "Arbeitsmittel / Ausstattung" },
  { id: "software", label: "Software & Tools" },
  { id: "fahrt", label: "Fahrtkosten" },
  { id: "fortbildung", label: "Fortbildung" },
  { id: "werbung", label: "Werbung & Marketing" },
  { id: "versicherung", label: "Versicherung (betrieblich)" },
  { id: "homeoffice_anteil", label: "Arbeitszimmer / Homeoffice-Anteil" },
  { id: "sonstige_ausgabe", label: "Sonstige Betriebsausgabe" },
];
const VUV_EINNAHMEN_KAT = [
  { id: "miete", label: "Miete (kalt)" },
  { id: "nk_vorauszahlung", label: "Nebenkostenvorauszahlung" },
  { id: "sonstige_einnahme", label: "Sonstige Einnahme" },
];
const VUV_AUSGABEN_KAT = [
  { id: "afa", label: "AfA (Abschreibung)" },
  { id: "erhaltung", label: "Erhaltungsaufwand" },
  { id: "herstellung", label: "Herstellungsaufwand (anschaffungsnah)" },
  { id: "schuldzinsen", label: "Schuldzinsen" },
  { id: "grundsteuer", label: "Grundsteuer" },
  { id: "versicherung", label: "Versicherung" },
  { id: "verwaltung", label: "Hausverwaltung" },
  { id: "nk_ausgabe", label: "Umlagefähige Nebenkosten" },
  { id: "sonstige_ausgabe", label: "Sonstige Ausgabe" },
];

const TABS = [
  { id: "uebersicht", roman: "I", label: "Übersicht" },
  { id: "arbeitnehmer", roman: "II", label: "Arbeitnehmer" },
  { id: "vuv", roman: "III", label: "Vermietung" },
  { id: "par18", roman: "IV", label: "§18 EStG" },
  { id: "leitfaden", roman: "V", label: "Leitfaden" },
];

const MODULE_ACCENT = {
  uebersicht: "var(--ink)",
  arbeitnehmer: "var(--gold)",
  vuv: "var(--forest)",
  par18: "var(--slate)",
  leitfaden: "var(--seal)",
};

/* ---------- Helpers ---------- */

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtEUR = (n) =>
  (Number(n) || 0).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
const yearOf = (dateStr) => (dateStr ? Number(dateStr.slice(0, 4)) : null);
const today = () => new Date().toISOString().slice(0, 10);

async function loadKey(key, fallback) {
  try {
    const raw = window.localStorage.getItem("steuerakte:" + key);
    if (raw) return JSON.parse(raw);
    return fallback;
  } catch {
    return fallback;
  }
}
async function saveKey(key, value) {
  try {
    window.localStorage.setItem("steuerakte:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function openPhoto(src) {
  window.dispatchEvent(new CustomEvent("steuerakte-photo", { detail: src }));
}

function compressImage(file, maxDim = 340, quality = 0.55) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else if (height > maxDim) { width = Math.round(width * (maxDim / height)); height = maxDim; }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Bild konnte nicht gelesen werden"));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden"));
    reader.readAsDataURL(file);
  });
}

/* ---------- Stamp Badge (Signature-Element) ---------- */

function Stamp({ small }) {
  return (
    <span className={"stamp" + (small ? " stamp--small" : "")}>
      <FileCheck2 size={small ? 11 : 13} strokeWidth={2.5} />
      erfasst
    </span>
  );
}

function BelegFields({ vorhanden, foto, referenz, onChange }) {
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await compressImage(file);
      onChange({ belegVorhanden: true, belegFoto: dataUrl });
    } catch {
      /* Foto konnte nicht verarbeitet werden – still einfach ignorieren */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="beleg-fields">
      <label className="checkbox">
        <input type="checkbox" checked={!!vorhanden} onChange={(e) => onChange({ belegVorhanden: e.target.checked })} />
        Beleg vorhanden
      </label>
      <label className="beleg-photo-btn">
        <Camera size={13} /> {foto ? "Foto ersetzen" : "Foto anhängen"}
        <input type="file" accept="image/*" capture="environment" onChange={handleFile} hidden />
      </label>
      {busy && <span className="hint">wird komprimiert …</span>}
      {foto && (
        <span className="beleg-thumb-wrap">
          <img src={foto} alt="Beleg-Thumbnail" className="beleg-thumb" onClick={() => openPhoto(foto)} />
          <button type="button" className="icon-btn" onClick={() => onChange({ belegFoto: null })} aria-label="Foto entfernen">
            <X size={11} />
          </button>
        </span>
      )}
      <input
        type="text"
        className="beleg-ref-input"
        placeholder="Original abgelegt in … (z. B. Fotos-Album 2026)"
        value={referenz || ""}
        onChange={(e) => onChange({ belegRef: e.target.value })}
      />
    </div>
  );
}

/* ---------- Accordion für Leitfaden-Tipps ---------- */

function TipItem({ title, children, accent }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="tip-item" style={{ "--accent": accent }}>
      <button className="tip-head" onClick={() => setOpen((o) => !o)}>
        <span>{title}</span>
        <ChevronDown size={16} className={"chev" + (open ? " chev--open" : "")} />
      </button>
      {open && <div className="tip-body">{children}</div>}
    </div>
  );
}

/* ---------- App ---------- */

export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("uebersicht");
  const [year, setYear] = useState(new Date().getFullYear());
  const [saveWarning, setSaveWarning] = useState(false);
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    const h = (e) => setPhoto(e.detail);
    window.addEventListener("steuerakte-photo", h);
    return () => window.removeEventListener("steuerakte-photo", h);
  }, []);

  const [anEntries, setAnEntries] = useState([]);
  const [vuvObjekte, setVuvObjekte] = useState([]);
  const [vuvEntries, setVuvEntries] = useState([]);
  const [par18, setPar18] = useState([]);
  const [steuerData, setSteuerData] = useState({});

  useEffect(() => {
    (async () => {
      const [a, o, v, p, s] = await Promise.all([
        loadKey(STORAGE_KEYS.arbeitnehmer, []),
        loadKey(STORAGE_KEYS.vuvObjekte, []),
        loadKey(STORAGE_KEYS.vuvEntries, []),
        loadKey(STORAGE_KEYS.par18, []),
        loadKey(STORAGE_KEYS.steuer, {}),
      ]);
      setAnEntries(a);
      setVuvObjekte(o);
      setVuvEntries(v);
      setPar18(p);
      setSteuerData(s);
      setLoading(false);
    })();
  }, []);

  const persist = async (key, value) => {
    const ok = await saveKey(key, value);
    if (!ok) setSaveWarning(true);
  };

  const updateAn = (next) => { setAnEntries(next); persist(STORAGE_KEYS.arbeitnehmer, next); };
  const updateVuvObjekte = (next) => { setVuvObjekte(next); persist(STORAGE_KEYS.vuvObjekte, next); };
  const updateVuvEntries = (next) => { setVuvEntries(next); persist(STORAGE_KEYS.vuvEntries, next); };
  const updatePar18 = (next) => { setPar18(next); persist(STORAGE_KEYS.par18, next); };
  const updateSteuerYear = (year, patch) => {
    const next = { ...steuerData, [year]: { ...steuerData[year], ...patch } };
    setSteuerData(next);
    persist(STORAGE_KEYS.steuer, next);
  };

  const resetAll = async () => {
    if (!confirm("Wirklich alle Aufzeichnungen dieser Akte löschen? Das kann nicht rückgängig gemacht werden.")) return;
    updateAn([]); updateVuvObjekte([]); updateVuvEntries([]); updatePar18([]); setSteuerData({}); persist(STORAGE_KEYS.steuer, {});
  };

  if (loading) {
    return (
      <div className="app-shell app-shell--loading">
        <Fonts />
        <div className="loading-mark">Akte wird geöffnet …</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Fonts />
      <Styles />
      {photo && (
        <div className="lightbox no-print" role="dialog" aria-label="Beleg-Foto" onClick={() => setPhoto(null)}>
          <img src={photo} alt="Beleg" />
          <button className="btn-secondary lightbox__close" onClick={() => setPhoto(null)}>Schließen</button>
        </div>
      )}
      {saveWarning && (
        <div className="save-warning no-print">
          ⚠ Speichern hat gerade nicht funktioniert – deine letzten Änderungen sind eventuell nur bis zum Schließen
          sichtbar. Am besten jetzt über „Excel-Export“ auf der Übersicht sichern.
          <button className="link-btn" onClick={() => setSaveWarning(false)}>ausblenden</button>
        </div>
      )}
      <header className="folder-header no-print">
        <div className="folder-header__title">
          <span className="eyebrow">Private Aufzeichnungen</span>
          <h1>Steuerakte</h1>
        </div>
        <div className="folder-header__year">
          <label htmlFor="year">Steuerjahr</label>
          <input
            id="year"
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
        </div>
      </header>

      <nav className="tabs no-print" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeTab === t.id}
            className={"tab" + (activeTab === t.id ? " tab--active" : "")}
            style={{ "--accent": MODULE_ACCENT[t.id] }}
            onClick={() => setActiveTab(t.id)}
          >
            <span className="tab__roman">{t.roman}</span>
            <span className="tab__label">{t.label}</span>
          </button>
        ))}
      </nav>

      <main className="sheet" style={{ "--accent": MODULE_ACCENT[activeTab] }}>
        {activeTab === "uebersicht" && (
          <Uebersicht
            year={year}
            anEntries={anEntries}
            vuvObjekte={vuvObjekte}
            vuvEntries={vuvEntries}
            par18={par18}
            steuer={steuerData[year] || {}}
            setSteuer={(patch) => updateSteuerYear(year, patch)}
          />
        )}
        {activeTab === "arbeitnehmer" && (
          <ArbeitnehmerTab year={year} entries={anEntries} setEntries={updateAn} />
        )}
        {activeTab === "vuv" && (
          <VuvTab
            year={year}
            objekte={vuvObjekte}
            setObjekte={updateVuvObjekte}
            entries={vuvEntries}
            setEntries={updateVuvEntries}
          />
        )}
        {activeTab === "par18" && <Par18Tab year={year} entries={par18} setEntries={updatePar18} />}
        {activeTab === "leitfaden" && <Leitfaden />}
      </main>

      <footer className="app-footer no-print">
        <span>Diese Akte ersetzt keine Steuerberatung – sie dient der eigenen Vorbereitung und Belegorganisation.</span>
        <button className="link-btn" onClick={resetAll}>
          <RotateCcw size={13} /> Akte leeren
        </button>
      </footer>
    </div>
  );
}

/* ---------- Übersicht ---------- */

function breakdownByKategorie(entries, katList) {
  const map = {};
  entries.forEach((e) => { map[e.kategorie] = (map[e.kategorie] || 0) + Number(e.betrag || 0); });
  return katList
    .map((k) => ({ label: k.label, value: map[k.id] || 0 }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
}

async function exportExcel({ year, anYear, vuvYear, vuvObjekte, par18Year }) {
  const wb = XLSX.utils.book_new();

  const objektName = (id) => vuvObjekte.find((o) => o.id === id)?.name || "—";

  const anRows = anYear.map((e) => ({
    Datum: e.datum,
    Typ: e.typ === "einnahme" ? "Einnahme" : "Werbungskosten",
    Kategorie: anKategorieLabel(e),
    Beschreibung: e.beschreibung || "",
    Betrag: Number(e.betrag || 0),
    "Beleg vorhanden": (e.belegVorhanden ?? e.beleg) ? "Ja" : "Nein",
    "Beleg-Referenz": e.belegRef || "",
  }));
  const vuvRows = vuvYear.map((e) => ({
    Objekt: objektName(e.objektId),
    Datum: e.datum,
    Typ: e.typ === "einnahme" ? "Einnahme" : "Ausgabe",
    Kategorie: (e.typ === "einnahme" ? VUV_EINNAHMEN_KAT : VUV_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie,
    Beschreibung: e.beschreibung || "",
    Betrag: Number(e.betrag || 0),
    "Beleg vorhanden": e.belegVorhanden ? "Ja" : "Nein",
    "Beleg-Referenz": e.belegRef || "",
  }));
  const par18Rows = par18Year.map((e) => ({
    Datum: e.datum,
    Typ: e.typ === "einnahme" ? "Einnahme" : "Ausgabe",
    Kategorie: (e.typ === "einnahme" ? SEC18_EINNAHMEN_KAT : SEC18_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie,
    Beschreibung: e.beschreibung || "",
    Betrag: Number(e.betrag || 0),
    "Beleg vorhanden": e.belegVorhanden ? "Ja" : "Nein",
    "Beleg-Referenz": e.belegRef || "",
  }));

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(anRows.length ? anRows : [{ Hinweis: "keine Einträge" }]), "Arbeitnehmer");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vuvRows.length ? vuvRows : [{ Hinweis: "keine Einträge" }]), "Vermietung");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(par18Rows.length ? par18Rows : [{ Hinweis: "keine Einträge" }]), "Par18 EStG");

  XLSX.writeFile(wb, `Steuerakte_${year}.xlsx`);
  return "saved";
}

function Uebersicht({ year, anEntries, vuvObjekte, vuvEntries, par18, steuer, setSteuer }) {
  const anYear = anEntries.filter((e) => yearOf(e.datum) === year);
  const anAusgaben = anYear.filter((e) => (e.typ || "ausgabe") === "ausgabe");
  const anEinnahmen = anYear.filter((e) => e.typ === "einnahme");
  const anSum = anAusgaben.reduce((s, e) => s + Number(e.betrag || 0), 0);
  const anEinnahmenSum = anEinnahmen.reduce((s, e) => s + Number(e.betrag || 0), 0);
  const pauschbetrag = 1230;

  const vuvYear = vuvEntries.filter((e) => yearOf(e.datum) === year);
  const perObjekt = vuvObjekte.map((o) => {
    const own = vuvYear.filter((e) => e.objektId === o.id);
    const einnahmen = own.filter((e) => e.typ === "einnahme").reduce((s, e) => s + Number(e.betrag || 0), 0);
    const ausgaben = own.filter((e) => e.typ === "ausgabe").reduce((s, e) => s + Number(e.betrag || 0), 0);
    return { ...o, einnahmen, ausgaben, ergebnis: einnahmen - ausgaben };
  });
  const vuvAusgabenAlle = vuvYear.filter((e) => e.typ === "ausgabe");

  const anAusgabenBreakdown = breakdownByKategorie(anAusgaben, AN_AUSGABEN_KAT);
  const anEinnahmenBreakdown = breakdownByKategorie(anEinnahmen, AN_EINNAHMEN_KAT);
  const vuvAusgabenBreakdown = breakdownByKategorie(vuvAusgabenAlle, VUV_AUSGABEN_KAT);

  const par18Year = par18.filter((p) => yearOf(p.datum) === year);
  const par18Einnahmen = par18Year.filter((p) => p.typ === "einnahme").reduce((s, p) => s + Number(p.betrag || 0), 0);
  const par18Ausgaben = par18Year.filter((p) => p.typ === "ausgabe").reduce((s, p) => s + Number(p.betrag || 0), 0);
  const par18Ausgabenliste = par18Year.filter((p) => p.typ === "ausgabe");
  const par18AusgabenBreakdown = breakdownByKategorie(par18Ausgabenliste, SEC18_AUSGABEN_KAT);

  const vuvErgebnisGesamt = perObjekt.reduce((s, o) => s + o.ergebnis, 0);
  const baseAN = anEinnahmenSum > 0 ? anEinnahmenSum - Math.max(anSum, pauschbetrag) : 0;
  const baseVuv = vuvErgebnisGesamt;
  const basePar18 = par18Einnahmen - par18Ausgaben;

  return (
    <div className="stack">
      <div className="no-print stack">
      <SectionTitle>Ledger {year}</SectionTitle>

      <table className="ledger">
        <tbody>
          {anEinnahmenSum > 0 && (
            <tr>
              <td>II · Einnahmen (Arbeitnehmer)</td>
              <td className="num">{fmtEUR(anEinnahmenSum)}</td>
              <td className="hint">Bruttolohn, Sonderzahlungen, geldwerte Vorteile</td>
            </tr>
          )}
          <tr>
            <td>II · Werbungskosten (Arbeitnehmer)</td>
            <td className="num">{fmtEUR(anSum)}</td>
            <td className="hint">
              {anSum > pauschbetrag
                ? `über Pauschbetrag (${fmtEUR(pauschbetrag)}) – Einzelnachweis lohnt sich`
                : `unter Pauschbetrag (${fmtEUR(pauschbetrag)}) – wird automatisch angesetzt`}
            </td>
          </tr>
          {perObjekt.map((o) => (
            <tr key={o.id}>
              <td>III · VuV „{o.name}“</td>
              <td className={"num" + (o.ergebnis < 0 ? " neg" : "")}>{fmtEUR(o.ergebnis)}</td>
              <td className="hint">Einn. {fmtEUR(o.einnahmen)} · Ausg. {fmtEUR(o.ausgaben)}</td>
            </tr>
          ))}
          {vuvObjekte.length === 0 && (
            <tr>
              <td>III · Vermietung</td>
              <td className="num">–</td>
              <td className="hint">noch kein Objekt angelegt</td>
            </tr>
          )}
          <tr>
            <td>IV · §18 EStG – Überschuss (EÜR)</td>
            <td className={"num" + (par18Einnahmen - par18Ausgaben < 0 ? " neg" : "")}>{fmtEUR(par18Einnahmen - par18Ausgaben)}</td>
            <td className="hint">Einn. {fmtEUR(par18Einnahmen)} · Ausg. {fmtEUR(par18Ausgaben)}</td>
          </tr>
        </tbody>
      </table>

      {(anAusgabenBreakdown.length > 0 || anEinnahmenBreakdown.length > 0 || vuvAusgabenBreakdown.length > 0 || par18AusgabenBreakdown.length > 0) && (
        <div className="breakdown-grid">
          {anAusgabenBreakdown.length > 0 && (
            <CategoryBar title="Werbungskosten nach Kategorie" data={anAusgabenBreakdown} accent="var(--gold)" />
          )}
          {anEinnahmenBreakdown.length > 0 && (
            <CategoryBar title="Einnahmen nach Kategorie" data={anEinnahmenBreakdown} accent="var(--gold)" />
          )}
          {vuvAusgabenBreakdown.length > 0 && (
            <CategoryBar title="VuV-Ausgaben nach Kategorie" data={vuvAusgabenBreakdown} accent="var(--forest)" />
          )}
          {par18AusgabenBreakdown.length > 0 && (
            <CategoryBar title="§18-Ausgaben nach Kategorie" data={par18AusgabenBreakdown} accent="var(--slate)" />
          )}
        </div>
      )}

      <ExportBox
        onExcel={() => exportExcel({ year, anYear, vuvYear, vuvObjekte, par18Year })}
      />

      <SteuerSchaetzung
        baseAN={baseAN} baseVuv={baseVuv} basePar18={basePar18}
        anEinnahmenSum={anEinnahmenSum} vuvHasObjekte={vuvObjekte.length > 0}
        steuer={steuer} setSteuer={setSteuer}
      />

      <p className="footnote">
        Reine Organisationshilfe für dich als Steuerpflichtigen – keine Veranlagungssimulation. Beträge, Grenzen und
        Pauschalen im jeweiligen Steuerjahr vor Abgabe selbst prüfen.
      </p>
      </div>

      <PrintReport
        year={year} anYear={anYear} vuvYear={vuvYear} vuvObjekte={vuvObjekte} par18Year={par18Year}
        anSum={anSum} anEinnahmenSum={anEinnahmenSum} perObjekt={perObjekt}
        par18Einnahmen={par18Einnahmen} par18Ausgaben={par18Ausgaben}
      />
    </div>
  );
}

function ExportBox({ onExcel }) {
  const [status, setStatus] = useState("");
  const run = async () => {
    setStatus("");
    const res = await onExcel();
    setStatus(res);
  };
  const msg = {
    saved: "Excel-Datei gespeichert.",
    declined: "Speichern abgebrochen.",
    error: "Die Datei konnte nicht erstellt werden. Bitte noch einmal versuchen.",
  }[status];
  return (
    <div className="export-box no-print">
      <div>
        <h3>Jahr abschließen &amp; weitergeben</h3>
        <p>Für deinen Steuerberater, einen Freund, der die Erklärung macht, oder einfach für dich selbst. Drei Tabellenblätter, eine Zeile pro Buchung.</p>
        {msg && <p className="export-status" role="status">{msg}</p>}
      </div>
      <div className="export-box__actions">
        <button className="btn-secondary" onClick={run}>
          <FileSpreadsheet size={14} /> Excel-Export
        </button>
      </div>
    </div>
  );
}

function PrintReport({ year, anYear, vuvYear, vuvObjekte, par18Year, anSum, anEinnahmenSum, perObjekt, par18Einnahmen, par18Ausgaben }) {
  const objektName = (id) => vuvObjekte.find((o) => o.id === id)?.name || "—";
  return (
    <div className="print-only print-report">
      <h1>Steuerakte {year}</h1>
      <p className="print-sub">Jahresübersicht — erstellt zur eigenen Vorbereitung, kein amtliches Dokument.</p>

      <h2>II · Arbeitnehmer</h2>
      <p>Einnahmen: {fmtEUR(anEinnahmenSum)} · Werbungskosten: {fmtEUR(anSum)}</p>
      <table>
        <thead><tr><th>Datum</th><th>Typ</th><th>Kategorie</th><th>Beschreibung</th><th>Betrag</th></tr></thead>
        <tbody>
          {anYear.map((e) => (
            <tr key={e.id}>
              <td>{e.datum}</td><td>{e.typ === "einnahme" ? "Einnahme" : "Werbungskosten"}</td>
              <td>{anKategorieLabel(e)}</td><td>{e.beschreibung}</td><td>{fmtEUR(e.betrag)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>III · Vermietung &amp; Verpachtung</h2>
      {perObjekt.map((o) => (
        <p key={o.id}>„{o.name}“ — Einnahmen {fmtEUR(o.einnahmen)} · Ausgaben {fmtEUR(o.ausgaben)} · Ergebnis {fmtEUR(o.ergebnis)}</p>
      ))}
      <table>
        <thead><tr><th>Objekt</th><th>Datum</th><th>Typ</th><th>Kategorie</th><th>Beschreibung</th><th>Betrag</th></tr></thead>
        <tbody>
          {vuvYear.map((e) => (
            <tr key={e.id}>
              <td>{objektName(e.objektId)}</td><td>{e.datum}</td><td>{e.typ === "einnahme" ? "Einnahme" : "Ausgabe"}</td>
              <td>{(e.typ === "einnahme" ? VUV_EINNAHMEN_KAT : VUV_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie}</td>
              <td>{e.beschreibung}</td><td>{fmtEUR(e.betrag)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>IV · §18 EStG</h2>
      <p>Einnahmen: {fmtEUR(par18Einnahmen)} · Ausgaben: {fmtEUR(par18Ausgaben)} · Überschuss: {fmtEUR(par18Einnahmen - par18Ausgaben)}</p>
      <table>
        <thead><tr><th>Datum</th><th>Typ</th><th>Kategorie</th><th>Beschreibung</th><th>Betrag</th></tr></thead>
        <tbody>
          {par18Year.map((e) => (
            <tr key={e.id}>
              <td>{e.datum}</td><td>{e.typ === "einnahme" ? "Einnahme" : "Ausgabe"}</td>
              <td>{(e.typ === "einnahme" ? SEC18_EINNAHMEN_KAT : SEC18_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie}</td>
              <td>{e.beschreibung}</td><td>{fmtEUR(e.betrag)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="print-footnote">Reine private Organisationshilfe — keine Veranlagungssimulation, ersetzt keine Steuerberatung.</p>
    </div>
  );
}

function SteuerSchaetzung({ baseAN, baseVuv, basePar18, anEinnahmenSum, vuvHasObjekte, steuer, setSteuer }) {
  const satzAN = Number(steuer.satzAN || 0);
  const satzVuv = Number(steuer.satzVuv || 0);
  const satzPar18 = Number(steuer.satzPar18 || 0);
  const vorauszahlungen = Number(steuer.vorauszahlungen || 0);

  const lastAN = Math.max(baseAN, 0) * (satzAN / 100);
  const lastVuv = Math.max(baseVuv, 0) * (satzVuv / 100);
  const lastPar18 = Math.max(basePar18, 0) * (satzPar18 / 100);
  const lastGesamt = lastAN + lastVuv + lastPar18;
  const saldo = lastGesamt - vorauszahlungen;

  return (
    <div className="steuer-box">
      <div className="steuer-box__head">
        <Calculator size={16} />
        <div>
          <h3>Steuerlast-Schätzung</h3>
          <p>
            Trag je Einkunftsart einen groben persönlichen Steuersatz ein — dein tatsächlicher Satz ergibt sich
            progressiv aus dem Gesamteinkommen, das hier ist nur eine Hausnummer.
          </p>
        </div>
      </div>

      <div className="steuer-row">
        <span className="steuer-row__label">Arbeitnehmer</span>
        <span className="steuer-row__base">{anEinnahmenSum > 0 ? fmtEUR(baseAN) : "Einnahmen fehlen"}</span>
        <span className="steuer-row__input">
          <input type="number" min="0" max="100" step="1" placeholder="%" value={steuer.satzAN || ""}
            onChange={(e) => setSteuer({ satzAN: e.target.value })} /> %
        </span>
        <span className="steuer-row__result">{fmtEUR(lastAN)}</span>
      </div>
      <div className="steuer-row">
        <span className="steuer-row__label">Vermietung</span>
        <span className="steuer-row__base">{vuvHasObjekte ? fmtEUR(baseVuv) : "kein Objekt"}</span>
        <span className="steuer-row__input">
          <input type="number" min="0" max="100" step="1" placeholder="%" value={steuer.satzVuv || ""}
            onChange={(e) => setSteuer({ satzVuv: e.target.value })} /> %
        </span>
        <span className="steuer-row__result">{fmtEUR(lastVuv)}</span>
      </div>
      <div className="steuer-row">
        <span className="steuer-row__label">§18 EStG</span>
        <span className="steuer-row__base">{fmtEUR(basePar18)}</span>
        <span className="steuer-row__input">
          <input type="number" min="0" max="100" step="1" placeholder="%" value={steuer.satzPar18 || ""}
            onChange={(e) => setSteuer({ satzPar18: e.target.value })} /> %
        </span>
        <span className="steuer-row__result">{fmtEUR(lastPar18)}</span>
      </div>

      <div className="steuer-divider" />

      <div className="steuer-row steuer-row--sum">
        <span className="steuer-row__label">Geschätzte Steuerlast</span>
        <span className="steuer-row__result steuer-row__result--big">{fmtEUR(lastGesamt)}</span>
      </div>
      <div className="steuer-row">
        <span className="steuer-row__label">abzgl. Steuervorauszahlungen</span>
        <span className="steuer-row__input">
          <input type="number" min="0" step="10" placeholder="0,00" value={steuer.vorauszahlungen || ""}
            onChange={(e) => setSteuer({ vorauszahlungen: e.target.value })} />
        </span>
      </div>

      <div className={"steuer-saldo" + (saldo > 0 ? " steuer-saldo--nachzahlung" : " steuer-saldo--erstattung")}>
        {saldo > 0
          ? <>voraussichtliche Nachzahlung: <strong>{fmtEUR(saldo)}</strong></>
          : <>voraussichtliche Erstattung: <strong>{fmtEUR(Math.abs(saldo))}</strong></>}
      </div>
    </div>
  );
}

function CategoryBar({ title, data, accent }) {
  const height = Math.max(60, data.length * 34);
  return (
    <div className="category-bar">
      <h3>{title}</h3>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 2, right: 18, bottom: 2, left: 0 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="label"
              width={150}
              tick={{ fontSize: 11.5, fill: "var(--ink-soft)", fontFamily: "IBM Plex Sans" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(v) => fmtEUR(v)}
              contentStyle={{ fontFamily: "IBM Plex Sans", fontSize: 12, borderRadius: 4 }}
            />
            <Bar dataKey="value" radius={[0, 3, 3, 0]} barSize={14}>
              {data.map((_, i) => <Cell key={i} fill={accent} fillOpacity={1 - i * 0.09} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function SectionTitle({ children, sub }) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      {sub && <p>{sub}</p>}
    </div>
  );
}

/* ---------- Arbeitnehmer ---------- */

function ArbeitnehmerTab({ year, entries, setEntries }) {
  const [form, setForm] = useState({ typ: "ausgabe", datum: today(), kategorie: "fahrt", betrag: "", beschreibung: "", belegVorhanden: true, belegFoto: null, belegRef: "" });
  const [justAdded, setJustAdded] = useState(false);

  const yearEntries = entries.filter((e) => yearOf(e.datum) === year).sort((a, b) => b.datum.localeCompare(a.datum));
  const ausgabenYear = yearEntries.filter((e) => (e.typ || "ausgabe") === "ausgabe");
  const einnahmenYear = yearEntries.filter((e) => e.typ === "einnahme");
  const sumAusgaben = ausgabenYear.reduce((s, e) => s + Number(e.betrag || 0), 0);
  const sumEinnahmen = einnahmenYear.reduce((s, e) => s + Number(e.betrag || 0), 0);

  const kategorien = anKategorien(form.typ);

  const add = (e) => {
    e.preventDefault();
    if (!form.betrag) return;
    const entry = { id: uid(), ...form, betrag: Number(form.betrag) };
    setEntries([entry, ...entries]);
    setForm({ ...form, betrag: "", beschreibung: "", belegFoto: null, belegRef: "" });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };
  const remove = (id) => setEntries(entries.filter((e) => e.id !== id));

  const ausgabenBreakdown = breakdownByKategorie(ausgabenYear, AN_AUSGABEN_KAT);
  const einnahmenBreakdown = breakdownByKategorie(einnahmenYear, AN_EINNAHMEN_KAT);

  return (
    <div className="stack">
      <SectionTitle sub="Werbungskosten und Einnahmen laufend erfassen, statt im Frühjahr Belege zu suchen.">
        Arbeitnehmer
      </SectionTitle>

      <form className="entry-form" onSubmit={add}>
        <div className="field">
          <label>Typ</label>
          <select
            value={form.typ}
            onChange={(e) => {
              const typ = e.target.value;
              setForm({ ...form, typ, kategorie: anKategorien(typ)[0].id });
            }}
          >
            <option value="ausgabe">Werbungskosten</option>
            <option value="einnahme">Einnahme</option>
          </select>
        </div>
        <div className="field">
          <label>Datum</label>
          <input type="date" value={form.datum} onChange={(e) => setForm({ ...form, datum: e.target.value })} />
        </div>
        <div className="field">
          <label>Kategorie</label>
          <select value={form.kategorie} onChange={(e) => setForm({ ...form, kategorie: e.target.value })}>
            {kategorien.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
        </div>
        <div className="field field--num">
          <label>Betrag</label>
          <input type="number" step="0.01" placeholder="0,00" value={form.betrag}
            onChange={(e) => setForm({ ...form, betrag: e.target.value })} />
        </div>
        <div className="field field--wide">
          <label>Beschreibung</label>
          <input type="text" placeholder="z. B. Bahnticket, Fachbuch, Novemberlohn …" value={form.beschreibung}
            onChange={(e) => setForm({ ...form, beschreibung: e.target.value })} />
        </div>
        {form.typ === "ausgabe" && (
          <BelegFields
            vorhanden={form.belegVorhanden}
            foto={form.belegFoto}
            referenz={form.belegRef}
            onChange={(patch) => setForm({ ...form, ...patch })}
          />
        )}
        <button type="submit" className="btn-primary">
          <Plus size={15} /> Erfassen
        </button>
        {justAdded && <div className="stamp-flash"><Stamp /></div>}
      </form>

      <EntryTable
        rows={yearEntries.map((e) => ({
          id: e.id,
          cells: [
            e.datum,
            e.typ === "einnahme" ? "Einnahme" : "Werbungskosten",
            anKategorieLabel(e),
            e.beschreibung || "—",
            (e.typ === "einnahme" ? "+ " : "− ") + fmtEUR(e.betrag),
          ],
          beleg: e.typ !== "einnahme" && (e.belegVorhanden ?? e.beleg),
          belegFoto: e.belegFoto,
          belegRef: e.belegRef,
          neg: (e.typ || "ausgabe") === "ausgabe",
        }))}
        headers={["Datum", "Typ", "Kategorie", "Beschreibung", "Betrag"]}
        onDelete={remove}
        emptyText="Noch keine Einträge für dieses Jahr erfasst."
      />

      <div className="sum-row-group">
        {sumEinnahmen > 0 && <div className="sum-row">Einnahmen {year}: <strong>{fmtEUR(sumEinnahmen)}</strong></div>}
        <div className="sum-row">Werbungskosten {year}: <strong>{fmtEUR(sumAusgaben)}</strong></div>
      </div>

      {(ausgabenBreakdown.length > 0 || einnahmenBreakdown.length > 0) && (
        <div className="breakdown-grid">
          {ausgabenBreakdown.length > 0 && (
            <CategoryBar title="Werbungskosten nach Kategorie" data={ausgabenBreakdown} accent="var(--gold)" />
          )}
          {einnahmenBreakdown.length > 0 && (
            <CategoryBar title="Einnahmen nach Kategorie" data={einnahmenBreakdown} accent="var(--gold)" />
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- VuV ---------- */

function VuvTab({ year, objekte, setObjekte, entries, setEntries }) {
  const [newObjekt, setNewObjekt] = useState("");
  const [form, setForm] = useState({ objektId: "", datum: today(), typ: "ausgabe", kategorie: "afa", betrag: "", beschreibung: "", belegVorhanden: true, belegFoto: null, belegRef: "" });
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!form.objektId && objekte.length) setForm((f) => ({ ...f, objektId: objekte[0].id }));
  }, [objekte, form.objektId]);

  const addObjekt = (e) => {
    e.preventDefault();
    if (!newObjekt.trim()) return;
    const o = { id: uid(), name: newObjekt.trim() };
    setObjekte([...objekte, o]);
    setNewObjekt("");
  };

  const kategorien = form.typ === "einnahme" ? VUV_EINNAHMEN_KAT : VUV_AUSGABEN_KAT;

  const add = (e) => {
    e.preventDefault();
    if (!form.betrag || !form.objektId) return;
    const entry = { id: uid(), ...form, betrag: Number(form.betrag) };
    setEntries([entry, ...entries]);
    setForm({ ...form, betrag: "", beschreibung: "", belegFoto: null, belegRef: "" });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };
  const remove = (id) => setEntries(entries.filter((e) => e.id !== id));

  const yearEntries = entries
    .filter((e) => yearOf(e.datum) === year && (!form.objektId || e.objektId === form.objektId))
    .sort((a, b) => b.datum.localeCompare(a.datum));

  if (objekte.length === 0) {
    return (
      <div className="stack">
        <SectionTitle sub="Lege zuerst ein Mietobjekt an – danach kannst du Einnahmen und Ausgaben erfassen.">
          Vermietung &amp; Verpachtung
        </SectionTitle>
        <form className="entry-form entry-form--single" onSubmit={addObjekt}>
          <div className="field field--wide">
            <label>Objektbezeichnung</label>
            <input type="text" placeholder="z. B. ETW Musterstraße 12" value={newObjekt}
              onChange={(e) => setNewObjekt(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary"><Plus size={15} /> Objekt anlegen</button>
        </form>
      </div>
    );
  }

  return (
    <div className="stack">
      <SectionTitle sub="Einnahmen und Ausgaben je Objekt, sauber getrennt nach Erhaltungs- und Herstellungsaufwand.">
        Vermietung &amp; Verpachtung
      </SectionTitle>

      <form className="entry-form" onSubmit={add}>
        <div className="field">
          <label>Objekt</label>
          <select value={form.objektId} onChange={(e) => setForm({ ...form, objektId: e.target.value })}>
            {objekte.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Datum</label>
          <input type="date" value={form.datum} onChange={(e) => setForm({ ...form, datum: e.target.value })} />
        </div>
        <div className="field">
          <label>Typ</label>
          <select value={form.typ} onChange={(e) => setForm({ ...form, typ: e.target.value, kategorie: e.target.value === "einnahme" ? VUV_EINNAHMEN_KAT[0].id : VUV_AUSGABEN_KAT[0].id })}>
            <option value="einnahme">Einnahme</option>
            <option value="ausgabe">Ausgabe</option>
          </select>
        </div>
        <div className="field">
          <label>Kategorie</label>
          <select value={form.kategorie} onChange={(e) => setForm({ ...form, kategorie: e.target.value })}>
            {kategorien.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </div>
        <div className="field field--num">
          <label>Betrag</label>
          <input type="number" step="0.01" placeholder="0,00" value={form.betrag}
            onChange={(e) => setForm({ ...form, betrag: e.target.value })} />
        </div>
        <div className="field field--wide">
          <label>Beschreibung</label>
          <input type="text" placeholder="z. B. Handwerkerrechnung Bad" value={form.beschreibung}
            onChange={(e) => setForm({ ...form, beschreibung: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary"><Plus size={15} /> Erfassen</button>
        {justAdded && <div className="stamp-flash"><Stamp /></div>}
      </form>

      {form.typ === "ausgabe" && (
        <BelegFields
          vorhanden={form.belegVorhanden}
          foto={form.belegFoto}
          referenz={form.belegRef}
          onChange={(patch) => setForm({ ...form, ...patch })}
        />
      )}

      <form className="entry-form entry-form--single entry-form--muted" onSubmit={addObjekt}>
        <div className="field field--wide">
          <label>Weiteres Objekt anlegen</label>
          <input type="text" placeholder="z. B. Garage Rottweil" value={newObjekt} onChange={(e) => setNewObjekt(e.target.value)} />
        </div>
        <button type="submit" className="btn-secondary"><Plus size={15} /> Anlegen</button>
      </form>

      <EntryTable
        rows={yearEntries.map((e) => ({
          id: e.id,
          cells: [
            e.datum,
            e.typ === "einnahme" ? "Einnahme" : "Ausgabe",
            (e.typ === "einnahme" ? VUV_EINNAHMEN_KAT : VUV_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie,
            e.beschreibung || "—",
            (e.typ === "einnahme" ? "+ " : "− ") + fmtEUR(e.betrag),
          ],
          beleg: e.typ === "ausgabe" && e.belegVorhanden,
          belegFoto: e.belegFoto,
          belegRef: e.belegRef,
          neg: e.typ === "ausgabe",
        }))}
        headers={["Datum", "Typ", "Kategorie", "Beschreibung", "Betrag"]}
        onDelete={remove}
        emptyText="Für dieses Objekt und Jahr sind noch keine Buchungen erfasst."
      />
    </div>
  );
}

/* ---------- §18 EStG ---------- */

function Par18Tab({ year, entries, setEntries }) {
  const [form, setForm] = useState({ typ: "einnahme", datum: today(), kategorie: "honorar", betrag: "", beschreibung: "", belegVorhanden: true, belegFoto: null, belegRef: "" });
  const [justAdded, setJustAdded] = useState(false);

  const kategorien = form.typ === "einnahme" ? SEC18_EINNAHMEN_KAT : SEC18_AUSGABEN_KAT;

  const add = (e) => {
    e.preventDefault();
    if (!form.betrag) return;
    const entry = { id: uid(), ...form, betrag: Number(form.betrag) };
    setEntries([entry, ...entries]);
    setForm({ ...form, betrag: "", beschreibung: "", belegFoto: null, belegRef: "" });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };
  const remove = (id) => setEntries(entries.filter((e) => e.id !== id));

  const yearEntries = entries.filter((e) => yearOf(e.datum) === year).sort((a, b) => b.datum.localeCompare(a.datum));
  const sumEinnahmen = yearEntries.filter((e) => e.typ === "einnahme").reduce((s, e) => s + Number(e.betrag || 0), 0);
  const sumAusgaben = yearEntries.filter((e) => e.typ === "ausgabe").reduce((s, e) => s + Number(e.betrag || 0), 0);
  const ausgabenBreakdown = breakdownByKategorie(yearEntries.filter((e) => e.typ === "ausgabe"), SEC18_AUSGABEN_KAT);

  return (
    <div className="stack">
      <SectionTitle sub="Einnahmen und Betriebsausgaben aus selbständiger Nebentätigkeit — Grundlage für die Einnahmen-Überschuss-Rechnung (Anlage EÜR / S).">
        §18 EStG – Selbständige Arbeit
      </SectionTitle>

      <form className="entry-form" onSubmit={add}>
        <div className="field">
          <label>Typ</label>
          <select
            value={form.typ}
            onChange={(e) => {
              const typ = e.target.value;
              const kat = typ === "einnahme" ? SEC18_EINNAHMEN_KAT : SEC18_AUSGABEN_KAT;
              setForm({ ...form, typ, kategorie: kat[0].id });
            }}
          >
            <option value="einnahme">Einnahme</option>
            <option value="ausgabe">Ausgabe</option>
          </select>
        </div>
        <div className="field">
          <label>Datum</label>
          <input type="date" value={form.datum} onChange={(e) => setForm({ ...form, datum: e.target.value })} />
        </div>
        <div className="field">
          <label>Kategorie</label>
          <select value={form.kategorie} onChange={(e) => setForm({ ...form, kategorie: e.target.value })}>
            {kategorien.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </div>
        <div className="field field--num">
          <label>Betrag</label>
          <input type="number" step="0.01" placeholder="0,00" value={form.betrag}
            onChange={(e) => setForm({ ...form, betrag: e.target.value })} />
        </div>
        <div className="field field--wide">
          <label>Beschreibung</label>
          <input type="text" placeholder="z. B. Rechnung Nr. 003, Adobe-Abo …" value={form.beschreibung}
            onChange={(e) => setForm({ ...form, beschreibung: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary"><Plus size={15} /> Erfassen</button>
        {justAdded && <div className="stamp-flash"><Stamp /></div>}
      </form>

      {form.typ === "ausgabe" && (
        <BelegFields
          vorhanden={form.belegVorhanden}
          foto={form.belegFoto}
          referenz={form.belegRef}
          onChange={(patch) => setForm({ ...form, ...patch })}
        />
      )}

      <EntryTable
        rows={yearEntries.map((e) => ({
          id: e.id,
          cells: [
            e.datum,
            e.typ === "einnahme" ? "Einnahme" : "Ausgabe",
            (e.typ === "einnahme" ? SEC18_EINNAHMEN_KAT : SEC18_AUSGABEN_KAT).find((k) => k.id === e.kategorie)?.label ?? e.kategorie,
            e.beschreibung || "—",
            (e.typ === "einnahme" ? "+ " : "− ") + fmtEUR(e.betrag),
          ],
          beleg: e.typ === "ausgabe" && e.belegVorhanden,
          belegFoto: e.belegFoto,
          belegRef: e.belegRef,
          neg: e.typ === "ausgabe",
        }))}
        headers={["Datum", "Typ", "Kategorie", "Beschreibung", "Betrag"]}
        onDelete={remove}
        emptyText="Für dieses Jahr sind noch keine Buchungen erfasst."
      />

      <div className="sum-row-group">
        <div className="sum-row">Einnahmen {year}: <strong>{fmtEUR(sumEinnahmen)}</strong></div>
        <div className="sum-row">Ausgaben {year}: <strong>{fmtEUR(sumAusgaben)}</strong></div>
        <div className="sum-row">Überschuss {year}: <strong>{fmtEUR(sumEinnahmen - sumAusgaben)}</strong></div>
      </div>

      {ausgabenBreakdown.length > 0 && (
        <div className="breakdown-grid">
          <CategoryBar title="Ausgaben nach Kategorie" data={ausgabenBreakdown} accent="var(--slate)" />
        </div>
      )}
    </div>
  );
}

/* ---------- Generic Entry Table ---------- */

function EntryTable({ rows, headers, onDelete, emptyText }) {
  if (rows.length === 0) return <p className="empty">{emptyText}</p>;
  return (
    <div className="table-wrap">
      <table className="entries">
        <thead>
          <tr>
            {headers.map((h) => <th key={h}>{h}</th>)}
            <th aria-hidden="true"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.neg ? "row--neg" : ""}>
              {r.cells.map((c, i) => (
                <td key={i} className={i === r.cells.length - 1 ? "num" : ""}>
                  {i === 0 ? (
                    <span className="cell-with-stamp">
                      {c}
                      {r.belegFoto ? (
                        <img
                          src={r.belegFoto}
                          alt="Beleg"
                          className="row-thumb"
                          title={r.belegRef || "Beleg-Foto — antippen zum Vergrößern"}
                          onClick={() => openPhoto(r.belegFoto)}
                        />
                      ) : r.belegRef ? (
                        <span className="stamp stamp--small" title={r.belegRef}>{r.belegRef}</span>
                      ) : (
                        r.beleg && <Stamp small />
                      )}
                    </span>
                  ) : c}
                </td>
              ))}
              <td className="col-action">
                <button className="icon-btn" onClick={() => onDelete(r.id)} aria-label="Löschen"><Trash2 size={14} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Leitfaden ---------- */

function QuickCheck() {
  const groups = [
    {
      icon: Car, title: "Arbeitnehmer", accent: "var(--gold)",
      ja: ["Arbeitsweg", "Home-Office-Tage", "Fachliteratur & Kurse", "Bewerbungsfahrten"],
      nein: ["Alltagskleidung", "Rein private Anschaffungen"],
    },
    {
      icon: Home, title: "Vermietung", accent: "var(--forest)",
      ja: ["Darlehenszinsen", "Reparaturen", "Hausverwaltung", "Grundsteuer"],
      nein: ["Tilgung", "Private Renovierungswünsche"],
    },
    {
      icon: Briefcase, title: "§18 EStG", accent: "var(--slate)",
      ja: ["Arbeitsmittel", "Software", "Kundenfahrten", "Werbung"],
      nein: ["Privatanteil gemischter Kosten", "Lebenshaltung"],
    },
  ];
  return (
    <div className="qc-grid">
      {groups.map((g) => (
        <div key={g.title} className="qc-card" style={{ "--accent": g.accent }}>
          <div className="qc-card__head">
            <g.icon size={15} />
            <span>{g.title}</span>
          </div>
          <div className="qc-chips">
            {g.ja.map((x) => (
              <span className="chip chip--yes" key={x}><Check size={11} strokeWidth={3} />{x}</span>
            ))}
            {g.nein.map((x) => (
              <span className="chip chip--no" key={x}><X size={11} strokeWidth={3} />{x}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Leitfaden() {
  return (
    <div className="stack">
      <SectionTitle sub="Schnellcheck zum Scrollen, Details zum Aufklappen — kein Ersatz für Steuerberatung, aber ein guter Start vor der Erklärung.">
        Leitfaden
      </SectionTitle>

      <QuickCheck />

      <h3 className="group-title" style={{ "--accent": "var(--gold)" }}>Arbeitnehmer</h3>
      <TipItem title="Fahrtkosten / Pendlerpauschale" accent="var(--gold)">
        <ul>
          <li>Einfache Entfernung Wohnung → erste Tätigkeitsstätte zählt, egal mit welchem Verkehrsmittel.</li>
          <li>An Homeoffice-Tagen gilt die Homeoffice-Pauschale statt der Pendlerpauschale — nie beides am selben Tag.</li>
          <li>Keine Belege nötig, nur Tage bzw. Kilometer angeben.</li>
          <li>Aktuelle Cent-Sätze ändern sich gelegentlich — vor Abgabe kurz gegenchecken.</li>
        </ul>
      </TipItem>
      <TipItem title="Home-Office-Pauschale vs. Arbeitszimmer" accent="var(--gold)">
        <ul>
          <li>Tagespauschale: keine Anforderungen an den Raum.</li>
          <li>Eigenes Arbeitszimmer (fast nur beruflich genutzt, abgetrennt) lohnt sich nur, wenn es Mittelpunkt der gesamten Tätigkeit ist — betrifft die wenigsten.</li>
        </ul>
      </TipItem>
      <TipItem title="Arbeitsmittel & Fortbildung" accent="var(--gold)">
        <ul>
          <li>Ja: Fachliteratur, Berufskleidung, Laptop/Zubehör (anteilig bei Mischnutzung), Fortbildung inkl. Fahrt & Übernachtung.</li>
          <li>Nein: rein private Anschaffungen ohne Berufsbezug.</li>
        </ul>
      </TipItem>
      <TipItem title="Bewerbung & doppelte Haushaltsführung" accent="var(--gold)">
        <ul>
          <li>Bewerbungskosten zählen auch bei Absage — Fotos, Fahrten, Mappen.</li>
          <li>Zweiter Haushalt aus beruflichem Anlass: Miete, Fahrten, in den ersten drei Monaten auch Verpflegungsmehraufwand.</li>
        </ul>
      </TipItem>
      <TipItem title="Pauschbetrag im Blick behalten" accent="var(--gold)">
        <ul>
          <li>Wird automatisch angesetzt — Einzelnachweis lohnt sich erst darüber.</li>
          <li>Die Übersicht in dieser Akte zeigt dir das direkt an.</li>
        </ul>
      </TipItem>

      <h3 className="group-title" style={{ "--accent": "var(--forest)" }}>Vermietung &amp; Verpachtung</h3>
      <TipItem title="Erhaltungs- vs. Herstellungsaufwand" accent="var(--forest)">
        <ul>
          <li>Erhaltungsaufwand (laufende Reparaturen) → sofort in voller Höhe absetzbar.</li>
          <li>Renovierung in den ersten 3 Jahren netto über 15 % der Gebäude-Anschaffungskosten → gilt als Herstellungskosten, nur über AfA verteilt.</li>
          <li>Bei größeren Maßnahmen kurz nach dem Kauf: Grenze genau durchrechnen.</li>
        </ul>
      </TipItem>
      <TipItem title="AfA" accent="var(--forest)">
        <ul>
          <li>Gebäude linear über die Nutzungsdauer, Grund und Boden nicht.</li>
          <li>Nur der Gebäudeanteil zählt — saubere Kaufpreisaufteilung erspart spätere Diskussionen.</li>
        </ul>
      </TipItem>
      <TipItem title="Schuldzinsen & Finanzierung" accent="var(--forest)">
        <ul>
          <li>Zinsen für Finanzierung des Objekts: Werbungskosten. Tilgung: nicht.</li>
          <li>Disagio/Damnum: sofort oder über die Zinsbindung verteilt absetzbar.</li>
        </ul>
      </TipItem>
      <TipItem title="Umlagefähige Nebenkosten" accent="var(--forest)">
        <ul>
          <li>Vorauszahlung = Einnahme, tatsächliche Kosten = Ausgabe — beide Seiten sauber erfassen, damit sie sich am Jahresende gegenüberstehen.</li>
        </ul>
      </TipItem>

      <h3 className="group-title" style={{ "--accent": "var(--slate)" }}>§18 EStG — Selbständige Nebentätigkeit</h3>
      <TipItem title="Einnahmen-Überschuss-Rechnung" accent="var(--slate)">
        <ul>
          <li>Gewinn = Betriebseinnahmen − Betriebsausgaben, im Zeitpunkt des Zu-/Abflusses (Anlage EÜR zur Anlage S).</li>
          <li>Keine Bilanzierung nötig in diesem Umfang.</li>
        </ul>
      </TipItem>
      <TipItem title="Freiberuflich oder gewerblich?" accent="var(--slate)">
        <ul>
          <li>§18 gilt für Katalogberufe (beratend, schriftstellerisch, unterrichtend u. ä.).</li>
          <li>Ohne diesen Bezug: eher Gewerbebetrieb (§15) mit Gewerbesteuerpflicht — im Zweifel kurz prüfen.</li>
        </ul>
      </TipItem>
      <TipItem title="Kleinunternehmerregelung (§19 UStG)" accent="var(--slate)">
        <ul>
          <li>Bei geringem Umsatz: Verzicht auf Umsatzsteuer möglich (keine USt auf Rechnungen, aber auch kein Vorsteuerabzug).</li>
          <li>Umsatzgrenzen ändern sich gelegentlich — vor der ersten Rechnung aktuellen Stand prüfen.</li>
        </ul>
      </TipItem>
      <TipItem title="Typische Betriebsausgaben" accent="var(--slate)">
        <ul>
          <li>Arbeitsmittel, Software-Abos, Fachliteratur, Kundenfahrten, Fortbildung, Werbung.</li>
          <li>Gemischt genutzte Dinge (z. B. Laptop) nur anteilig ansetzen.</li>
        </ul>
      </TipItem>

      <h3 className="group-title" style={{ "--accent": "var(--seal)" }}>Aufzeichnungspflichten allgemein</h3>
      <TipItem title="Belege & Aufbewahrung" accent="var(--seal)">
        <ul>
          <li>Keine gesetzliche Pflicht für Arbeitnehmer/private Vermieter — aber griffbereit bis zur Bestandskraft des Bescheids halten.</li>
          <li>Am einfachsten: zeitnah digitalisieren und direkt hier in der Akte ablegen, statt im Frühjahr zu suchen.</li>
        </ul>
      </TipItem>
    </div>
  );
}

/* ---------- Fonts & Styles ---------- */

function Fonts() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
    `}</style>
  );
}

function Styles() {
  return (
    <style>{`
      .app-shell {
        --paper: #edeee7;
        --paper-raised: #f7f6f1;
        --ink: #1c3336;
        --ink-soft: #4d6265;
        --hairline: #cac3ae;
        --gold: #9c6f2b;
        --forest: #3f6b4b;
        --slate: #34546e;
        --seal: #a13d2e;
        font-family: 'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif;
        background: var(--paper);
        color: var(--ink);
        max-width: 760px;
        margin: 0 auto;
        padding: 20px 0 32px;
        min-height: 100%;
        box-sizing: border-box;
      }
      .app-shell * { box-sizing: border-box; }
      .app-shell--loading { display: flex; align-items: center; justify-content: center; min-height: 320px; }
      .loading-mark { font-family: 'Fraunces', serif; font-size: 18px; color: var(--ink-soft); }

      .folder-header {
        display: flex; align-items: flex-end; justify-content: space-between;
        border-bottom: 2px solid var(--ink); padding-bottom: 12px; margin-bottom: 4px;
      }
      .eyebrow {
        display: block; font-family: 'IBM Plex Mono', monospace; font-size: 11px;
        letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-soft); margin-bottom: 2px;
      }
      .folder-header h1 {
        font-family: 'Fraunces', serif; font-weight: 700; font-size: 34px; margin: 0; letter-spacing: -0.01em;
      }
      .folder-header__year { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
      .folder-header__year label {
        font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: var(--ink-soft); text-transform: uppercase; letter-spacing: 0.08em;
      }
      .folder-header__year input {
        width: 84px; font-family: 'IBM Plex Mono', monospace; font-size: 18px; text-align: right;
        border: none; background: transparent; color: var(--ink); border-bottom: 1px solid var(--hairline); padding: 2px 0;
      }
      .folder-header__year input:focus { outline: none; border-color: var(--ink); }

      .tabs { display: flex; gap: 4px; margin-top: 18px; }
      .tab {
        flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px;
        padding: 10px 6px 9px; border: 1px solid var(--hairline); border-bottom: none;
        border-radius: 7px 7px 0 0; background: #e2e0d5; color: var(--ink-soft);
        font-family: 'IBM Plex Sans', sans-serif; font-size: 12px; cursor: pointer;
        transform: translateY(4px); transition: transform .15s ease, background .15s ease, color .15s ease;
      }
      .tab__roman { font-family: 'Fraunces', serif; font-size: 15px; font-weight: 600; }
      .tab--active {
        background: var(--paper-raised); color: var(--accent); transform: translateY(0);
        border-color: var(--hairline); box-shadow: 0 -2px 0 var(--accent) inset;
      }
      .tab:hover:not(.tab--active) { color: var(--ink); }

      .sheet {
        background: var(--paper-raised); border: 1px solid var(--hairline);
        border-radius: 0 4px 4px 4px; padding: 22px 18px 26px; box-shadow: 0 1px 0 rgba(0,0,0,0.03);
      }

      .stack { display: flex; flex-direction: column; gap: 16px; }
      .section-title h2 { font-family: 'Fraunces', serif; font-size: 22px; margin: 0 0 2px; }
      .section-title p { margin: 0; font-size: 13px; color: var(--ink-soft); }

      .entry-form {
        display: flex; flex-wrap: wrap; gap: 12px; align-items: end; position: relative;
        padding: 14px; background: #f2f1e9; border: 1px dashed var(--hairline); border-radius: 6px;
      }
      .entry-form--single { align-items: center; }
      .entry-form--muted { background: transparent; border-style: solid; }
      .field { display: flex; flex-direction: column; gap: 4px; min-width: 120px; }
      .field--num { min-width: 100px; }
      .field--wide { flex: 1 1 220px; }
      .field label { font-size: 11px; color: var(--ink-soft); text-transform: uppercase; letter-spacing: 0.06em; }
      .field input, .field select {
        font-family: 'IBM Plex Sans', sans-serif; font-size: 14px; padding: 7px 8px;
        border: 1px solid var(--hairline); border-radius: 4px; background: #fff; color: var(--ink);
      }
      .field input:focus, .field select:focus { outline: 2px solid var(--accent, var(--ink)); outline-offset: 1px; }
      .checkbox { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--ink-soft); }

      .btn-primary, .btn-secondary {
        display: inline-flex; align-items: center; gap: 6px; font-family: 'IBM Plex Sans', sans-serif;
        font-size: 13px; font-weight: 500; padding: 9px 14px; border-radius: 4px; border: none; cursor: pointer;
      }
      .btn-primary { background: var(--ink); color: var(--paper-raised); }
      .btn-primary:hover { background: #142527; }
      .btn-secondary { background: transparent; border: 1px solid var(--hairline); color: var(--ink); }

      .stamp {
        display: inline-flex; align-items: center; gap: 3px; font-family: 'IBM Plex Mono', monospace;
        font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--seal);
        border: 1px solid var(--seal); border-radius: 999px; padding: 1px 7px; transform: rotate(-4deg);
      }
      .stamp--small { font-size: 9px; padding: 0 5px; }
      .cell-with-stamp { display: inline-flex; align-items: center; gap: 6px; }
      .stamp-flash {
        position: absolute; right: 14px; top: -10px; animation: stampIn .5s ease-out;
      }
      @keyframes stampIn {
        0% { opacity: 0; transform: scale(1.6) rotate(-16deg); }
        60% { opacity: 1; transform: scale(0.95) rotate(-2deg); }
        100% { opacity: 1; transform: scale(1) rotate(-4deg); }
      }
      @media (prefers-reduced-motion: reduce) { .stamp-flash { animation: none; } }

      .table-wrap { overflow-x: auto; }
      table.entries { width: 100%; border-collapse: collapse; font-size: 13.5px; }
      table.entries th {
        text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;
        color: var(--ink-soft); border-bottom: 1px solid var(--hairline); padding: 6px 8px;
      }
      table.entries td { padding: 8px 8px; border-bottom: 1px solid #ded9c9; }
      table.entries td.num { font-family: 'IBM Plex Mono', monospace; text-align: right; }
      table.entries tr.row--neg td.num { color: var(--seal); }
      .col-action { width: 32px; }
      .icon-btn { background: none; border: none; color: var(--ink-soft); cursor: pointer; padding: 4px; }
      .icon-btn:hover { color: var(--seal); }

      .sum-row { text-align: right; font-family: 'IBM Plex Mono', monospace; font-size: 14px; border-top: 1px solid var(--hairline); padding-top: 10px; }
      .sum-row-group { display: flex; flex-direction: column; gap: 4px; }
      .sum-row-group .sum-row:first-child { border-top: 1px solid var(--hairline); }
      .sum-row-group .sum-row + .sum-row { border-top: none; padding-top: 0; }

      .breakdown-grid { display: flex; flex-direction: column; gap: 18px; margin-top: 4px; }
      .category-bar { border-top: 1px solid var(--hairline); padding-top: 12px; }
      .category-bar h3 {
        font-family: 'Fraunces', serif; font-size: 14px; font-weight: 600; margin: 0 0 6px; color: var(--ink);
      }

      .steuer-box {
        background: #f2f1e9; border: 1px solid var(--hairline); border-radius: 8px; padding: 16px;
      }
      .steuer-box__head { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 12px; color: var(--slate); }
      .steuer-box__head h3 { font-family: 'Fraunces', serif; font-size: 15px; margin: 0 0 2px; color: var(--ink); }
      .steuer-box__head p { margin: 0; font-size: 12px; color: var(--ink-soft); line-height: 1.4; }
      .steuer-row {
        display: grid; grid-template-columns: 1fr auto auto auto; gap: 10px; align-items: center;
        padding: 7px 0; font-size: 13px;
      }
      .steuer-row__label { color: var(--ink); }
      .steuer-row__base { color: var(--ink-soft); font-family: 'IBM Plex Mono', monospace; font-size: 12px; white-space: nowrap; }
      .steuer-row__input { display: flex; align-items: center; gap: 4px; font-family: 'IBM Plex Mono', monospace; font-size: 13px; }
      .steuer-row__input input {
        width: 56px; font-family: 'IBM Plex Mono', monospace; font-size: 13px; padding: 4px 6px;
        border: 1px solid var(--hairline); border-radius: 4px; background: #fff; text-align: right;
      }
      .steuer-row__result { font-family: 'IBM Plex Mono', monospace; font-size: 13px; min-width: 76px; text-align: right; }
      .steuer-row__result--big { font-size: 16px; font-weight: 600; color: var(--slate); }
      .steuer-divider { border-top: 1px dashed var(--hairline); margin: 8px 0; }
      .steuer-row--sum { grid-template-columns: 1fr auto; }
      .steuer-saldo {
        margin-top: 12px; padding: 10px 12px; border-radius: 6px; font-size: 13.5px; text-align: right;
      }
      .steuer-saldo--nachzahlung { background: #f3e3df; color: var(--seal); }
      .steuer-saldo--erstattung { background: #e4ece2; color: var(--forest); }

      .ledger { width: 100%; border-collapse: collapse; }
      .ledger td { padding: 9px 6px; border-bottom: 1px solid #ded9c9; font-size: 13.5px; vertical-align: top; }
      .ledger td.num { font-family: 'IBM Plex Mono', monospace; text-align: right; white-space: nowrap; }
      .ledger td.num.neg { color: var(--seal); }
      .ledger td.hint { color: var(--ink-soft); font-size: 12px; }
      .footnote { font-size: 12px; color: var(--ink-soft); }

      .hint { color: var(--ink-soft); font-size: 12px; }

      .group-title { font-family: 'Fraunces', serif; font-size: 16px; margin: 6px 0 -6px; color: var(--accent); border-bottom: 1px solid var(--hairline); padding-bottom: 6px; }
      .tip-item { border-bottom: 1px solid #ded9c9; }
      .tip-head {
        width: 100%; display: flex; justify-content: space-between; align-items: center;
        background: none; border: none; padding: 11px 2px; font-family: 'IBM Plex Sans', sans-serif;
        font-size: 14px; font-weight: 500; color: var(--ink); cursor: pointer; text-align: left;
      }
      .chev { transition: transform .15s ease; color: var(--accent); }
      .chev--open { transform: rotate(180deg); }
      .tip-body { padding: 0 2px 14px; font-size: 13.5px; line-height: 1.55; color: var(--ink-soft); }
      .tip-body ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 5px; }
      .tip-body li { padding-left: 2px; }

      .qc-grid { display: flex; flex-direction: column; gap: 10px; margin-top: 2px; }
      .qc-card { border: 1px solid var(--hairline); border-radius: 8px; padding: 12px 13px; background: #f2f1e9; border-top: 3px solid var(--accent); }
      .qc-card__head { display: flex; align-items: center; gap: 7px; color: var(--accent); font-family: 'Fraunces', serif; font-size: 14.5px; font-weight: 600; margin-bottom: 9px; }
      .qc-chips { display: flex; flex-wrap: wrap; gap: 6px; }
      .chip {
        display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; padding: 4px 9px;
        border-radius: 999px; font-family: 'IBM Plex Sans', sans-serif; font-weight: 500;
      }
      .chip--yes { background: #e4ece2; color: var(--forest); }
      .chip--no { background: #f3e3df; color: var(--seal); }

      .empty { font-size: 13px; color: var(--ink-soft); font-style: italic; }

      .app-footer {
        display: flex; justify-content: space-between; align-items: center; gap: 12px;
        margin-top: 18px; font-size: 11.5px; color: var(--ink-soft);
      }
      .link-btn {
        display: inline-flex; align-items: center; gap: 4px; background: none; border: none;
        color: var(--ink-soft); font-size: 11.5px; cursor: pointer; text-decoration: underline;
      }
      .link-btn:hover { color: var(--seal); }

      @media (max-width: 480px) {
        .folder-header h1 { font-size: 26px; }
        .tab__label { font-size: 10.5px; }
        .app-footer { flex-direction: column; align-items: flex-start; }
      }

      .beleg-fields {
        display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
        padding: 9px 12px; margin-top: -4px; background: #ece9dc; border-radius: 5px; font-size: 12.5px;
      }
      .beleg-photo-btn {
        display: inline-flex; align-items: center; gap: 5px; cursor: pointer; color: var(--ink);
        border: 1px solid var(--hairline); border-radius: 4px; padding: 5px 9px; background: #fff;
      }
      .beleg-photo-btn:hover { border-color: var(--ink); }
      .beleg-ref-input {
        flex: 1 1 200px; font-family: 'IBM Plex Sans', sans-serif; font-size: 12.5px; padding: 6px 8px;
        border: 1px solid var(--hairline); border-radius: 4px; background: #fff;
      }
      .beleg-thumb-wrap { position: relative; display: inline-flex; }
      .beleg-thumb {
        width: 34px; height: 34px; object-fit: cover; border-radius: 4px; border: 1px solid var(--hairline);
        cursor: pointer;
      }
      .beleg-thumb-wrap .icon-btn {
        position: absolute; top: -6px; right: -6px; background: var(--paper-raised); border-radius: 999px;
        border: 1px solid var(--hairline); padding: 1px;
      }
      .row-thumb {
        width: 20px; height: 20px; object-fit: cover; border-radius: 3px; border: 1px solid var(--hairline);
        cursor: pointer; vertical-align: middle;
      }

      .export-box {
        display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;
        border: 1px solid var(--hairline); border-radius: 8px; padding: 14px 16px; background: #f2f1e9;
      }
      .export-box h3 { font-family: 'Fraunces', serif; font-size: 15px; margin: 0 0 2px; }
      .export-box p { margin: 0; font-size: 12px; color: var(--ink-soft); }
      .export-box__actions { display: flex; gap: 8px; flex-wrap: wrap; }

      .print-only { display: none; }
      @media print {
        .no-print { display: none !important; }
        .print-only { display: block !important; }
        .app-shell { max-width: 100%; padding: 0; background: #fff; }
        .sheet { border: none; padding: 0; box-shadow: none; }
      }
      .print-report { font-family: 'IBM Plex Sans', sans-serif; color: #111; }
      .print-report h1 { font-family: 'Fraunces', serif; font-size: 22px; margin: 0 0 2px; }
      .print-report .print-sub { font-size: 11px; color: #555; margin: 0 0 16px; }
      .print-report h2 {
        font-family: 'Fraunces', serif; font-size: 15px; margin: 20px 0 4px; border-bottom: 1px solid #ccc; padding-bottom: 4px;
      }
      .print-report p { font-size: 12px; margin: 2px 0; }
      .print-report table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
      .print-report th, .print-report td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #ddd; }
      .print-report .print-footnote { margin-top: 24px; font-size: 10px; color: #777; }

      .lightbox {
        position: fixed; inset: 0; z-index: 50; background: rgba(20, 30, 32, 0.86);
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
        padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
      }
      .lightbox img { max-width: 100%; max-height: 78vh; border-radius: 6px; background: #fff; image-rendering: auto; }
      .export-status { margin-top: 6px !important; color: var(--forest); font-weight: 500; }
      .save-warning {
        background: #f3e3df; color: var(--seal); border: 1px solid var(--seal); border-radius: 6px;
        padding: 9px 12px; font-size: 12.5px; margin-bottom: 12px; display: flex; align-items: center;
        gap: 10px; flex-wrap: wrap;
      }
      .save-warning .link-btn { color: var(--seal); margin-left: auto; }
    `}</style>
  );
}
