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

const WWW_ROOT = path.resolve(__dirname, 'www');

function isSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function resolveWwwFile(pathname) {
  let decoded = '';
  try {
    decoded = decodeURIComponent(pathname || '/index.html');
  } catch {
    return null;
  }
  let relPath = decoded.replace(/^\/+/, '');
  if (!relPath || relPath.endsWith('/')) relPath += 'index.html';

  const targetPath = path.resolve(WWW_ROOT, relPath);
  const relFromRoot = path.relative(WWW_ROOT, targetPath);
  if (relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot)) {
    return null;
  }
  try {
    if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
      return targetPath;
    }
  } catch {
    return null;
  }
  return null;
}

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
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url && !url.startsWith('bibliontheca://')) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url);
      }
    }
  });

  win.loadURL('bibliontheca://app/index.html');
}

app.whenReady().then(() => {
  protocol.handle('bibliontheca', request => {
    const parsed = new URL(request.url);
    const resolved = resolveWwwFile(parsed.pathname);
    const finalPath = resolved || path.join(WWW_ROOT, 'index.html');
    return net.fetch(pathToFileURL(finalPath).toString());
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
