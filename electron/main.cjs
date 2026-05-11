const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const torrent = require('./torrent.cjs');

function isSafePath(p) {
  try {
    const resolved = path.resolve(p);
    return fs.existsSync(resolved);
  } catch {
    return false;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    autoHideMenuBar: true, // 🕵️ STEALTH_MODE: Hide menu bar by default
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 🕵️ NODE_STEALTH: Remove default native menu bar globally and locally
  Menu.setApplicationMenu(null);
  win.setMenu(null);

  // Load the Vite dev server URL
  win.loadURL('http://localhost:5173');
}

app.whenReady().then(createWindow);

ipcMain.handle('torrent:start', async (event, { magnet, path: userPath, userId }) => {
  if (!userPath || !isSafePath(userPath)) {
    throw new Error('Invalid path');
  }

  const win = BrowserWindow.getFocusedWindow();

  try {
    torrent.enqueueDownload({
      magnet,
      path: userPath,
      userId,
      onDone: async (byteSize) => {
        try {
          await fetch('http://localhost:4000/governance/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, byteSize })
          });
        } catch (e) {
          console.error('Governance complete network error:', e);
        }
      },
      onProgress: (data) => {
        if (win) win.webContents.send('torrent:progress', data);
      }
    });
    return { status: 'queued_or_started' };
  } catch (err) {
    throw err;
  }
});

ipcMain.handle('torrent:pause', (_, id) => {
  torrent.pause(id);
});

ipcMain.handle('torrent:resume', (_, id) => {
  torrent.resume(id);
});

ipcMain.handle('torrent:destroy', (_, id) => {
  torrent.destroyTorrent(id);
});

ipcMain.handle('dialog:selectFolder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory']
  });

  return result.filePaths[0];
});
