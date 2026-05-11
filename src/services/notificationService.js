import { collection, addDoc, serverTimestamp, query, where, orderBy, getDocs, doc, updateDoc, writeBatch, limit } from "firebase/firestore";
import { db } from "./firebase";

/**
 * TOX_NOTIFICATION_PROTOCOL
 * Manages real-time alerts and system logs.
 */

export const sendNotification = async (userId, data) => {
  try {
    await addDoc(collection(db, "notifications"), {
      userId,
      title: data.title || "SYSTEM_ALERT",
      desc: data.desc || "",
      type: data.type || "INFO", // BREACH, COMPLETE, EXPIRED, UPDATE, PAYMENT
      read: false,
      createdAt: serverTimestamp(),
      actions: data.actions || null
    });
  } catch (err) {
    console.error("NOTIFICATION_FAILURE:", err);
  }
};

export const listenToNotifications = (userId, callback) => {
  const q = query(
    collection(db, "notifications"),
    where("userId", "==", userId),
    orderBy("createdAt", "desc"),
    limit(20)
  );

  const syncNotifs = async () => {
    try {
      const snapshot = await getDocs(q);
      const notifs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timeStr: doc.data().createdAt?.toDate ? doc.data().createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "NOW"
      }));
      callback(notifs);
    } catch(e) {}
  };

  const timer = setInterval(syncNotifs, 10000);
  syncNotifs();
  return () => clearInterval(timer);
};

export const markAllAsRead = async (userId, notifIds) => {
  const batch = writeBatch(db);
  notifIds.forEach(id => {
    const ref = doc(db, "notifications", id);
    batch.update(ref, { read: true });
  });
  await batch.commit();
};
