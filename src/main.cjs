const { app, BrowserWindow, Menu, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
/* The graphics card draws the app, so motion follows the refresh rate of the screen. If its driver keeps
   crashing, this version remembers that and draws with the processor from the next start on.
   Starting with --disable-gpu does the same by hand. */
const SLOW = path.join(app.getPath('userData'), 'software-drawing');
try { if (fs.readFileSync(SLOW, 'utf8') === app.getVersion()) app.disableHardwareAcceleration(); } catch { /* no such file: all is well */ }
let crashes = 0;
app.on('child-process-gone', (_e, d) => { if (d.type === 'GPU' && !['clean-exit', 'killed'].includes(d.reason) && ++crashes === 2) try { fs.mkdirSync(path.dirname(SLOW), { recursive: true }); fs.writeFileSync(SLOW, app.getVersion()); } catch { /* the next start tries the graphics card again */ } });
/* One copy at a time: two would write to the same save, and the last one to close would win. */
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows(); if (!win) return;
    if (win.isMinimized()) win.restore(); win.show(); win.focus();
  });
  app.whenReady().then(createWindow);
}
function createWindow() {
  /* On a scaled display (125%, 150%...) the screen can be smaller than the size we would like. */
  const room = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.min(1360, room.width), height = Math.min(860, room.height);
  const win = new BrowserWindow({
    width, height, minWidth: Math.min(900, room.width), minHeight: Math.min(560, room.height), center: true,
    backgroundColor: '#0d1117', show: false, title: 'Breachpoint — TAyriBox',
    icon: path.join(__dirname, '..', 'static', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: false },
    autoHideMenuBar: true,
  });
  win.once('ready-to-show', () => { if (room.width <= 1360 || room.height <= 860) win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, '..', 'static', 'index.html'));
  const web = win.webContents;
  web.setWindowOpenHandler(({ url }) => { if (url.startsWith('http')) shell.openExternal(url); return { action: 'deny' }; });
  /* a file dropped on the window must not replace the app */
  web.on('will-navigate', (e) => e.preventDefault());
  /* right click: copy and paste, as everywhere else on Windows */
  web.on('context-menu', async (_e, p) => {
    const items = [], term = !p.isEditable && await web.executeJavaScript(`!!document.elementFromPoint(${+p.x}, ${+p.y})?.closest('.term')`).catch(() => false);
    if (p.isEditable) items.push({ role: 'cut', enabled: p.editFlags.canCut });
    if (p.isEditable || p.selectionText) items.push({ role: 'copy', enabled: !!p.selectionText });
    if (p.isEditable) items.push({ role: 'paste', enabled: p.editFlags.canPaste });
    else if (term) items.push({ label: 'Paste', click: () => web.paste() }); // a click in a terminal already put the cursor in it
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
}
Menu.setApplicationMenu(null);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
