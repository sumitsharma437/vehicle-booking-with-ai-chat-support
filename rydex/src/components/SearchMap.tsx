'use client'
import { useEffect, useState } from 'react'
import L from "leaflet"
import { MapContainer, Marker, Polyline, useMap } from 'react-leaflet'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, LoaderCircle, Navigation2 } from 'lucide-react'
import type { GeoPoint } from '@/lib/geoapify'
import { getDrivingRoute } from '@/lib/drivingRoute'
import MapControls from './MapControls'
import RoadTiles from './RoadTiles'

type props = {
  pickUpPoint: GeoPoint | null,
  dropPoint: GeoPoint | null,
  onChange: (field: "pickup" | "drop", point: GeoPoint) => void,
  onDistance: (distance: number | null) => void
}

function FitBounds({ p1, p2 }: { p1: [number, number], p2: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.invalidateSize()
    map.fitBounds([p1, p2], { padding: [72, 72], maxZoom: 15, animate: true, duration: 1 })
  }, [p1, p2, map])
  return null
}


const pickUpIcon = new L.DivIcon({
  html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 18px rgba(0,0,0,0.22))">
      <div style="
        background:#0a0a0a;color:#fff;
        padding:5px 14px;border-radius:100px;
        font-size:10px;font-weight:800;letter-spacing:0.14em;
        text-transform:uppercase;white-space:nowrap;
        font-family:-apple-system,system-ui,sans-serif;
        box-shadow:0 2px 12px rgba(0,0,0,0.25);
      ">PICKUP</div>
      <div style="width:2px;height:10px;background:#0a0a0a;opacity:0.4"></div>
      <div style="
        width:13px;height:13px;background:#0a0a0a;border-radius:50%;
        border:3px solid #fff;
        box-shadow:0 0 0 2px rgba(0,0,0,0.15), 0 3px 10px rgba(0,0,0,0.3);
      "></div>
    </div>`,
  className: "",
  iconSize: [90, 58],
  iconAnchor: [45, 58]
})

const dropIcon = new L.DivIcon({
  html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 6px 18px rgba(0,0,0,0.22))">
      <div style="
        background:#0a0a0a;color:#fff;
        padding:5px 14px;border-radius:100px;
        font-size:10px;font-weight:800;letter-spacing:0.14em;
        text-transform:uppercase;white-space:nowrap;
        font-family:-apple-system,system-ui,sans-serif;
        box-shadow:0 2px 12px rgba(0,0,0,0.25);
      ">Drop</div>
      <div style="width:2px;height:10px;background:#0a0a0a;opacity:0.4"></div>
      <div style="
        width:13px;height:13px;background:#0a0a0a;border-radius:50%;
        border:3px solid #fff;
        box-shadow:0 0 0 2px rgba(0,0,0,0.15), 0 3px 10px rgba(0,0,0,0.3);
      "></div>
    </div>`,
  className: "",
  iconSize: [90, 58],
  iconAnchor: [45, 58]
})




function SearchMap({ pickUpPoint: p1, dropPoint: p2, onChange, onDistance }: props) {
  const [result, setResult] = useState<{
    from: GeoPoint;
    to: GeoPoint;
    route: GeoPoint[];
    km: number | null;
    minutes: number | null;
    attempt: number;
  }>()
  const [attempt, setAttempt] = useState(0)
  const currentRoute = result && result.from === p1 && result.to === p2 && result.attempt === attempt ? result : null
  const loading = !!(p1 && p2 && !currentRoute)
  const km = currentRoute?.km

  useEffect(() => {
    if (!p1 || !p2) return
    const request = new AbortController()
    getDrivingRoute(p1, p2, request.signal).then(({ points, distanceKm, durationMinutes }) => {
      if (request.signal.aborted) return
      const kilometers = Number(distanceKm.toFixed(2))
      setResult({ from: p1, to: p2, route: points, km: kilometers, minutes: Math.max(1, Math.round(durationMinutes)), attempt })
      onDistance(kilometers)
    }).catch(() => {
      if (request.signal.aborted) return
      setResult({ from: p1, to: p2, route: [], km: null, minutes: null, attempt })
      onDistance(null)
    })
    return () => request.abort()
  }, [p1, p2, onDistance, attempt])

  return (
    <div className='relative h-full w-full bg-zinc-100'>
      <MapContainer
        style={{ width: "100%", height: "100%" }}
        center={p1 ?? [0, 0]}
        zoom={13}
        zoomControl={false}
      >


        <RoadTiles />

        {p1 && p2 && <FitBounds p1={p1} p2={p2} />}

        {p1 && <Marker
          position={p1}
          icon={pickUpIcon}
          draggable
          eventHandlers={{
            dragend: e => {
              const m = e.target.getLatLng()
              onChange("pickup", [m.lat, m.lng])
            }
          }}
        />}
        {p2 && <Marker
          position={p2}
          icon={dropIcon}
          draggable
          eventHandlers={{
            dragend: e => {
              const m = e.target.getLatLng()
              onChange("drop", [m.lat, m.lng])
            }
          }}
        />}

        {!!currentRoute?.route.length && (
          <>
            <Polyline positions={currentRoute.route} pathOptions={{ color: "#fff", weight: 9, lineCap: "round" }} />
            <Polyline positions={currentRoute.route} pathOptions={{ color: "#0f766e", weight: 5, lineCap: "round" }} />
          </>
        )}
        <MapControls points={[p1, p2].filter(point => point !== null)} />

      </MapContainer>

      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            role="status"
            className="absolute left-1/2 top-5 z-[650] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-zinc-200 bg-white/95 px-4 py-2 text-xs font-semibold text-zinc-800 shadow-sm"
          >
            <LoaderCircle size={15} className="animate-spin text-teal-700" /> Planning your drive
          </motion.div>

        )}
      </AnimatePresence>

      {currentRoute?.km === null && (
        <div role="status" className="absolute bottom-10 left-3 right-[4.25rem] z-[500] flex max-w-sm items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-xs shadow-lg">
          <p>A driving route could not be calculated.</p>
          <button type="button" className="font-semibold underline" onClick={() => setAttempt(value => value + 1)}>Retry route</button>
        </div>
      )}

      <AnimatePresence>
        {typeof km === "number" && (
          <motion.div
           initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-10 left-3 z-[500] flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white/95 px-4 py-2.5 shadow-lg sm:left-5"
          >
            <Navigation2 size={15} className="text-teal-700"/>
            <span className="text-sm font-semibold tabular-nums text-zinc-950">{km} km</span>
            <span className="h-4 w-px bg-zinc-200" />
            <Clock size={14} className="text-teal-700" />
            <span className="text-sm font-semibold tabular-nums text-zinc-950">{currentRoute?.minutes} min</span>

          </motion.div>
        )}
      </AnimatePresence>


    </div>
  )
}

export default SearchMap
