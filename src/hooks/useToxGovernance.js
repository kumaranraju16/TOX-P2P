import { useState, useEffect, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { BASE_URL } from "../config";

export const useToxGovernance = () => {
    const { user } = useSelector((state) => state.auth);
    const [govState, setGovState] = useState(null);
    const [loading, setLoading] = useState(false);

    const fetchStatus = useCallback(async () => {
        if (!user) return;
        
        // 🚀 UX_AUTHENTICITY: Force sync to take ~1.5s to feel like a real mesh handshake
        const startTime = Date.now();
        setLoading(true); 

        try {
            const res = await fetch(`${BASE_URL}/governance/status/${user.uid}`);
            const data = await res.json();
            
            // Calculate remaining time to hit the 1.5s target
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, 1500 - elapsed);
            if (remaining > 0) await new Promise(r => setTimeout(r, remaining));

            setGovState(data);
        } catch (e) {
            console.error("GOVERNANCE_FETCH_ERROR:", e);
        } finally {
            setLoading(false);
        }
    }, [user]); 

    useEffect(() => {
        fetchStatus();
        // 🐢 REDUCED_POLL: Polling every 30s instead of 3s to prevent UI flickering
        const interval = setInterval(fetchStatus, 30000);
        return () => clearInterval(interval);
    }, [fetchStatus]);

    const getStatusMessage = () => {
        if (!govState) return null;
        
        const now = Date.now();
        if (govState.penaltyUntil > now) {
            const hours = Math.ceil((govState.penaltyUntil - now) / (1000 * 60 * 60));
            return {
                type: 'PENALTY',
                message: `SYSTEM_LOCKOUT: 24h Penalty active due to multiple failures. Slot opens in ~${hours}h.`,
                isBlocked: true
            };
        }

        if (govState.downloadsCount >= 2) {
            return {
                type: 'LIMIT',
                message: "DAILY_CAP_REACHED: You have used your 2 torrent slots for today.",
                isBlocked: true
            };
        }

        return {
            type: 'OK',
            message: "Protocol standing: SECURE",
            isBlocked: false
        };
    };

    const status = getStatusMessage();

    return useMemo(() => ({
        govState,
        loading,
        refreshGov: fetchStatus,
        status
    }), [govState, loading, fetchStatus, status]);
};
