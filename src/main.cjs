const { app, BrowserWindow, ipcMain, Menu, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { createNet } = require('./net.cjs');
/* Some graphics drivers leave the window black. If two starts in a row never got real use, or the driver crashed
   twice, this version draws with the processor. The launcher can switch back. */
const note = (name) => path.join(app.getPath('userData'), name);
const SLOW = note('software-drawing'),
  GOOD = note('graphics-good'),
  TRY = note('graphics-try');
const read = (f) => {
  try {
    const [v, more] = fs.readFileSync(f, 'utf8').split('\n');
    return v === app.getVersion() ? more || 'yes' : '';
  } catch {
    return '';
  }
};
const write = (f, more = '') => {
  try {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, app.getVersion() + '\n' + more);
  } catch {
    /* the next start decides again */
  }
};
const forget = (...files) => {
  for (const f of files)
    try {
      fs.unlinkSync(f);
    } catch {
      /* not there */
    }
};
const slowFromNowOn = (more = '') => {
  write(SLOW, more);
  forget(GOOD, TRY);
};
let drawing = 'graphics',
  tell = false,
  crashes = 0;
function chooseDrawing() {
  if (app.commandLine.hasSwitch('disable-gpu')) {
    drawing = 'software';
    app.disableHardwareAcceleration();
    return;
  }
  if (!read(SLOW) && !read(GOOD)) {
    const tries = read(TRY);
    if (+tries >= 2) slowFromNowOn();
    else write(TRY, tries ? '2' : '1');
  }
  const slow = read(SLOW);
  if (!slow) return;
  drawing = 'software';
  app.disableHardwareAcceleration();
  if (slow !== 'told') {
    tell = true;
    write(SLOW, 'told');
  }
}
app.on('child-process-gone', (_e, d) => {
  if (drawing === 'graphics' && d.type === 'GPU' && !['clean-exit', 'killed'].includes(d.reason) && ++crashes === 2)
    slowFromNowOn();
});
/* in the page: six clicks on something that can be clicked, or keys typed, and at least 15 seconds */
const USED = `new Promise((ok) => { const from = Date.now(); let n = 0; const on = (e) => { if (!e.isTrusted || e.repeat || (e.type === 'pointerdown' && !e.target.closest?.('button,input,textarea,.term,.opt,[role=button]')) || (e.type === 'keydown' && (e.altKey || (e.key.length > 1 && e.key !== 'Enter')))) return; if (++n >= 6 && Date.now() - from > 15000) { removeEventListener('pointerdown', on, true); removeEventListener('keydown', on, true); ok(true); } }; addEventListener('pointerdown', on, true); addEventListener('keydown', on, true); })`;
/* One copy at a time: two would write to the same save, and the last one to close would win. */
if (!app.requestSingleInstanceLock()) app.quit();
else {
  chooseDrawing();
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  app.whenReady().then(createWindow);
}
/* photo mode: the window as it is now, as a PNG in the Pictures folder */
async function takePhoto(web) {
  let name = '';
  try {
    const dir = path.join(app.getPath('pictures'), 'Breachpoint'),
      d = new Date(),
      two = (n) => String(n).padStart(2, '0'),
      stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`;
    const picture = await web.capturePage();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `Breachpoint ${stamp}.png`), picture.toPNG());
    name = `Pictures\\Breachpoint\\Breachpoint ${stamp}.png`;
  } catch {
    /* the page says that it did not work */
  }
  web
    .executeJavaScript(`dispatchEvent(new CustomEvent('bp-photo', { detail: ${JSON.stringify(name)} }))`)
    .catch(() => {});
}
/* Multiplayer, see src/net.cjs. While a match is on, a minimized window must keep its full speed: on the host's
   computer it runs the lab for both players. */
function connectNet(win) {
  const web = win.webContents,
    ours = (e) => e.sender === web && e.senderFrame === web.mainFrame;
  const wire = createNet((event) => {
    if (!web.isDestroyed()) web.send('net', event);
  });
  const stop = () => {
    wire.stop();
    if (!web.isDestroyed()) web.setBackgroundThrottling(true);
  };
  const awake = (fn) => {
    web.setBackgroundThrottling(false);
    return fn();
  };
  const can = {
    version: () => app.getVersion(),
    addresses: () => wire.addresses(),
    host: (address) => awake(() => wire.host(address)),
    join: (address, port) => awake(() => wire.join(address, port)),
    close: (id) => wire.close(id),
    stop,
  };
  ipcMain.removeHandler('net');
  ipcMain.removeAllListeners('net-send');
  ipcMain.handle('net', (e, what, ...args) => (ours(e) && Object.hasOwn(can, what) ? can[what](...args) : null));
  ipcMain.on('net-send', (e, id, text) => {
    if (ours(e)) wire.send(id, text);
  });
  web.on('did-start-loading', stop);
  win.on('closed', () => wire.stop());
}
function createWindow() {
  /* On a scaled display (125%, 150%...) the screen can be smaller than the size we would like. */
  const room = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.min(1360, room.width),
    height = Math.min(860, room.height);
  const win = new BrowserWindow({
    width,
    height,
    minWidth: Math.min(900, room.width),
    minHeight: Math.min(560, room.height),
    center: true,
    backgroundColor: '#0d1117',
    show: false,
    title: 'Breachpoint — TAyriBox',
    icon: path.join(__dirname, '..', 'static', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
    autoHideMenuBar: true,
  });
  win.once('ready-to-show', () => {
    if (room.width <= 1360 || room.height <= 860) win.maximize();
    win.show();
  });
  win.loadFile(path.join(__dirname, '..', 'static', 'index.html'), { query: { drawing, ...(tell && { tell: '1' }) } });
  const web = win.webContents;
  connectNet(win);
  if (drawing === 'graphics' && !read(GOOD))
    web.once('did-finish-load', () =>
      web
        .executeJavaScript(USED)
        .then(() => {
          if (!read(SLOW)) {
            write(GOOD);
            forget(TRY);
          }
        })
        .catch(() => {}),
    );
  web.setWindowOpenHandler(({ url }) => {
    /* the switch in the launcher: it counts from the next start */
    if (url === 'breachpoint:software') slowFromNowOn('told');
    else if (url === 'breachpoint:graphics') forget(SLOW, GOOD, TRY);
    else if (url === 'breachpoint:photo') takePhoto(web);
    else if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });
  /* a file dropped on the window must not replace the app; starting over after a restored save is fine */
  web.on('will-navigate', (e) => {
    if (e.url !== web.getURL()) e.preventDefault();
  });
  /* right click: copy and paste, as everywhere else on Windows */
  web.on('context-menu', async (_e, p) => {
    const items = [],
      term =
        !p.isEditable &&
        (await web
          .executeJavaScript(`!!document.elementFromPoint(${+p.x}, ${+p.y})?.closest('.term')`)
          .catch(() => false));
    if (p.isEditable) items.push({ role: 'cut', enabled: p.editFlags.canCut });
    if (p.isEditable || p.selectionText) items.push({ role: 'copy', enabled: !!p.selectionText });
    if (p.isEditable) items.push({ role: 'paste', enabled: p.editFlags.canPaste });
    else if (term) items.push({ label: 'Paste', click: () => web.paste() }); // a click in a terminal already put the cursor in it
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
}
Menu.setApplicationMenu(null);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
