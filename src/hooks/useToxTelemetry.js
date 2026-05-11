import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { collection, onSnapshot, query, where, limit, orderBy } from "firebase/firestore";
import { db } from "../services/firebase";
import { setGlobalStats, setTorrents, setNotifications, setLoading } from "../app/dataSlice";
import { formatBytes } from "../utils/formatters";

/**
 * SMART_TELEMETRY_ENGINE (Global Service Layer)
 * Manages all polling, sync, and centralized cache logic.
 */
export const useToxTelemetry = () => {
    const dispatch = useDispatch();
    const { user } = useSelector((state) => state.auth);
    const timersRef = useRef({});

    useEffect(() => {
        if (!user) return;
        
        dispatch(setLoading(true));

        // 🔗 LIVE_VAULT_STREAM
        const unsubTorrents = onSnapshot(collection(db, "torrents"), (snap) => {
            let totalTraffic = 0;
            const torrents = snap.docs.map(doc => {
                const data = doc.data();
                totalTraffic += data.sizeBytes || 0;
                return {
                    id: doc.id,
                    ...data,
                    fileName: data.name || data.fileName || "VOID_FILE",
                    date: data.createdAt?.toDate ? data.createdAt.toDate().toLocaleDateString() : "SYNCING",
                    _timestamp: data.createdAt?.toMillis() || 0
                };
            }).sort((a, b) => b._timestamp - a._timestamp);

            dispatch(setGlobalStats({
                totalTorrents: snap.size,
                totalPeers: 12, 
                meshTraffic: formatBytes(totalTraffic)
            }));
            dispatch(setTorrents(torrents));
            dispatch(setLoading(false));
        });

        // 🔗 LIVE_NOTIFICATION_STREAM
        const qNotifs = query(
            collection(db, "notifications"),
            where("userId", "==", user.uid),
            orderBy("createdAt", "desc"),
            limit(20)
        );
        const unsubNotifs = onSnapshot(qNotifs, (snap) => {
            dispatch(setNotifications(snap.docs.map(d => ({
                id: d.id,
                ...d.data(),
                timeStr: d.data().createdAt?.toDate ? d.data().createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "NOW"
            }))));
        });

        return () => {
            unsubTorrents();
            unsubNotifs();
        };
    }, [user, dispatch]);

    return {};
};
