import WebTorrent from 'webtorrent/dist/webtorrent.min.js';
import { BASE_URL } from "../config";

const client = new WebTorrent();

/**
 * 🛰️ HYBRID_DISCOVERY_ENGINE
 * Resolves metadata from either the local TOX mesh or the global BitTorrent swarm.
 * Optimized for TOX v14: Browser delegates global discovery to the local Node.js bridge.
 */
export const resolveMetadata = async (input) => {
    try {
        console.log("🛰️ BRIDGE_REQUEST: DELEGATING_DISCOVERY_TO_NODE_HUB...");
        
        const response = await fetch(`${BASE_URL}/discover`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ magnet: input })
        });

        if (!response.ok) {
            console.warn("🛰️ BRIDGE_REJECT: NODE_HUB_COULD_NOT_RESOLVE_HASH");
            return null;
        }

        const metadata = await response.json();
        console.log("🛰️ BRIDGE_ACQUIRED: METADATA_SYNCED", metadata.name);
        return metadata;

    } catch (e) {
        console.error("🛰️ BRIDGE_CRITICAL_FAILURE", e);
        return null;
    }
};

export default client;
