import { 
  collection, 
  addDoc, 
  doc, 
  updateDoc, 
  getDoc,
  increment,
  serverTimestamp,
  arrayUnion 
} from "firebase/firestore";
import { db } from "./firebase";
import { canCreateTorrent, canDownload, getNextCooldownEnd } from "./rules";
import { sendNotification } from "./notificationService";

/**
 * Fetches metadata for a specific torrent/file ID
 */
export const getTorrentMetadata = async (torrentId) => {
  const docRef = doc(db, "torrents", torrentId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
};

/**
 * NEW_SYSTEM_LOGIC (TOX v2)
 * Creates a torrent and updates daily usage + cooldowns.
 */
export const createTorrent = async (user, userData, fileData, sizeBytes, filePath) => {
  const fileSizeMB = sizeBytes / (1024 * 1024);
  // 1. V2_RULE_CHECK
  const ruleCheck = canCreateTorrent(userData, fileSizeMB);
  if (!ruleCheck.allowed) {
    throw new Error(ruleCheck.reason);
  }

  // 2. Create the file record
  const torrentRef = await addDoc(collection(db, "torrents"), {
    ...fileData,
    sizeBytes: sizeBytes,
    filePath: filePath, // SECURE_STORAGE_PATH
    uploaderId: user.uid,
    createdAt: serverTimestamp(),
    status: "ACTIVE",
    seeders: [user.uid] // The uploader is the first seeder
  });

  // 3. Update User Metrics (Daily Usage + Potential Cooldown)
  const userRef = doc(db, "users", user.uid);
  const updates = {
    dailyUsageMB: increment(fileSizeMB),
    activeTorrentCount: increment(1)
  };

  // If the logic says crossing into Grace or Blocked starts cooldown
  if (ruleCheck.triggerCooldown) {
    updates.cooldownEnd = getNextCooldownEnd();
    updates.limitReached = true;
    
    // SEND_NOTIF
    sendNotification(user.uid, {
      type: "BREACH",
      title: "QUOTA_RECHED",
      desc: "Daily 2GB threshold exceeded. Mesh access restricted for 24h cycle."
    });
  }

  await updateDoc(userRef, updates);
  return torrentRef.id;
};

/**
 * Initiates a download for a file.
 * TOX v2: Simple tracking (for now)
 */
export const initiateDownload = async (user, torrentId) => {
  const ruleCheck = canDownload(user, torrentId);
  if (!ruleCheck.allowed) {
    throw new Error(ruleCheck.reason);
  }

  const userRef = doc(db, "users", user.uid);
  await updateDoc(userRef, {
    activeDownloadCount: increment(1)
  });

  const downloadRef = await addDoc(collection(db, "downloads"), {
    userId: user.uid,
    torrentId: torrentId,
    status: "ACTIVE",
    progress: 0,
    startedAt: serverTimestamp()
  });

  // 📈 REGISTER_AS_SEEDER (Phase 8 Seeder Tracking)
  const torrentRef = doc(db, "torrents", torrentId);
  await updateDoc(torrentRef, {
    seeders: arrayUnion(user.uid)
  });

  return downloadRef.id;
};

/**
 * Completes a download.
 */
export const completeDownload = async (user, downloadId, torrentId) => {
  const userRef = doc(db, "users", user.uid);
  const downloadRef = doc(db, "downloads", downloadId);
  const cooldownTime = Date.now() + 24 * 60 * 60 * 1000; // Updated to 24h for consistency with v2

  await updateDoc(downloadRef, {
    status: "COMPLETED",
    progress: 100,
    completedAt: serverTimestamp()
  });

  await updateDoc(userRef, {
    activeDownloadCount: increment(-1),
    [`fileCooldowns.${torrentId}`]: cooldownTime
  });
};

/**
 * Deletes a file/torrent voluntarily.
 */
export const voluntaryDelete = async (user, torrentId) => {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);
  
  if (!userSnap.exists()) return;
  const userData = userSnap.data();

  const newDeleteCount = (userData.deleteCount || 0) + 1;
  let updates = {
    deleteCount: newDeleteCount,
  };

  if (newDeleteCount >= 2) {
    updates.restrictedUntil = Date.now() + (24 * 60 * 60 * 1000); // Updated to 24h
  }

  updates.activeTorrentCount = Math.max(0, (userData.activeTorrentCount || 0) - 1);
  await updateDoc(userRef, updates);
};
