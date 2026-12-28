'use client'

import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { MapContainer, Marker, Polyline, useMap } from 'react-leaflet'
import L from "leaflet"
import { getDrivingRoute } from '@/lib/drivingRoute'
import type { GeoPoint } from '@/lib/geoapify'
import MapControls from './MapControls'
import RoadTiles from './RoadTiles'
type Props = {
    driverLocation: [number, number] | null,
    pickUpLocation: [number, number] | null,
    dropLocation: [number, number] | null,
    mapStatus: "arriving" | "ongoing" | "completed",
    onStats:(data:{
        distanceToPickUp:number,
        etaToPickUp:number,
      distanceToDrop:number,etaToDrop:number
    })=>void
}

const pickUpIcon = new L.DivIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.28))">
      <div style="background:#0a0a0a;color:#fff;padding:5px 13px;border-radius:100px;font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;font-family:system-ui">
        PICKUP
      </div>
      <div style="width:2px;height:9px;background:#0a0a0a"></div>
      <div style="width:10px;height:10px;background:#0a0a0a;border-radius:50%;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>
    </div>`,
    className: "",
    iconSize: [80, 50],
    iconAnchor: [40, 50],
})
const dropIcon = new L.DivIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.28))">
      <div style="background:#0a0a0a;color:#fff;padding:5px 13px;border-radius:100px;font-size:10px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;white-space:nowrap;font-family:system-ui">
        DROP
      </div>
      <div style="width:2px;height:9px;background:#0a0a0a"></div>
      <div style="width:10px;height:10px;background:#0a0a0a;border-radius:50%;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>
    </div>`,
    className: "",
    iconSize: [70, 50],
    iconAnchor: [35, 50],
})

const driverIcon = new L.DivIcon({
    html: `<div id="car-marker" style="
      width:52px; height:52px;
      display:flex; align-items:center; justify-content:center;
      transform-origin:center;
      transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
      filter: drop-shadow(0 6px 18px rgba(0,0,0,0.5));
    ">
      <div style="
        background:#0a0a0a;
        width:46px; height:46px;
        border-radius:50%;
        display:flex; align-items:center; justify-content:center;
        box-shadow:0 0 0 3px #fff,0 0 0 5px #0a0a0a,0 8px 28px rgba(0,0,0,0.5);
      ">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M5 11L6.5 6.5H17.5L19 11" stroke="white" stroke-width="1.6" stroke-linecap="round"/>
          <rect x="3" y="11" width="18" height="7" rx="2" stroke="white" stroke-width="1.6"/>
          <circle cx="7.5" cy="18.5" r="1.5" fill="white"/>
          <circle cx="16.5" cy="18.5" r="1.5" fill="white"/>
          <path d="M3 14H21" stroke="white" stroke-width="1" opacity="0.35"/>
        </svg>
      </div>
    </div>`,
    className: "",
    iconSize: [52, 52],
    iconAnchor: [26, 26],
})

type Route = Awaited<ReturnType<typeof getDrivingRoute>>;

function useRideRoute(from: GeoPoint | null, to: GeoPoint | null) {
    const [result, setResult] = useState<{ from: GeoPoint; to: GeoPoint; route: Route | null }>();
    useEffect(() => {
        if (!from || !to) return;
        const request = new AbortController();
        getDrivingRoute(from, to, request.signal)
            .then(route => {
                if (!request.signal.aborted) setResult({ from, to, route });
            })
            .catch(() => {
                if (!request.signal.aborted) setResult({ from, to, route: null });
            });
        return () => request.abort();
    }, [from, to]);

    return from && result?.to === to ? result : undefined;
}

function RideMapViewport({ pickup, drop }: { pickup: GeoPoint | null; drop: GeoPoint | null }) {
    const map = useMap();
    useEffect(() => {
        if (!pickup || !drop) return;
        map.invalidateSize();
        map.fitBounds([pickup, drop], { padding: [64, 64], maxZoom: 15 });
    }, [map, pickup, drop]);
    return null;
}

function LiveRideMap({ driverLocation, dropLocation, pickUpLocation, mapStatus, onStats }: Props) {
    const [latitude, longitude] = driverLocation ?? [];
    const driverRoutingPoint = useMemo(() => {
        if (latitude === undefined || longitude === undefined) return null;
        return [latitude, longitude] as GeoPoint;
    }, [latitude, longitude]);

    const arriving = mapStatus === "arriving";
    const tripStart = mapStatus === "ongoing" ? driverRoutingPoint ?? pickUpLocation : pickUpLocation;
    const approach = useRideRoute(arriving ? driverRoutingPoint : null, pickUpLocation);
    const trip = useRideRoute(mapStatus === "completed" ? null : tripStart, dropLocation);

    const reportStats = useEffectEvent((pickup: Route | null, drop: Route | null) => {
        onStats({
            distanceToPickUp: pickup?.distanceKm ?? 0,
            etaToPickUp: pickup?.durationMinutes ?? 0,
            distanceToDrop: drop?.distanceKm ?? 0,
            etaToDrop: drop?.durationMinutes ?? 0,
        });
    });
    useEffect(() => {
        reportStats(approach?.route ?? null, trip?.route ?? null);
    }, [approach, trip]);

    const center = pickUpLocation ?? dropLocation ?? driverLocation;
    if (!center) {
        return <p role="status" className="grid h-full place-items-center bg-zinc-100 px-4 text-sm text-zinc-600">
            Ride coordinates are unavailable.
        </p>;
    }

    return (
        <div className="relative h-full w-full bg-zinc-100">
            <MapContainer style={{ width: "100%", height: "100%" }} center={center} zoom={13} zoomControl={false}>
                <RoadTiles />
                <RideMapViewport pickup={pickUpLocation} drop={dropLocation} />
                <MapControls points={[pickUpLocation, dropLocation].filter(point => point !== null)} driver={driverLocation} />
                {arriving && pickUpLocation && <Marker position={pickUpLocation} icon={pickUpIcon} />}
                {dropLocation && <Marker position={dropLocation} icon={dropIcon} />}
                {driverLocation && <Marker position={driverLocation} icon={driverIcon} title="Driver location" />}
                {approach?.route && (
                    <Polyline positions={approach.route.points} pathOptions={{ color: "#888", weight: 4, dashArray: "2 10", lineCap: "round" }} />
                )}
                {trip?.route && (
                    <>
                        <Polyline positions={trip.route.points} pathOptions={{ color: "#fff", weight: 9, lineCap: "round" }} />
                        <Polyline positions={trip.route.points} pathOptions={{ color: "#0f766e", weight: 5, lineCap: "round" }} />
                    </>
                )}
            </MapContainer>
            {mapStatus !== "completed" && (!driverLocation || trip?.route === null) && (
                <p role="status" className="absolute bottom-9 left-4 z-[500] rounded-xl bg-white px-3 py-2 text-sm shadow-lg">
                    {trip?.route === null ? "The driving route is temporarily unavailable." : "Waiting for the driver?s live location."}
                </p>
            )}
        </div>
    );
}

export default LiveRideMap;
