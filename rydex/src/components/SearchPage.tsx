'use client'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from "motion/react"
import { ArrowLeft, Bike, Car, LocateFixed, MapPin, Navigation, RefreshCcw, Search, Truck } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
const SearchMap=dynamic(() => import("@/components/SearchMap"), { ssr: false })
import axios from 'axios'
import type { vehicleType } from '@/models/vehicle.model'
import VehicleCard from '@/components/VehicleCard'
import { geoPoint, reversePlace, type GeoPoint } from '@/lib/geoapify'
import useLiveRefresh from '@/hooks/useLiveRefresh'
import { PICKUP_RADIUS_KM } from '@/lib/nearbyPartners'
import LiveStatus from './LiveStatus'


const VEHICLE_META = {
    bike: { label: "Bike", Icon: Bike },
    auto: { label: "Auto", Icon: Car },
    car: { label: "Car", Icon: Car },
    loading: { label: "Loading", Icon: Truck },
    truck: { label: "Truck", Icon: Truck },
};
 interface IVehicle{
    _id:string
    owner:string
    type:vehicleType,
    vehicleModel:string,
    number:string,
    imageUrl?:string,
    baseFare?:number,
    pricePerKM?:number,
    waitingCharge?:number,
    status:"approved" | "pending" | "rejected",
    rejectionReason?:string,
    isActive:boolean,
    createdAt:Date,
    updatedAt:Date

}
function SearchPage() {
    const router = useRouter()
    const params = useSearchParams()
    const [pickUp, setPickUp] = useState(params.get("pickup") || "")
    const [drop, setDrop] = useState(params.get("drop") || "")
    const [km, setKm] = useState<number | null>(null)
    const mobile = params.get("mobile")
    const [pickUpPoint, setPickUpPoint] = useState(() => geoPoint(
        Number(params.get("pickuplat") || NaN), Number(params.get("pickuplon") || NaN),
    ))
    const [dropPoint, setDropPoint] = useState(() => geoPoint(
        Number(params.get("droplat") || NaN), Number(params.get("droplon") || NaN),
    ))
    const [vehicle, setVehicle] = useState(params.get("vehicle") || "")
    const meta = Object.hasOwn(VEHICLE_META, vehicle) ? VEHICLE_META[vehicle as vehicleType] : null
    const validSearch = !!(pickUpPoint && dropPoint && meta && mobile && /^\d{10}$/.test(mobile))
    const [attempt, setAttempt] = useState(0)
    const [result, setResult] = useState<{
        point: GeoPoint;
        vehicle: string;
        attempt: number;
        vehicles: IVehicle[];
        failed: boolean;
    }>()
    const current = result && result.point.join(",") === pickUpPoint?.join(",") && result.vehicle === vehicle && result.attempt === attempt
        ? result : null
    const vehicles = current?.vehicles ?? []
    const loading = validSearch && !current

    const requests = useRef<{ pickup?: AbortController; drop?: AbortController }>({})
    const [locating, setLocating] = useState(false)
    const [locationError, setLocationError] = useState("")

    useEffect(() => {
        const pending = requests.current
        return () => {
            pending.pickup?.abort()
            pending.drop?.abort()
        }
    }, [])

    const moveMarker = (field: "pickup" | "drop", point: GeoPoint) => {
        requests.current[field]?.abort()
        const controller = new AbortController()
        requests.current[field] = controller
        const label = point.map(value => value.toFixed(5)).join(", ")
        setKm(null)
        if (field === "pickup") {
            setLocating(false)
            setLocationError("")
            setPickUpPoint(point)
            setPickUp(label)
        } else {
            setDropPoint(point)
            setDrop(label)
        }
        void reversePlace(point, controller.signal).then(place => {
            if (controller.signal.aborted || !place) return
            if (field === "pickup") setPickUp(place.label)
            else setDrop(place.label)
        }).catch(() => {})
    }

    const locatePickup = () => {
        if (!navigator.geolocation) {
            setLocationError("Location is unavailable on this device. You can move the pickup pin on the map.")
            return
        }
        requests.current.pickup?.abort()
        const controller = new AbortController()
        requests.current.pickup = controller
        setLocating(true)
        setLocationError("")
        const fail = (denied: boolean) => {
            if (controller.signal.aborted) return
            setLocating(false)
            setLocationError(denied ? "Allow location in your browser settings or move the pickup pin on the map."
                : "Could not detect your location. Try again or move the pickup pin on the map.")
        }
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            if (controller.signal.aborted) return
            const point = geoPoint(coords.latitude, coords.longitude)
            if (point) moveMarker("pickup", point)
            else fail(false)
        }, ({ code }) => fail(code === 1), { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 })
    }

    useLiveRefresh(["nearby"], async signal => {
        if (!pickUpPoint) return
        const [latitude, longitude] = pickUpPoint
        try {
            const { data } = await axios.post<IVehicle[]>("/api/vehicles/near-by", {
                latitude, longitude, vehicleType: vehicle,
            }, { signal, timeout: 10000 })
            if (!signal.aborted) setResult({ point: pickUpPoint, vehicle, attempt, vehicles: data, failed: false })
        } catch {
            if (!signal.aborted) setResult({ point: pickUpPoint, vehicle, attempt, vehicles: [], failed: true })
        }
    }, { enabled: validSearch, key: `${pickUpPoint?.join(",")}|${vehicle}|${attempt}`, debounceMs: 250, fallbackMs: 4000 })

    return (
        <div className='relative min-h-screen overflow-x-clip bg-zinc-100 text-zinc-900 lg:grid lg:grid-cols-[minmax(0,1fr)_26rem] xl:grid-cols-[minmax(0,1fr)_30rem]'>
            <div className='absolute top-5 left-5 z-50'>
                <motion.button
                    whileTap={{ scale: 0.88 }}
                    onClick={() => router.back()}
                    aria-label="Back to booking details"
                    className="w-11 h-11 rounded-full bg-white border border-zinc-200 shadow-md flex items-center justify-center hover:bg-zinc-50 transition-colors"
                >
                    <ArrowLeft size={17} className="text-zinc-900" />
                </motion.button>
            </div>

            <div className='relative z-0 h-[54svh] w-full lg:sticky lg:top-0 lg:h-svh'>
                <SearchMap
                    pickUpPoint={pickUpPoint}
                    dropPoint={dropPoint}
                    onChange={moveMarker}
                    onDistance={setKm}
                />

            </div>

            <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 160, damping: 22 }}
                className="relative z-20 -mt-7 min-h-[48svh] rounded-t-[28px] border-t border-zinc-200 bg-white pb-12 pt-6 shadow-[0_-8px_40px_rgba(0,0,0,0.08)] lg:mt-0 lg:min-h-svh lg:rounded-none lg:border-l lg:border-t-0"
            >

                <div className='mx-auto max-w-5xl px-5 sm:px-7'>
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-2xl font-bold tracking-tight">Your trip</h1>
                        <LiveStatus />
                    </div>
                    <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12 }}
                        className="bg-zinc-50 border border-zinc-200 rounded-2xl overflow-hidden mb-5"
                    >
                        <div className='flex gap-3 px-4 py-3 border-b border-zinc-100'>
                            <div className='flex flex-col items-center pt-1.5 flex-shrink-0'>
                                <div className='w-2.5 h-2.5 rounded-full bg-zinc-900' />
                                <div className="w-px flex-1 bg-zinc-300 my-1" style={{ minHeight: 14 }} />
                            </div>

                            <div className='flex-1 min-w-0'>
                                <p className='text-[10px] text-zinc-400 uppercase tracking-widest font-semibold mb-0.5'>Pickup</p>
                                <p className='text-sm text-zinc-900 font-semibold leading-snug truncate'>{pickUp || "-"}</p>
                                <button type="button" onClick={locatePickup} disabled={locating}
                                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline disabled:opacity-60">
                                    <LocateFixed size={14} /> {locating ? "Finding your location…" : "Use my location"}
                                </button>
                                {locationError && <p role="alert" className="mt-1 text-xs text-red-700">{locationError}</p>}
                            </div>
                            <MapPin size={14} className="text-zinc-400 flex-shrink-0 mt-1.5" />
                        </div>
                        <div className='flex gap-3 px-4 py-3 border-b border-zinc-100'>
                            <div className='flex flex-col items-center pt-1.5 flex-shrink-0'>
                                <div className='w-2.5 h-2.5 rounded-full bg-zinc-900' />

                            </div>

                            <div className='flex-1 min-w-0'>
                                <p className='text-[10px] text-zinc-400 uppercase tracking-widest font-semibold mb-0.5'>Drop</p>
                                <p className='text-sm text-zinc-900 font-semibold leading-snug truncate'>{drop || "-"}</p>
                            </div>
                            <Navigation size={14} className="text-zinc-400 flex-shrink-0 mt-1.5" />
                        </div>


                    </motion.div>
                    <div role="group" aria-label="Vehicle type" className="mb-6 flex flex-wrap gap-2">
                        {Object.entries(VEHICLE_META).map(([type, { label, Icon }]) => (
                            <button key={type} type="button" aria-pressed={vehicle === type} onClick={() => setVehicle(type)}
                                className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition ${vehicle === type
                                    ? "border-teal-700 bg-teal-50 text-teal-900" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"}`}>
                                <Icon size={15} /> {label}
                            </button>
                        ))}
                    </div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 }}
                        className="flex items-center justify-between mb-4"
                    >
                        <div>
                            <h2 aria-live="polite" className='text-zinc-900 text-lg font-black tracking-tight'>
                                {loading
                                    ?
                                    "Finding Vehicles"
                                    :
                                    vehicles.length > 0
                                        ?
                                        "Available"
                                        :
                                        current?.failed ? "Search Unavailable" : validSearch ? "No Nearby Vehicles" : "Choose a Route"
                                }
                            </h2>
                            {
                                meta && <div className='text-zinc-400 text-xs mt-0.5'>
                                    {meta.label} rides near your pickup
                                </div>
                            }
                        </div>

                        <AnimatePresence mode='wait'>
                            {loading ? (
                                <motion.div
                                    key="searching"
                                    initial={{ opacity: 0, scale: 0.85 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.85 }}
                                    className="flex items-center gap-2 bg-zinc-100 border border-zinc-200 px-3 py-1.5 rounded-full"
                                >
                                    <div className='w-3.5 h-3.5 rounded-full border-2 border-zinc-300 border-t-zinc-700 animate-spin' />
                                    <span className='text-zinc-500 text-xs font-semibold'>Searching...</span>

                                </motion.div>
                            )
                                :
                                null


                            }
                        </AnimatePresence>




                    </motion.div>

                    <AnimatePresence>
                        {!loading && vehicles.length === 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex flex-col items-center justify-center py-14 text-center"
                            >
                                <div className='w-20 h-20 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center mb-4'>
                                    <Search size={26} className="text-zinc-400" />
                                </div>
                                <p className='text-zinc-900 font-bold text-base mb-1'>
                                    {!validSearch ? "Enter your trip details" : current?.failed ? "Vehicle search failed" : "Vehicles Not Found"}
                                </p>
                                <p className='text-zinc-400 text-sm max-w-xs leading-relaxed'>
                                    {!validSearch ? "Choose a vehicle, pickup, and drop-off on the booking page."
                                        : current?.failed ? "Try the search again in a moment."
                                        : `No online ${meta?.label.toLowerCase() ?? "vehicle"} drivers within ${PICKUP_RADIUS_KM} km of your pickup. This list updates as drivers become available.`}
                                </p>
                                <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => validSearch ? setAttempt(value => value + 1) : router.push("/user/book")}
                                    className="mt-5 flex items-center gap-2 bg-zinc-900 text-white text-sm font-semibold px-6 py-2.5 rounded-xl hover:bg-zinc-800 transition-colors"
                                >
                                    <RefreshCcw size={14} /> {validSearch ? "Retry Search" : "Book a Ride"}
                                </motion.button>

                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1'>
                        {vehicles.map((v, i) => {
                            const fare = km !== null && typeof v.baseFare === "number" && typeof v.pricePerKM === "number"
                                ? Math.round(v.baseFare + v.pricePerKM * km) : null
                            return (
                            <motion.div
                                key={v._id}
                                initial={{ opacity: 0, y: 24 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.06, duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                            >
                                <VehicleCard
                                vehicle={v}
                                fare={fare}
                                onBook={
                                    ()=>{
                                        if (fare === null || !pickUpPoint || !dropPoint || !mobile) return
                                        const url=new URLSearchParams({
                                            pickUp,
                                            drop,
                                            vehicle:v.type,
                                            driverId:v.owner,
                                            vehicleId:String(v._id),
                                            fare:String(fare),
                                            pickUpLat:String(pickUpPoint[0]),
                                            pickUpLon:String(pickUpPoint[1]),
                                            dropLat:String(dropPoint[0]),
                                            dropLon:String(dropPoint[1]),
                                            mobile
                                        })
                                        router.push(`/user/checkout?${url.toString()}`)
                                    }
                                }
                                />

                            </motion.div>
                            )
                        })}

                    </div>




                </div>




            </motion.div>

        </div>
    )
}

export default SearchPage
