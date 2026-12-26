const { app, BrowserWindow, Menu, ipcMain, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const { readSave, writeSave } = require('./saveFile.cjs');

app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// Địa chỉ cố định app://game: trước đây mỗi lần mở dùng một port khác nên trình duyệt coi là trang mới và mất save.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

const DIST = path.join(__dirname, '..', 'dist');

function serveDist(request) {
  const rel = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.normalize(path.join(DIST, rel));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Forbidden', { status: 403 });
  return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('Not found', { status: 404 }));
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1480, height: 900, minWidth: 1024, minHeight: 680, show: false,
    title: 'Câu Trộm Cá 3D — Abyssal Horizon',
    backgroundColor: '#07131e',
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, 'preload.cjs') }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
  win.loadURL('app://game/index.html' + (process.argv.includes('--game-debug') ? '?debug' : ''));
}

app.whenReady().then(() => {
  protocol.handle('app', serveDist);
  const saveDir = app.getPath('userData');
  ipcMain.on('save:load', (e) => { e.returnValue = readSave(saveDir); });
  ipcMain.on('save:write', (e, json) => {
    try { writeSave(saveDir, json); e.returnValue = true; } catch (err) { console.error('[save]', err); e.returnValue = false; }
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
