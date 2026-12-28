"use client";

import { useEffect, useSyncExternalStore } from "react";
import { geoPoint, type GeoPoint } from "@/lib/geoapify";
import { getSocket } from "@/lib/socket";

type Presence = "inactive" | "locating" | "permission-denied" | "location-unavailable" | "connecting" | "online";
type ReportedLocation = { point: GeoPoint; accuracy: number };
type PresenceSnapshot = { status: Presence; location?: ReportedLocation };
const events = new EventTarget();
const inactive: PresenceSnapshot = { status: "inactive" };
let presence = inactive;

function setPresence(status: Presence, location?: ReportedLocation) {
    if (presence.status === status && presence.location === location) return;
    presence = { status, location };
    events.dispatchEvent(new Event("change"));
}

function subscribe(notify: () => void) {
    events.addEventListener("change", notify);
    return () => events.removeEventListener("change", notify);
}

export function usePartnerPresenceStatus() {
    return useSyncExternalStore(subscribe, () => presence, () => inactive);
}

export function retryPartnerLocation() {
    events.dispatchEvent(new Event("retry"));
}

export default function usePartnerPresence(userId: string | undefined) {
    useEffect(() => {
        if (!userId) return;
        if (!navigator.geolocation) {
            setPresence("location-unavailable");
            return () => setPresence("inactive");
        }
        const socket = getSocket();
        let latest: ReportedLocation | null = null;
        let sent: GeoPoint | null = null;
        let watchId: number | undefined;
        let retry: ReturnType<typeof setTimeout> | undefined;
        let pending = false;
        let stopped = false;
        let watchVersion = 0;

        function publish() {
            if (stopped || pending || retry !== undefined || !latest || !socket.connected) return;
            const location = latest;
            const [latitude, longitude] = location.point;
            if (sent && Math.abs(latitude - sent[0]) < 0.00015 && Math.abs(longitude - sent[1]) < 0.00015) {
                if (presence.status === "online" && presence.location?.accuracy !== location.accuracy) {
                    setPresence("online", { point: sent, accuracy: location.accuracy });
                }
                return;
            }
            const connectionId = socket.id;
            const version = watchVersion;
            pending = true;
            socket.timeout(5000).emit("partner-presence", { latitude, longitude }, (error: Error | null, result?: { ready: boolean }) => {
                pending = false;
                if (stopped || !latest) return;
                if (socket.id !== connectionId || version !== watchVersion) {
                    publish();
                    return;
                }
                if (!error && result?.ready) {
                    sent = location.point;
                    setPresence("online", location);
                    publish();
                } else {
                    setPresence("connecting");
                    retry = setTimeout(() => {
                        retry = undefined;
                        publish();
                    }, 1200);
                }
            });
        }

        function goOffline() {
            latest = null;
            sent = null;
            watchVersion++;
            clearTimeout(retry);
            retry = undefined;
            if (socket.connected) socket.emit("offline");
        }

        function watch(fresh = false) {
            if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
            goOffline();
            setPresence("locating");
            watchId = navigator.geolocation.watchPosition(({ coords }) => {
                const point = geoPoint(coords.latitude, coords.longitude);
                if (!point) return;
                latest = { point, accuracy: coords.accuracy };
                if (!sent) setPresence("connecting");
                publish();
            }, ({ code }) => {
                goOffline();
                setPresence(code === 1 ? "permission-denied" : "location-unavailable");
            }, { enableHighAccuracy: true, maximumAge: fresh ? 0 : 5000, timeout: 10000 });
        }

        const retryLocation = () => watch(true);

        function disconnected() {
            sent = null;
            if (latest) setPresence("connecting");
        }

        socket.on("connect", publish).on("disconnect", disconnected);
        events.addEventListener("retry", retryLocation);
        watch();
        return () => {
            stopped = true;
            if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
            socket.off("connect", publish).off("disconnect", disconnected);
            events.removeEventListener("retry", retryLocation);
            goOffline();
            setPresence("inactive");
        };
    }, [userId]);
}
