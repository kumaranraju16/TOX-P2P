export const generateRandomKey = async () => {
    return await window.crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
    );
};

export const keyToBase64 = async (key) => {
    const raw = await window.crypto.subtle.exportKey("raw", key);
    return btoa(String.fromCharCode(...new Uint8Array(raw)));
};

export const base64ToKey = async (base64) => {
    const raw = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    return await window.crypto.subtle.importKey(
        "raw",
        raw,
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
    );
};

export const PROTOCOL = Object.freeze({
    V1: 0x01,
    IV_LENGTH: 12,
    TAG_LENGTH: 16,
    MIN_LENGTH: 1 + 12 + 16, // Version + IV + Tag
    MAX_SIZE: 4096 * 1024 * 1024 // 🛡️ PROTOCOL_LIMIT: 4GB Ingestion Ceiling
});

export const ERRORS = Object.freeze({
    PAYLOAD_TOO_LARGE: 'ERR_PAYLOAD_TOO_LARGE',
    INVALID_PAYLOAD: 'ERR_INVALID_PAYLOAD',
    INVALID_CIPHERTEXT: 'ERR_INVALID_CIPHERTEXT',
    INVALID_CONTEXT: 'ERR_INVALID_CONTEXT',
    VERSION: 'ERR_UNSUPPORTED_PROTOCOL_VERSION',
    INTEGRITY: 'ERR_INTEGRITY_FAIL'
});

export const SUPPORTED_VERSIONS = Object.freeze(new Set([PROTOCOL.V1]));

export const buildAAD = (fileId, uploaderId) => {
    // 🛡️ TYPE_VERIFICATION: Ensure context primitives are stable strings
    if (typeof fileId !== 'string' || typeof uploaderId !== 'string') {
        throw new Error(ERRORS.INVALID_CONTEXT);
    }
    return new TextEncoder().encode(`v1:${fileId}:${uploaderId}`);
};

export const encryptChunkedFile = async (file, key, onProgress, additionalData = null) => {
    // 🛡️ DoS_ISOLATION: Check size before allocation
    if (file.size > PROTOCOL.MAX_SIZE) throw new Error(ERRORS.PAYLOAD_TOO_LARGE);

    // 🛡️ IV_UNIQUENESS: Cryptographically unique IV per encryption
    const iv = window.crypto.getRandomValues(new Uint8Array(PROTOCOL.IV_LENGTH));
    const arrayBuffer = await file.arrayBuffer();
    
    // Simulate chunk processing UI
    if (onProgress) {
        onProgress(20);
        await new Promise(r => setTimeout(r, 400));
        onProgress(50);
        await new Promise(r => setTimeout(r, 400));
        onProgress(80);
    }
    
    const algorithm = { 
        name: "AES-GCM", 
        iv: iv,
        ...(additionalData ? { additionalData } : {})
    };

    const encryptedContent = await window.crypto.subtle.encrypt(
        algorithm,
        key,
        arrayBuffer
    );
    
    if (onProgress) onProgress(100);
    
    const versionHeader = new Uint8Array([PROTOCOL.V1]);
    return new Blob([versionHeader, iv, new Uint8Array(encryptedContent)], { type: 'application/octet-stream' });
};

export const decryptFile = async (encryptedBlob, key, additionalData = null) => {
    // 🛡️ PRE_FLIGHT_SIZE_CHECK: Prevent large buffer allocations
    if (encryptedBlob.size > PROTOCOL.MAX_SIZE) throw new Error(ERRORS.PAYLOAD_TOO_LARGE);

    const arrayBuffer = await encryptedBlob.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);
    
    // 📏 MINIMUM_PROTOCOL_LENGTH: [V] + [IV] + [TAG]
    if (buffer.length < PROTOCOL.MIN_LENGTH) {
        throw new Error(ERRORS.INVALID_PAYLOAD);
    }

    // 🔍 PROTOCOL_VERSION_WHITELISTING
    const version = buffer[0];
    if (typeof version !== 'number' || !SUPPORTED_VERSIONS.has(version)) {
        throw new Error(ERRORS.VERSION);
    }

    switch (version) {
        case PROTOCOL.V1: {
            const iv = buffer.slice(1, 1 + PROTOCOL.IV_LENGTH);
            const data = buffer.slice(1 + PROTOCOL.IV_LENGTH);
            
            // 🛡️ SUBSTRUCTURE_VERIFICATION
            if (iv.length !== PROTOCOL.IV_LENGTH) throw new Error(ERRORS.INVALID_PAYLOAD);
            if (data.length < PROTOCOL.TAG_LENGTH) throw new Error(ERRORS.INVALID_CIPHERTEXT);

            const algorithm = { 
                name: "AES-GCM", 
                iv: iv,
                ...(additionalData ? { additionalData } : {})
            };

            try {
                const decryptedContent = await window.crypto.subtle.decrypt(
                    algorithm,
                    key,
                    data
                );
                return new Blob([decryptedContent]);
            } catch (authError) {
                throw new Error(ERRORS.INTEGRITY);
            }
        }
        default:
            throw new Error(ERRORS.VERSION);
    }
};
