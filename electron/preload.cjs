const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('toxAPI', {
  startDownload: (magnet, path, userId) => {
    return ipcRenderer.invoke('torrent:start', { magnet, path, userId });
  },
  pauseDownload: (infoHash) => ipcRenderer.invoke('torrent:pause', infoHash),
  resumeDownload: (infoHash) => ipcRenderer.invoke('torrent:resume', infoHash),
  destroyDownload: (infoHash) => ipcRenderer.invoke('torrent:destroy', infoHash),
  onProgress: (cb) => ipcRenderer.on('torrent:progress', (_, data) => cb(data))
});

contextBridge.exposeInMainWorld('fileAPI', {
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder')
});
