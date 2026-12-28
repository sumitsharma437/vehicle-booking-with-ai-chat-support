import axios from "axios";

export type GeoPoint = [latitude: number, longitude: number];

export function geoPoint(latitude: unknown, longitude: unknown): GeoPoint | null {
  if (typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    return null;
  }
  return [latitude, longitude];
}

export type Place = {
  id: string;
  label: string;
  point: GeoPoint;
};

type GeocodingResult = {
  features?: {
    properties?: {
      place_id?: string;
      formatted?: string;
      address_line1?: string;
      address_line2?: string;
    };
    geometry?: { coordinates?: number[] };
  }[];
};

export function formatPlaces(data: GeocodingResult): Place[] {
  const places = new Map<string, Place>();
  for (const feature of data.features ?? []) {
    const properties = feature.properties;
    const label = properties?.formatted?.trim() ||
      [properties?.address_line1, properties?.address_line2].filter(Boolean).join(", ");
    const [longitude, latitude] = feature.geometry?.coordinates ?? [];
    const point = geoPoint(latitude, longitude);
    if (!label || !point) continue;
    const id = properties?.place_id || JSON.stringify([point, label]);
    if (!places.has(id)) places.set(id, { id, label, point });
  }
  return [...places.values()];
}

const geocodingOptions = {
  apiKey: process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY,
  filter: "countrycode:in",
};

export async function searchPlaces(text: string, signal: AbortSignal) {
  const { data } = await axios.get<GeocodingResult>(
    "https://api.geoapify.com/v1/geocode/autocomplete",
    { params: { ...geocodingOptions, text, limit: 5 }, signal, timeout: 8000 },
  );
  return formatPlaces(data);
}

export async function reversePlace([lat, lon]: GeoPoint, signal?: AbortSignal) {
  const { data } = await axios.get<GeocodingResult>(
    "https://api.geoapify.com/v1/geocode/reverse",
    { params: { ...geocodingOptions, lat, lon }, signal, timeout: 8000 },
  );
  return formatPlaces(data)[0];
}
