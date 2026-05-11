/**
 * TOX_VAULT_REGISTRY
 * Shared memory for non-serializable file handles.
 */
export const VAULT_REGISTRY = {
    writables: {},
    bitmaps: {},
    syncChannel: new BroadcastChannel("tox_p2p_sync")
};

export const registerHandle = async (fileId, fileName) => {
    try {
        const handle = await window.showSaveFilePicker({ suggestedName: fileName });
        const writable = await handle.createWritable();
        VAULT_REGISTRY.writables[fileId] = writable;
        return true;
    } catch (e) {
        return false;
    }
};
