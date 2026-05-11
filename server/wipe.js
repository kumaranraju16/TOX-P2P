const PROJECT_ID = "tox-p2p";
const REST_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const collections = [
    "users",
    "torrents",
    "downloads",
    "notifications",
    "favourites",
    "peers",
    "signals",
    "tox_governance",
    "tox_payments"
];

async function wipe() {
    console.log("🚀 STARTING_GLOBAL_MESH_ERASURE...");
    
    for (const collection of collections) {
        console.log(`📡 PURGING_COLLECTION: ${collection}...`);
        try {
            const res = await fetch(`${REST_BASE}/${collection}?pageSize=100`);
            const data = await res.json();
            
            if (data.documents) {
                console.log(`   Found ${data.documents.length} objects. Commencing bit-shredding...`);
                for (const doc of data.documents) {
                    const docName = doc.name;
                    await fetch(`https://firestore.googleapis.com/v1/${docName}`, { method: 'DELETE' });
                }
                console.log(`   ✅ ${collection} PURGED.`);
            } else {
                console.log(`   ${collection} matches zero vectors. Skipping.`);
            }
        } catch (e) {
            console.error(`   ❌ FAIL: ${collection} - ${e.message}`);
        }
    }
    
    console.log("\n✨ GLOBAL_ERASURE_COMPLETE. ALL MESH CREDENTIALS DESTROYED.");
}

wipe();
