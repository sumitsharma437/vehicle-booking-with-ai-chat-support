import { geoPoint, type GeoPoint } from "@/lib/geoapify";

type OsrmResponse = {
    routes?: { distance: number; duration: number; geometry?: { coordinates: [number, number][] } }[];
};

export async function getDrivingRoute(from: GeoPoint, to: GeoPoint, signal: AbortSignal) {
    const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) },
    );
    if (!response.ok) throw new Error("Driving route unavailable");
    const data: OsrmResponse = await response.json();
    const route = data.routes?.[0];
    const points = route?.geometry?.coordinates
        .map(([longitude, latitude]) => geoPoint(latitude, longitude))
        .filter(point => point !== null);
    if (!route || !points?.length || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
        throw new Error("Driving route unavailable");
    }
    return { points, distanceKm: route.distance / 1000, durationMinutes: route.duration / 60 };
}
