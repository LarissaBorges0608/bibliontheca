const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'bibliontheca',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

const WWW_ROOT = path.join(__dirname, 'www');

function createMainWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.ico');
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'Bibliontheca — Biblioteca Pessoal',
    backgroundColor: '#12100E',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  Menu.setApplicationMenu(null);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url && !url.startsWith('bibliontheca://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  win.loadURL('bibliontheca://app/index.html');
}

app.whenReady().then(() => {
  protocol.handle('bibliontheca', request => {
    const parsed = new URL(request.url);
    let relPath = decodeURIComponent(parsed.pathname || '/index.html').replace(/^\/+/, '');
    if (!relPath || relPath.endsWith('/')) relPath += 'index.html';

    const targetPath = path.normalize(path.join(WWW_ROOT, relPath));
    if (!targetPath.startsWith(WWW_ROOT) || !fs.existsSync(targetPath)) {
      return net.fetch(pathToFileURL(path.join(WWW_ROOT, 'index.html')).toString());
    }
    return net.fetch(pathToFileURL(targetPath).toString());
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
