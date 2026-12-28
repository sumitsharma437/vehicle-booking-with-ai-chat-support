"use client";

import { useEffect, useState } from "react";
import { retryPartnerLocation, usePartnerPresenceStatus } from "@/hooks/usePartnerPresence";
import { reversePlace } from "@/lib/geoapify";
import { PICKUP_RADIUS_KM } from "@/lib/nearbyPartners";

const statusText = {
    locating: "Waiting for your device location.",
    "permission-denied": "Allow location for this site in your browser settings, then retry.",
    "location-unavailable": "Turn on location services on your device, then retry.",
    connecting: "Connecting to the ride server.",
    online: `Riders can find your approved vehicle within ${PICKUP_RADIUS_KM} km of your detected location.`,
};

export default function PartnerAvailability() {
    const { status, location } = usePartnerPresenceStatus();
    const latitude = location && Math.round(location.point[0] * 100) / 100;
    const longitude = location && Math.round(location.point[1] * 100) / 100;
    const [place, setPlace] = useState<{ latitude: number; longitude: number; label: string }>();

    useEffect(() => {
        if (latitude === undefined || longitude === undefined) return;
        const controller = new AbortController();
        void reversePlace([latitude, longitude], controller.signal)
            .then(result => {
                if (result && !controller.signal.aborted) setPlace({ latitude, longitude, label: result.label });
            })
            .catch(() => {});
        return () => controller.abort();
    }, [latitude, longitude]);

    const label = place?.latitude === latitude && place?.longitude === longitude ? place?.label : undefined;
    if (status === "inactive") return null;
    return (
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-zinc-900">
            <p role="status" className="text-sm">
                <strong className={status === "online" ? "text-teal-800" : ""}>
                    {status === "online" ? "Online for nearby rides" : "Offline for nearby rides"}
                </strong>
                <span className="mt-1 block text-zinc-600">{statusText[status]}</span>
                {location && (
                    <span className="mt-2 block text-zinc-600">
                        <strong className="text-zinc-900">Detected area</strong>{" "}
                        {label ?? location.point.map(value => value.toFixed(3)).join(", ")}
                        {location.accuracy >= 1000 && (
                            <span className="mt-1 block">
                                Your device reports accuracy of about {Math.round(location.accuracy / 1000)} km.
                                Try refreshing your location or use a phone with GPS enabled.
                            </span>
                        )}
                    </span>
                )}
            </p>
            {(status === "permission-denied" || status === "location-unavailable" || status === "online") && (
                <button type="button" onClick={retryPartnerLocation} className="mt-2 text-sm font-semibold text-teal-800 underline">
                    {status === "online" ? "Refresh location" : "Retry location"}
                </button>
            )}
        </div>
    );
}
