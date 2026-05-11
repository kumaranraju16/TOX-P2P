import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, memoryLocalCache } from "firebase/firestore";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyCtFIKljiFRC7fhJzq5I5K7hKDijF1FPpU",
  authDomain: "tox-p2p.firebaseapp.com",
  projectId: "tox-p2p",
  storageBucket: "tox-p2p.firebasestorage.app",
  messagingSenderId: "80500509630",
  appId: "1:80500509630:web:eecc8f587607c1e5d847ef",
  measurementId: "G-QJVFG4GY73"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: memoryLocalCache(),
});

// DIAGNOSTIC_UPLINK
console.log("SYSTEM_UPLINK: ATTEMPTING HANDSHAKE WITH PROJECT //", firebaseConfig.projectId);

// Initialize Analytics if supported
isSupported().then(yes => yes && getAnalytics(app));

export default app;
