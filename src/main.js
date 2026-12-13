// Mizan – eine Seite des Quran pro Tag
// Hauptprozess: Tageslogik, Fenster, Lesezeit, Erinnerungen, Autostart.

const { app, BrowserWindow, Menu, Tray, Notification, powerMonitor, ipcMain,
        nativeImage, nativeTheme, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

// ---------- Einstellungen ----------

const TEST = process.env.QD_TEST === '1';          // Testmodus: eigener Datenordner, 8 s statt 3 min
if (TEST) app.setPath('userData', path.join(app.getPath('appData'), 'Mizan-Test'));

const UNLOCK_SECONDS = 0;                           // Wartezeit bis „Gelesen“ (0 = sofort; z. B. 180 für 3 Minuten)
const DAY_START_HOUR = 4;                           // ein neuer Tag beginnt um 4 Uhr
const TOTAL_PAGES = 604;
const FIRST_PAGE = 1;                               // Startseite bei der allerersten Nutzung
const PREFETCH = 14;                                // so viele Seiten im Voraus herunterladen

const DIR = app.getPath('userData');
const CACHE = path.join(DIR, 'seiten');
const FONT_FILE = path.join(DIR, 'UthmanicHafs.woff2');
const STATE_FILE = path.join(DIR, 'state.json');
const SETTINGS_FILE = path.join(DIR, 'settings.json');
const LOG_FILE = path.join(DIR, 'log.txt');
const DATA = path.join(__dirname, '..', 'data');

const API = p => `https://api.quran.com/api/v4/verses/by_page/${p}?per_page=50&fields=text_qpc_hafs,juz_number&translations=27`;
const FONT_URL = 'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2';

fs.mkdirSync(CACHE, { recursive: true });

function log(s) {
  try { fs.appendFileSync(LOG_FILE, `${new Date().toISOString()}  ${s}\n`); } catch {}
}
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSON(file, obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, file);
}

// ---------- Zustand ----------

const defaultState = {
  nextPage: FIRST_PAGE, // Seite, die am nächsten Tag kommt
  quoteIndex: 0,        // nächstes Zitat
  day: null,            // aktueller Tag (JJJJ-MM-TT, ab 4 Uhr)
  dayPage: FIRST_PAGE,  // Seite des heutigen Tages
  stage: 'none',        // arabic | german | final | done
  dayQuote: null,
};
let state = Object.assign({}, defaultState, readJSON(STATE_FILE, {}));
const saveState = () => writeJSON(STATE_FILE, state);

let settings = Object.assign({ zoom: 1, autostart: true }, readJSON(SETTINGS_FILE, {}));
const saveSettings = () => writeJSON(SETTINGS_FILE, settings);

