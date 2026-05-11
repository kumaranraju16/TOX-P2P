import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc, onSnapshot } from "firebase/firestore";
import { BASE_URL } from "./config";
import { auth, db } from "./services/firebase";
import { setUser, setUserData, clearUser } from "./app/authSlice";
import { resetData } from "./app/dataSlice";
import { resetDownloads } from "./app/downloadSlice";
import { useToxTelemetry } from "./hooks/useToxTelemetry";
import { useToxDownloadHub } from "./hooks/useToxDownloadHub";
import AppRoutes from "./routes/AppRoutes";

/**
 * PRODUCTION-READY IDENTITY MESH
 */
function App() {
  const dispatch = useDispatch();
  const profileIntervalRef = useRef(null);
  const heartbeatIntervalRef = useRef(null);
  
  // 🛰️ GLOBAL_TELEMETRY_UPLINK (Centralized Poller)
  useToxTelemetry();
  
  // 🧠 GLOBAL_DOWNLOAD_ENGINE (Background Swarm)
  useToxDownloadHub();

  useEffect(() => {
    // 🔗 SECURE_LINK_INTERCEPTOR: Trap secure capability links before Auth redirects strip them
    if (window.location.hash.includes("key=") && window.location.search.includes("download=")) {
        sessionStorage.setItem("tox_pending_link", window.location.search + window.location.hash);
    }

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      // 🕵️ NODE_CLEANUP (Defensive Type Guards)
      if (profileIntervalRef.current && typeof profileIntervalRef.current === 'function') { profileIntervalRef.current(); profileIntervalRef.current = null; }
      if (heartbeatIntervalRef.current) { clearInterval(heartbeatIntervalRef.current); heartbeatIntervalRef.current = null; }

      if (user) {
        dispatch(setUser({ uid: user.uid, email: user.email }));
        
        // 🔗 LIVE_PROFILE_STREAM (Zero-Latency Sync)
        const unsubProfile = onSnapshot(doc(db, "users", user.uid), async (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            dispatch(setUserData(data));
            
            // COOLDOWN_RESET_LOGIC
            const now = Date.now();
            const cooldownEnd = data.cooldownEnd?.toMillis ? data.cooldownEnd.toMillis() : data.cooldownEnd;
            if (cooldownEnd && now >= cooldownEnd && data.limitReached) {
              await updateDoc(doc(db, "users", user.uid), { limitReached: false, dailyUsageMB: 0 });
            }
          } else {
            // 🩹 SELF-HEALING: Fix "Zombie" accounts created during the Rules Block
            const defaultProfile = {
              email: user.email,
              displayName: user.email.split('@')[0].toUpperCase(),
              role: "NORMAL",
              activeTorrentCount: 0,
              activeDownloadCount: 0,
              deleteCount: 0,
              nextCreateAllowedAt: 0,
              downloadCooldown: 0,
              restrictedUntil: 0,
              fileCooldowns: {}
            };
            try {
              const { setDoc } = await import("firebase/firestore");
              await setDoc(doc(db, "users", user.uid), defaultProfile);
              dispatch(setUserData(defaultProfile));
            } catch (err) {
              console.error("SELF_HEAL_FAILED:", err);
            }
          }
        }, (error) => {
          console.error("LIVE_PROFILE_STREAM_ERROR:", error);
        });
        
        profileIntervalRef.current = unsubProfile; // Store unsubscribe function


        // HEARTBEAT
        const startHeartbeat = async () => {
           try {
             const token = await user.getIdToken();
             await fetch(`${BASE_URL}/heartbeat`, {
               method: "POST",
               headers: { "Content-Type": "application/json" },
               body: JSON.stringify({ userId: user.uid, token })
             });
           } catch (e) {}
        };
        heartbeatIntervalRef.current = setInterval(startHeartbeat, 30000);
        startHeartbeat();

      } else {
        dispatch(clearUser());
        dispatch(resetData());
        dispatch(resetDownloads());
      }
    });

    return () => {
      // PRO_MODE: Ensure exact matcher types
      if (typeof unsubscribeAuth === 'function') unsubscribeAuth();
      if (profileIntervalRef.current && typeof profileIntervalRef.current === 'function') { profileIntervalRef.current(); profileIntervalRef.current = null; }
      if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
    };
  }, [dispatch]);

  return <AppRoutes />;
}

export default App;
