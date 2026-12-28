'use client'
import type { BookingStatus, IBooking, PaymentStatus } from '@/models/booking.model'
import axios from 'axios'
import { useEffect, useMemo, useState } from 'react'
import { motion } from "motion/react"
import { ChevronUp, Zap } from 'lucide-react'
import dynamic from 'next/dynamic'
const LiveRideMap=dynamic(() => import("@/components/LiveRideMap"), { ssr: false })
import PanelContent from '@/components/PanelContent'
import { useParams } from 'next/navigation'
import { getSocket } from '@/lib/socket'
import CompletedScreen from '@/components/CompletedScreen'
import { geoPoint, type GeoPoint } from '@/lib/geoapify'
import useLiveRefresh from '@/hooks/useLiveRefresh'


const MAP_STATUS: Record<BookingStatus, "arriving" | "ongoing" | "completed"> = {
    idle: "arriving",
    requested: "arriving",
    awaiting_payment: "arriving",
    confirmed: "arriving",
    started: "ongoing",
    completed: "completed",
    cancelled: "completed",
    rejected: "completed",
    expired: "completed",
};

const STATUS_LABEL: Record<BookingStatus, { label: string; sublabel: string; dot: string }> = {
    idle: { label: "Awaiting Confirmation", sublabel: "Booking is being processed", dot: "bg-amber-400" },
    requested: { label: "Awaiting Confirmation", sublabel: "Booking is being processed", dot: "bg-amber-400" },
    awaiting_payment: { label: "Payment Pending", sublabel: "Customer payment is pending", dot: "bg-purple-400" },
    confirmed: { label: "Heading to Pickup", sublabel: "Drive to the pickup location", dot: "bg-amber-400" },
    started: { label: "Ride in Progress", sublabel: "Heading to drop location", dot: "bg-emerald-400" },
    completed: { label: "Ride Completed", sublabel: "Trip has ended successfully", dot: "bg-zinc-400" },
    cancelled: { label: "Ride Cancelled", sublabel: "This ride was cancelled", dot: "bg-red-400" },
    rejected: { label: "Ride Rejected", sublabel: "Ride was rejected", dot: "bg-red-400" },
    expired: { label: "Request Expired", sublabel: "Booking timed out", dot: "bg-orange-400" },
};


const PAYMENT_BADGE: Record<PaymentStatus, { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-amber-100 text-amber-700" },
    paid: { label: "Paid", cls: "bg-emerald-100 text-emerald-700" },
    cash: { label: "Cash", cls: "bg-zinc-100 text-zinc-700" },
    failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
};

