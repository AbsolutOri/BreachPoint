const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('disable-gpu');
function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1024, minHeight: 680,
    backgroundColor: '#0d1117', show: false, title: 'Breachpoint — TAyriBox',
    icon: path.join(__dirname, '..', 'static', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false },
    autoHideMenuBar: true,
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, '..', 'static', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('http')) shell.openExternal(url); return { action: 'deny' }; });
}
Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
