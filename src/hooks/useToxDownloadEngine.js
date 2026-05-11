import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { updateProgress, setDownloadState, removeDownload, DOWNLOAD_STATES } from "../app/downloadSlice";

/**
 * 🛰️ UNIFIED TOX DOWNLOAD ENGINE (v15.0)
 * Centralizes IPC communication, Redux synchronization, and swarm orchestration.
 */
export const useToxDownloadEngine = () => {
    const dispatch = useDispatch();
    const { user } = useSelector(state => state.auth);
    const { activeDownloads } = useSelector(state => state.downloads);

    // 📡 GLOBAL_IPC_LISTENER: Synchronize Electron pulses with Redux
    useEffect(() => {
        if (!window.toxAPI) return;

        // Listen for progress pulses from the Electron Torrent Engine
        const removeListener = window.toxAPI.onProgress((data) => {
            const { id, progress, downloadSpeed, peers, status, name } = data;
            
            dispatch(updateProgress({
                fileId: id,
                fileName: name,
                progress: parseFloat(progress || 0),
                speed: downloadSpeed || "RESOLVING...",
                peers: peers || 0,
                state: status || DOWNLOAD_STATES.DOWNLOADING
            }));
        });

        return () => {
            // Preload listener cleanup if implemented in preload.cjs
            if (typeof removeListener === 'function') removeListener();
        };
    }, [dispatch]);

    // 🚀 ENGINE_COMMAND: START_SWARM
    const startDownload = useCallback(async (magnet, path, userId) => {
        if (!window.toxAPI) return;
        try {
            const result = await window.toxAPI.startDownload(magnet, path, userId);
            return result;
        } catch (err) {
            console.error("ENGINE_START_FAILURE:", err);
            throw err;
        }
    }, []);

    // ⏸️ ENGINE_COMMAND: PAUSE
    const pauseDownload = useCallback((fileId) => {
        if (window.toxAPI) {
            window.toxAPI.pauseDownload(fileId);
            dispatch(setDownloadState({ fileId, newState: DOWNLOAD_STATES.PAUSED }));
        }
    }, [dispatch]);

    // ▶️ ENGINE_COMMAND: RESUME
    const resumeDownload = useCallback((fileId) => {
        if (window.toxAPI) {
            window.toxAPI.resumeDownload(fileId);
            dispatch(setDownloadState({ fileId, newState: DOWNLOAD_STATES.DOWNLOADING }));
        }
    }, [dispatch]);

    // ❌ ENGINE_COMMAND: CANCEL/DESTROY
    const cancelDownload = useCallback((fileId) => {
        if (window.toxAPI) {
            window.toxAPI.destroyDownload(fileId);
            dispatch(removeDownload(fileId));
        }
    }, [dispatch]);

    return {
        activeDownloads,
        startDownload,
        pauseDownload,
        resumeDownload,
        cancelDownload,
        // Helper to check if a download is currently active in the swarm
        isHandleMissing: (fileId) => !activeDownloads[fileId]
    };
};