function UserRidePage() {
    const { id } = useParams<{ id: string }>()
    const [ride, setRide] = useState<{ id: string; booking: IBooking | null; message?: string }>()
    const [driverLocation, setDriverLocation] = useState<{ id: string; point: GeoPoint }>()
    const booking = ride && ride.id === id ? ride.booking : null
    const loading = !!id && ride?.id !== id
    const driverPos = driverLocation && driverLocation.id === id ? driverLocation.point : null
    const [pickupLon, pickupLat] = booking?.pickUpLocation?.coordinates ?? []
    const [dropLon, dropLat] = booking?.dropLocation?.coordinates ?? []
    const pickUpPos = useMemo(() => geoPoint(pickupLat, pickupLon), [pickupLat, pickupLon])
    const dropPos = useMemo(() => geoPoint(dropLat, dropLon), [dropLat, dropLon])
    const [distanceToPickUp, setDistanceToPickUp] = useState(0)
    const [distanceToDrop, setDistanceToDrop] = useState(0)
    const [etaToPickUp, setEtaToPickUp] = useState(0)
    const [etaToDrop, setEtaToDrop] = useState(0)
    const status = booking?.bookingStatus
    const [chatOpen, setChatOpen] = useState(false)
    const [expanded, setExpanded] = useState(false)

    useLiveRefresh(["bookings"], async signal => {
        if (!id) return
        try {
            const { data } = await axios.post<IBooking>("/api/user/active-ride", { bookingId: id }, { signal, timeout: 8000 })
            if (!signal.aborted) setRide({ id, booking: data })
        } catch (error) {
            if (signal.aborted) return
            const response = axios.isAxiosError<{ message: string }>(error) ? error.response : undefined
            if (!booking || response?.status === 404 || response?.status === 401) {
                setRide({ id, booking: null, message: response?.data.message ?? "Could not load this ride." })
            }
        }
    }, { enabled: !!id, bookingId: id, key: id, fallbackMs: 3000 })

    const onChatToggle = () => {
        setChatOpen(prev => !prev)
    }

    useEffect(() => {
        if (!id || !status || (status !== "confirmed" && status !== "started")) return
        const socket = getSocket()
        const joinRide = () => socket.emit("join-ride", id)
        const clearDriver = () => setDriverLocation(prev => prev?.id === id ? undefined : prev)
        const updateDriver = ({ bookingId, latitude, longitude }: { bookingId: string; latitude: number | null; longitude: number | null }) => {
            if (bookingId !== id) return
            if (latitude === null && longitude === null) return clearDriver()
            const point = geoPoint(latitude, longitude)
            if (point) setDriverLocation({ id, point })
        }
        socket.on("connect", joinRide)
        socket.on("disconnect", clearDriver)
        socket.on("driver-location", updateDriver)
        if (socket.connected) joinRide()
        return () => {
            socket.off("connect", joinRide)
            socket.off("disconnect", clearDriver)
            socket.off("driver-location", updateDriver)
            if (socket.connected) socket.emit("leave-ride", id)
        }
    }, [id, status])


    if (loading) {
        return (
            <div className='h-screen w-full bg-zinc-950 flex items-center justify-center'>
                <div className='flex flex-col items-center gap-4'>
                    <div className='w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin' />
                    <p className='text-white/40 text-sm tracking-widest uppercase font-medium'>Loading Ride...</p>
                </div>
            </div>)
    }

    if (!booking) {
        return <p role="status" className="grid h-screen place-items-center bg-zinc-100 px-4 text-center">
            {ride?.message ?? "Ride not found."}
        </p>
    }

     if(status==="completed"){
            return (
                <CompletedScreen booking={booking} role='user'/>
            )
        }

    const cfg = STATUS_LABEL[booking.bookingStatus]
    const isActive = status === "confirmed" || status === "started"
    const canChat = isActive
    const displayEta = status === "confirmed" ? etaToPickUp : etaToDrop
    const displayDistance = status === "confirmed" ? distanceToPickUp : distanceToDrop
    const paymentStatus = PAYMENT_BADGE[booking.paymentStatus]
    const panelProps = { isActive, displayDistance, displayEta, booking, paymentStatus, canChat, chatOpen, onChatToggle, currentRole: "user" as const }
    return (
        <div className='h-screen w-full bg-zinc-100 flex flex-col lg:flex-row overflow-hidden'>
            <div className='relative flex-1 h-full z-0'>
                <LiveRideMap
                    driverLocation={driverPos}
                    pickUpLocation={pickUpPos}
                    dropLocation={dropPos}
                    mapStatus={MAP_STATUS[booking.bookingStatus]}
                    onStats={({ distanceToPickUp, etaToPickUp, distanceToDrop, etaToDrop }) => {
                        setDistanceToPickUp(distanceToPickUp)
                        setEtaToPickUp(etaToPickUp)
                        setDistanceToDrop(distanceToDrop)
                        setEtaToDrop(etaToDrop)
                    }}
                />

                <motion.div
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.5 }}
                    className="absolute top-4 left-1/2 -translate-x-1/2 z-[500] pointer-events-none"
                >
                    <div className='flex items-center gap-2 bg-white/95 backdrop-blur-sm px-4 py-2 rounded-full shadow-lg border border-zinc-100'>
                        <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
                        <span className='text-xs font-semibold tracking-wide text-zinc-900'>{cfg.label}</span>
                    </div>
                </motion.div>



            </div>

            <motion.div
                initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="hidden lg:flex w-[420px] xl:w-[460px] bg-white border-l border-zinc-100 flex-col overflow-hidden"
            >
                <div className='bg-zinc-950 px-6 py-5 flex-shrink-0'>
                    <p className='text-zinc-500 text-[10px] tracking-[0.2em] uppercase font-semibold mb-1'>User Panel</p>

                    <div className='flex items-center justify-between'>
                        <h1 className='text-white text-xl font-bold'>Active Ride</h1>
                        {isActive && (
                            <div className='flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full'>
                                <Zap size={12} className="text-amber-400" />
                                <span className='text-white text-xs font-semibold'>{Math.round(displayEta)} min</span>
                            </div>
                        )}

                    </div>
                </div>
                <div className='flex-1 flex flex-col overflow-hidden'>
                    <div className='flex-1 overflow-y-auto scrollbar-hide'>
                        <PanelContent {...panelProps} layout="desktop" />
                    </div>


                </div>
            </motion.div>

            <div className='lg:hidden fixed bottom-0 left-0 right-0 z-20 pointer-events-none'>
                <motion.div
                    className="bg-white rounded-t-3xl shadow-2xl pointer-events-auto overflow-hidden flex flex-col"
                    animate={{ height: expanded ? "82vh" : 142 }}
                    transition={{ type: "spring", stiffness: 320, damping: 38 }}
                >
                    <div
                        className='flex-shrink-0 cursor-pointer select-none'
                        onClick={() => setExpanded(p => !p)}

                    >
                        <div className='pt-3 pb-1'>
                            <div className='w-10 h-1 bg-zinc-200 rounded-full mx-auto' />
                        </div>

                        <div className='px-5 py-3 flex items-center justify-between'>
                            <div className='flex items-center gap-3'>
                                <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                                <div>
                                    <p className='text-sm font-bold text-zinc-900 leading-tight'>{cfg.label}</p>
                                    <p className='text-xs text-zinc-400 leading-tight'>{cfg.sublabel}</p>
                                </div>
                            </div>
                            <div className='flex items-center gap-3'>
                                {isActive && (
                                    <div className='text-right'>
                                        <p className='text-2xl font-black text-zinc-900 leading-none'>{Math.round(displayEta)}</p>
                                        <p className='text-[10px] text-zinc-400 uppercase tracking-wider'>min</p>
                                    </div>
                                )}
                                <motion.div
                                    animate={{ rotate: expanded ? 180 : 0 }} 
                                    transition={{ duration: 0.28 }}
                                    className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center"
                                >
                                    <ChevronUp size={16} className="text-zinc-600"/>

                                </motion.div>
                            </div>
                        </div>
                  <div className='h-px bg-zinc-100 mx-5'/>

                    </div>

                    <div className='flex-1 overflow-y-auto min-h-0'>
                        <PanelContent {...panelProps} layout="mobile" />
                    </div>

                </motion.div>
            </div>
        </div>
    )
}

export default UserRidePage
