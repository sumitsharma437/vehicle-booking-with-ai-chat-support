import type { GeoPoint } from "./geoapify";

export const PICKUP_RADIUS_KM = 10;

export function nearbyPartners([latitude, longitude]: GeoPoint) {
    return {
        role: "partner",
        partnerStatus: "approved",
        partnerOnBoardingSteps: { $gte: 7 },
        isOnline: true,
        location: {
            $near: {
                $geometry: { type: "Point", coordinates: [longitude, latitude] },
                $maxDistance: PICKUP_RADIUS_KM * 1000,
            },
        },
    };
}
