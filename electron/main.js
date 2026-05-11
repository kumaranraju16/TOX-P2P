import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as torrent from './torrent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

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
            body: JSON.stringify({ userId, byteSize, type: 'torrent' })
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
  torrent.pauseDownload(id);
});

ipcMain.handle('torrent:resume', (_, id) => {
  torrent.resumeDownload(id);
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
