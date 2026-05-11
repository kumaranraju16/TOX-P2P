import { createSlice } from "@reduxjs/toolkit";

export const DOWNLOAD_STATES = {
  IDLE: "idling",
  DOWNLOADING: "downloading",
  PAUSED: "paused",
  COMPLETED: "completed",
  FAILED: "failed"
};

const initialState = {
  activeDownloads: {}, // { [fileId]: { state, progress, totalChunks, fileName, size, priority, ... } }
  queue: [], // [ { fileId, fileName, size, totalChunks } ]
  cooldowns: JSON.parse(localStorage.getItem('tox_active_cooldowns') || "[]"), 
};

const downloadSlice = createSlice({
  name: "downloads",
  initialState,
  reducers: {
    enqueueDownload: (state, action) => {
        state.queue.push(action.payload);
    },
    startDownload: (state, action) => {
      const { fileId, totalChunks, fileName, size } = action.payload;
      state.activeDownloads[fileId] = {
        fileId,
        fileName,
        size,
        state: DOWNLOAD_STATES.DOWNLOADING,
        progress: 0,
        totalChunks,
        receivedChunks: [],
        priority: 1,
        startTime: Date.now()
      };
      state.queue = state.queue.filter(q => q.fileId !== fileId);
    },

    updateProgress: (state, action) => {
      const { fileId, progress, chunkIndex, speed, peers, state: dlState, fileName } = action.payload;
      
      // Auto-create download entry if it doesn't exist yet (important for telemetry sync)
      if (!state.activeDownloads[fileId]) {
         state.activeDownloads[fileId] = {
            fileId,
            fileName: fileName || "UNKNOWN_NODE",
            size: "SYNCING...",
            state: dlState || DOWNLOAD_STATES.DOWNLOADING,
            progress: parseFloat(progress || 0),
            speed: speed || "0 B/s",
            peers: peers || 0,
            startTime: Date.now()
         };
         return;
      }

      const dl = state.activeDownloads[fileId];
      if (dl) {
        dl.progress = progress;
        if (speed !== undefined) dl.speed = speed;
        if (peers !== undefined) dl.peers = peers;
        if (dlState !== undefined) dl.state = dlState;
        
        if (chunkIndex !== undefined && dl.receivedChunks && !dl.receivedChunks.includes(chunkIndex)) {
            dl.receivedChunks.push(chunkIndex);
        }
      }
    },
    setDownloadState: (state, action) => {
      const { fileId, newState } = action.payload;
      if (state.activeDownloads[fileId]) {
        state.activeDownloads[fileId].state = newState;
        
        // 🔒 PHASE 19: COMPLETION_LOCKOUT_LOGIC
        if (newState === DOWNLOAD_STATES.COMPLETED) {
            const expiresAt = Date.now() + (6 * 60 * 60 * 1000);
            state.cooldowns.push({ fileId, expiresAt });
            if (state.cooldowns.length > 2) {
                state.cooldowns.shift();
            }
            localStorage.setItem('tox_active_cooldowns', JSON.stringify(state.cooldowns));
        }
      }
    },
    // 🧹 PERSISTENT_CLEANUP
    refreshCooldowns: (state) => {
        const now = Date.now();
        state.cooldowns = state.cooldowns.filter(c => now < c.expiresAt);
        localStorage.setItem('tox_active_cooldowns', JSON.stringify(state.cooldowns));
    },
    setPriority: (state, action) => {
        const { fileId, priority } = action.payload;
        if (state.activeDownloads[fileId]) {
          state.activeDownloads[fileId].priority = priority;
        }
    },
    hydrateDownloads: (state, action) => {
        state.activeDownloads = action.payload;
    },
    removeDownload: (state, action) => {
      delete state.activeDownloads[action.payload];
    },
    resetDownloads: (state) => {
      state.activeDownloads = {};
      state.queue = [];
    }
  }
});

export const { enqueueDownload, startDownload, updateProgress, setDownloadState, setPriority, hydrateDownloads, removeDownload, resetDownloads } = downloadSlice.actions;
export default downloadSlice.reducer;