function dayKey(date = new Date()) {
  const d = new Date(date.getTime() - DAY_START_HOUR * 3600 * 1000);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---------- Mitgelieferte Daten (eigene Texte) ----------

const chapters = readJSON(path.join(DATA, 'chapters.json'), {});
const tafsir = readJSON(path.join(DATA, 'tafsir.json'), {});
const quotes = readJSON(path.join(DATA, 'zitate.json'), []);

// ---------- Quran-Text und Übersetzung (werden von quran.com geladen und zwischengespeichert) ----------

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toArabicDigits = n => String(n).replace(/[0-9]/g, d => AR_DIGITS[d]);
const cleanHtml = t => String(t || '')
  .replace(/<sup[^>]*>.*?<\/sup>/gs, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const inflight = new Map();
function fetchPage(p) {
  const file = path.join(CACHE, `${p}.json`);
  const cached = readJSON(file, null);
  if (cached && cached.length) return Promise.resolve(cached);
  if (inflight.has(p)) return inflight.get(p);
  const job = (async () => {
    const r = await fetch(API(p), { headers: { Accept: 'application/json', 'User-Agent': 'Mizan' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    const verses = d.verses.map(v => {
      const m = /^([\s\S]*?)[\s ]*([٠-٩]+)$/.exec(v.text_qpc_hafs);
      return {
        k: v.verse_key,
        s: Number(v.verse_key.split(':')[0]),
        a: v.verse_number,
        ar: (m ? m[1] : v.text_qpc_hafs).trim(),
        n: m ? m[2] : toArabicDigits(v.verse_number),
        de: cleanHtml(v.translations && v.translations[0] && v.translations[0].text),
      };
    });
    if (!verses.length) throw new Error('leere Seite');
    writeJSON(file, verses);
    return verses;
  })().finally(() => inflight.delete(p));
  inflight.set(p, job);
  return job;
}

let fontJob = null;
function ensureFont() {
  if (fs.existsSync(FONT_FILE) && fs.statSync(FONT_FILE).size > 10000) return Promise.resolve(true);
  if (!fontJob) fontJob = downloadFont().finally(() => { fontJob = null; });
  return fontJob;
}
async function downloadFont() {
  try {
    const r = await fetch(FONT_URL, { headers: { 'User-Agent': 'Mizan' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    fs.writeFileSync(FONT_FILE, Buffer.from(await r.arrayBuffer()));
    log('Schrift geladen');
    return true;
  } catch (e) { log(`Schrift konnte nicht geladen werden: ${e.message}`); return false; }
}

async function prefetch(from) {
  for (let i = 0; i < PREFETCH; i++) {
    const p = ((from - 1 + i) % TOTAL_PAGES) + 1;
    try { await fetchPage(p); } catch { return; }
  }
}

// ---------- Testhilfe: QD_SNAP=<Ordner> speichert Bilder jeder Stufe und klickt sich durch ----------

const SNAP = TEST && process.env.QD_SNAP;
function snapshot(stage) {
  setTimeout(async () => {
    if (!win) return;
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(SNAP, `${stage}${unlocked ? '-frei' : ''}.png`), img.toPNG());
    const fake = action => ipcMain.emit('qd', { sender: win.webContents }, { action });
    if (stage === 'arabic') fake('read');
    else if (stage === 'german') fake('next');
  }, 2500);
}

// ---------- Laufzeit ----------

let win = null, tray = null;
let pageReady = false, pendingScroll = null, closingByApp = false;
let activeSeconds = 0, unlocked = UNLOCK_SECONDS === 0, contentOk = false;
let screenLocked = false, asleep = false;

function resetTimer() { activeSeconds = 0; unlocked = UNLOCK_SECONDS === 0; }

function checkDay() {
  if (screenLocked || asleep) return;
  const today = dayKey();
  if (state.day === today) return;
  // Neuer Tag: Was gestern nicht als gelesen markiert wurde, bleibt einfach stehen.
  Object.assign(state, { day: today, dayPage: state.nextPage, stage: 'arabic', dayQuote: null });
  saveState();
  log(`Neuer Tag ${today}: Seite ${state.dayPage}`);
  resetTimer();
  openWindow();
  updateTray();
}

function onTick() {
  if (!win || state.stage !== 'arabic' || unlocked || !contentOk) return;
  if (!win.isVisible() || win.isMinimized() || screenLocked || asleep) return;
  activeSeconds += 1;
  if (activeSeconds >= UNLOCK_SECONDS) {
    unlocked = true;
    run('QD.unlock()');
  }
}

function run(js) { if (win && pageReady) win.webContents.executeJavaScript(js).catch(() => {}); }

function openWindow(scrollTo = null) {
  if (!win) {
    const wa = screen.getPrimaryDisplay().workArea;
    const w = Math.round(Math.min(980, wa.width * 0.7)), h = Math.round(Math.min(820, wa.height * 0.85));
    win = new BrowserWindow({
      width: w, height: h, x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2),
      minWidth: 620, minHeight: 500, show: false,
      title: 'Mizan', backgroundColor: '#1a2729', autoHideMenuBar: true,
      icon: path.join(__dirname, '..', 'build', 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
    });
    pageReady = false;
    pendingScroll = scrollTo;
    win.loadFile(path.join(__dirname, 'index.html'));
    win.webContents.on('did-finish-load', () => win && win.webContents.setZoomFactor(settings.zoom));
    win.once('ready-to-show', () => bringToFront());
    win.on('close', onWindowClose);
    win.on('closed', () => { win = null; pageReady = false; });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
  } else if (pageReady) {
    render(scrollTo);
    bringToFront();
  } else {
    pendingScroll = scrollTo;
  }
}

function bringToFront() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  if (process.platform === 'darwin') app.focus({ steal: true });
  win.moveTop();
  win.focus();
}

async function render(scrollTo = null) {
  if (!win || !pageReady) return;
  const page = state.dayPage;
  const fontOk = await ensureFont();
  let verses = null, error = null;
  try { verses = await fetchPage(page); } catch (e) { error = e.message; log(`Seite ${page} konnte nicht geladen werden: ${e.message}`); }
  contentOk = !!verses;
  const p = {
    page, stage: state.stage, unlocked, nextPage: state.nextPage,
    fontUrl: fontOk ? pathToFileURL(FONT_FILE).href : null,
    error: verses ? null : 'Die Seite konnte nicht geladen werden. Bitte prüfe die Internetverbindung.',
    verses: verses || [], chapters: {},
  };
  for (const v of p.verses) p.chapters[v.s] = chapters[v.s];
  if (state.stage === 'final') {
    if (tafsir[page]) p.tafsir = tafsir[page];
    if (state.dayQuote != null && quotes.length) p.quote = quotes[state.dayQuote % quotes.length];
  }
  run(`QD.render(${JSON.stringify(p)}, ${scrollTo ? JSON.stringify(scrollTo) : 'null'})`);
  if (SNAP) snapshot(state.stage);
  if (verses) prefetch(page + 1);
}

function closeWindow() {
  closingByApp = true;
  if (win) win.close();
  closingByApp = false;
}

ipcMain.on('qd', (e, m) => {
  if (!win || e.sender !== win.webContents || !m || typeof m.action !== 'string') return;
  switch (m.action) {
    case 'ready':
      pageReady = true;
      render(pendingScroll); pendingScroll = null;
      break;
    case 'retry':
      render();
      break;
    case 'read':
      if (state.stage !== 'arabic' || !unlocked) return;
      state.nextPage = state.dayPage % TOTAL_PAGES + 1;
      state.stage = 'german';
      saveState(); log(`Seite ${state.dayPage} gelesen`);
      render('s-de');
      break;
    case 'notread':
      if (state.stage !== 'arabic' || !unlocked) return;
      state.stage = 'done';
      saveState(); log(`Seite ${state.dayPage} nicht gelesen`);
      closeWindow(); updateTray();
      break;
    case 'next':
      if (state.stage !== 'german') return;
      state.stage = 'final';
      if (state.dayQuote == null) { state.dayQuote = state.quoteIndex; state.quoteIndex += 1; }
      saveState();
      render('s-fin');
      break;
    case 'close':
      state.stage = 'done'; saveState();
      closeWindow(); updateTray();
      break;
    case 'goto': {
      const n = Number(m.page);
      if (state.stage !== 'arabic' || !Number.isInteger(n) || n < 1 || n > TOTAL_PAGES) return;
      state.dayPage = n; saveState(); log(`Gehe zu Seite ${n}`);
      resetTimer();
      render();
      break;
    }
  }
});

// ---------- Schließen & Nachholen ----------

function onWindowClose() {
  if (closingByApp) return;
  if (state.stage === 'arabic' || state.stage === 'german') {
    log(`Fenster vorzeitig geschlossen (Stufe ${state.stage})`);
    if (state.stage === 'arabic') resetTimer();
    sendReminder();
  } else if (state.stage === 'final') {
    state.stage = 'done'; saveState(); updateTray();
  }
}

function sendReminder() {
  if (!Notification.isSupported()) return;
  const n = new Notification({
    title: 'Deine heutige Seite',
    body: state.stage === 'arabic'
      ? `Das Fenster wurde geschlossen, bevor du fertig warst. Klicke hier, um Seite ${state.dayPage} nachzuholen.`
      : `Die Übersetzung von Seite ${state.dayPage} wartet noch. Klicke hier, um weiterzulesen.`,
  });
  n.on('click', reopen);
  n.show();
}

function reopen() {
  // Nur am selben Tag (vor 4 Uhr) und nur, wenn noch nicht abgeschlossen
  if (state.day !== dayKey() || !['arabic', 'german', 'final'].includes(state.stage)) return;
  if (state.stage === 'arabic' && !win) resetTimer();
  log(`Wieder geöffnet (Stufe ${state.stage})`);
  openWindow(state.stage === 'german' ? 's-de' : state.stage === 'final' ? 's-fin' : null);
}

// ---------- Menü, Zoom, Tray, Autostart ----------

function setZoom(z) {
  settings.zoom = Math.min(2.5, Math.max(0.5, Math.round(z * 100) / 100));
  saveSettings();
  if (win) win.webContents.setZoomFactor(settings.zoom);
}

function buildMenu() {
  const template = [
    ...(process.platform === 'darwin' ? [{ label: 'Mizan', submenu: [{ role: 'hide', label: 'Ausblenden' }, { type: 'separator' }, { role: 'quit', label: 'Beenden' }] }] : []),
    { label: 'Bearbeiten', submenu: [
      { role: 'cut', label: 'Ausschneiden' }, { role: 'copy', label: 'Kopieren' },
      { role: 'paste', label: 'Einsetzen' }, { role: 'selectAll', label: 'Alles auswählen' } ] },
    { label: 'Darstellung', submenu: [
      { label: 'Vergrößern', accelerator: 'CmdOrCtrl+Plus', click: () => setZoom(settings.zoom * 1.1) },
      { label: 'Vergrößern', accelerator: 'CmdOrCtrl+=', visible: false, acceleratorWorksWhenHidden: true, click: () => setZoom(settings.zoom * 1.1) },
      { label: 'Verkleinern', accelerator: 'CmdOrCtrl+-', click: () => setZoom(settings.zoom / 1.1) },
      { label: 'Originalgröße', accelerator: 'CmdOrCtrl+0', click: () => setZoom(1) } ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setAutostart(on) {
  settings.autostart = on; saveSettings();
  if (TEST) return;
  if (process.platform === 'linux') {
    const dir = path.join(os.homedir(), '.config', 'autostart');
    const file = path.join(dir, 'mizan.desktop');
    try {
      if (on) {
        fs.mkdirSync(dir, { recursive: true });
        const exe = process.env.APPIMAGE || process.execPath;
        fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Mizan\nExec="${exe}"\nX-GNOME-Autostart-enabled=true\n`);
      } else if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (e) { log(`Autostart: ${e.message}`); }
  } else {
    app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true });
  }
}

function updateTray() {
  if (!tray) return;
  const today = state.day === dayKey();
  const open = today && ['arabic', 'german', 'final'].includes(state.stage);
  tray.setToolTip(open ? `Mizan – heute Seite ${state.dayPage}` : `Mizan – morgen Seite ${state.nextPage}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    open ? { label: `Seite ${state.dayPage} öffnen`, click: reopen }
         : { label: `Heute erledigt – morgen Seite ${state.nextPage}`, enabled: false },
    { type: 'separator' },
    { label: 'Beim Anmelden starten', type: 'checkbox', checked: settings.autostart, click: i => setAutostart(i.checked) },
    { type: 'separator' },
    { label: 'Beenden', click: () => { closingByApp = true; app.quit(); } },
  ]));
}

function createTray() {
  const file = path.join(__dirname, '..', 'build', process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png');
  const img = nativeImage.createFromPath(file);
  if (process.platform === 'darwin') img.setTemplateImage(true);
  tray = new Tray(img);
  tray.on('click', () => { if (process.platform !== 'darwin') reopen(); });
  updateTray();
}

// ---------- Start ----------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (['arabic', 'german', 'final'].includes(state.stage) && state.day === dayKey()) reopen();
    else if (Notification.isSupported()) new Notification({ title: 'Mizan', body: `Heute ist erledigt. Morgen kommt Seite ${state.nextPage}.` }).show();
  });

  app.whenReady().then(() => {
    nativeTheme.themeSource = 'dark';
    if (process.platform === 'win32') app.setAppUserModelId('app.mizan.quran');
    if (process.platform === 'darwin' && app.dock) app.dock.hide();
    buildMenu();
    createTray();
    if (!fs.existsSync(SETTINGS_FILE)) setAutostart(true); else if (settings.autostart) setAutostart(true);
    log(`Start, Zustand: Seite ${state.nextPage}, Tag ${state.day || '-'}, Stufe ${state.stage}`);

    powerMonitor.on('suspend', () => { asleep = true; });
    powerMonitor.on('resume', () => { asleep = false; log('Aufgewacht'); checkDay(); });
    powerMonitor.on('lock-screen', () => { screenLocked = true; });
    powerMonitor.on('unlock-screen', () => { screenLocked = false; log('Entsperrt'); checkDay(); if (win) bringToFront(); });

    setInterval(onTick, 1000);
    setInterval(() => { checkDay(); updateTray(); }, 60 * 1000);

    ensureFont();
    checkDay();
    // Nach einem Neustart am selben Tag: unfertige Seite wieder öffnen
    if (state.day === dayKey() && !win && ['arabic', 'german', 'final'].includes(state.stage)) {
      log(`Neustart am selben Tag, öffne wieder (Stufe ${state.stage})`);
      resetTimer();
      openWindow(state.stage === 'german' ? 's-de' : state.stage === 'final' ? 's-fin' : null);
    }
  });

  app.on('before-quit', () => { closingByApp = true; });
  // Die App läuft im Hintergrund weiter, auch wenn das Fenster zu ist.
  app.on('window-all-closed', () => {});
}
