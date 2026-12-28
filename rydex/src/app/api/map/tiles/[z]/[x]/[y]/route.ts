type TileParams = { z: string; x: string; y: string };

export async function GET(_request: Request, { params }: { params: Promise<TileParams> }) {
    const { z, x, y } = await params;
    if (![z, x, y].every(value => /^\d{1,7}$/.test(value))) {
        return new Response(null, { status: 400 });
    }
    const zoom = Number(z);
    if (zoom > 20 || Number(x) >= 2 ** zoom || Number(y) >= 2 ** zoom) {
        return new Response(null, { status: 400 });
    }

    const key = process.env.GEOAPIFY_MAPS_API_KEY ?? process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
    if (!key) return new Response(null, { status: 503 });

    const url = new URL(`https://maps.geoapify.com/v1/tile/osm-bright/${zoom}/${Number(x)}/${Number(y)}.png`);
    url.searchParams.set("apiKey", key);
    try {
        const tile = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (!tile.ok || !tile.body || !tile.headers.get("content-type")?.startsWith("image/png")) {
            return new Response(null, { status: 502 });
        }
        return new Response(tile.body, {
            headers: {
                "Content-Type": "image/png",
                "Cache-Control": tile.headers.get("cache-control") ?? "private, no-cache",
            },
        });
    } catch {
        return new Response(null, { status: 502 });
    }
}
