"use client";

import { useEffect, useState } from "react";
import { Crosshair, LocateFixed, Minus, Plus } from "lucide-react";
import { useMap } from "react-leaflet";
import type { GeoPoint } from "@/lib/geoapify";

const button = "grid h-10 w-10 place-items-center rounded-xl text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-teal-700";

export default function MapControls({ points, driver }: { points: GeoPoint[]; driver?: GeoPoint | null }) {
    const map = useMap();
    const [following, setFollowing] = useState(false);
    useEffect(() => {
        if (following && driver) map.panTo(driver, { animate: true, duration: 0.45 });
    }, [driver, following, map]);

    return (
        <div className="absolute bottom-10 right-3 z-[650] grid gap-0.5 rounded-2xl border border-zinc-200 bg-white/95 p-1 shadow-lg sm:right-5"
            onPointerDown={event => event.stopPropagation()}
            onDoubleClick={event => event.stopPropagation()}>
            <button type="button" className={button} aria-label="Zoom in" title="Zoom in" onClick={() => map.zoomIn()}>
                <Plus size={18} />
            </button>
            <button type="button" className={button} aria-label="Zoom out" title="Zoom out" onClick={() => map.zoomOut()}>
                <Minus size={18} />
            </button>
            <button type="button" className={button} aria-label="Fit trip on map" title="Fit trip" onClick={() => {
                setFollowing(false);
                const visible = driver ? [...points, driver] : points;
                if (visible.length) map.fitBounds(visible, { padding: [56, 56], maxZoom: 15 });
            }}>
                <Crosshair size={17} />
            </button>
            {driver && (
                <button type="button" className={`${button} ${following ? "bg-teal-100 text-teal-900" : ""}`}
                    aria-label="Follow driver" aria-pressed={following} title="Follow driver" onClick={() => setFollowing(value => !value)}>
                    <LocateFixed size={17} />
                </button>
            )}
        </div>
    );
}
