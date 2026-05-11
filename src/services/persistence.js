import { openDB } from 'idb';

const DB_NAME = 'TOX_ARCHIVE';
const STORE_NAME = 'downloads';

export const initDB = async () => {
    return openDB(DB_NAME, 1, {
        upgrade(db) {
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'fileId' });
            }
        },
    });
};

export const saveDownloadProgress = async (fileId, data) => {
    const db = await initDB();
    await db.put(STORE_NAME, { fileId, ...data, lastSync: Date.now() });
};

export const getAllDownloads = async () => {
    const db = await initDB();
    return db.getAll(STORE_NAME);
};

export const deleteDownloadProgress = async (fileId) => {
    const db = await initDB();
    await db.delete(STORE_NAME, fileId);
};
