'use client'
import { Bike, Car, Clock, IndianRupee, MessageCircle, Phone, Truck, User } from 'lucide-react'
import { AnimatePresence, motion } from "motion/react"
import { useSyncExternalStore } from "react"
import RideChat from './RideChat'
import type { IBooking } from '@/models/booking.model'

const getVehicleIcon = (vehicleType?: string) => {
    switch (vehicleType?.toLowerCase()) {
        case 'bike':
            return <Bike size={18} className=" text-white" />;
        case 'auto':
            return <Car size={18} className=" text-white" />; // You can add Auto icon if available
        case 'truck':
            return <Truck size={18} className=" text-white" />;
        case 'loading':
        case 'car':
        default:
            return <Car size={18} className=" text-white" />;
    }
};

type PanelBooking = Omit<IBooking, "user" | "driver" | "vehicle"> & { user: unknown; driver: unknown; vehicle: unknown }
function labelOf(document: unknown, key: string) {
    const value = document && typeof document === "object" ? (document as Record<string, unknown>)[key] : null
    return typeof value === "string" ? value : undefined
}

const desktopQuery = "(min-width: 64rem)"
function subscribeViewport(listener: () => void) {
    const media = window.matchMedia(desktopQuery)
    media.addEventListener("change", listener)
    return () => media.removeEventListener("change", listener)
}

function PanelContent({ isActive, displayDistance, displayEta, booking, paymentStatus, canChat, chatOpen, onChatToggle, currentRole, layout }: {
    isActive: boolean; displayDistance: number; displayEta: number; booking: PanelBooking;
    paymentStatus: { cls: string; label: string }; canChat: boolean; chatOpen: boolean;
    onChatToggle: () => void; currentRole: "user" | "driver"; layout: "desktop" | "mobile";
}) {
    const desktop = useSyncExternalStore(subscribeViewport, () => window.matchMedia(desktopQuery).matches, () => true)
    const visiblePanel = desktop ? layout === "desktop" : layout === "mobile"
    const isRider = currentRole === "user"
    const riderName = labelOf(booking.user, "name") ?? "Rider"
    const driverName = labelOf(booking.driver, "name") ?? "Driver"
    const phone = isRider ? booking.driverMobileNumber : booking.userMobileNumber
    const tripCode = isRider
        ? (booking.bookingStatus === "confirmed" ? booking.pickUpOtp : booking.bookingStatus === "started" ? booking.dropOtp : undefined)
        : undefined
    return (
        <div className='flex flex-col pt-5 pb-4 gap-3'>
            {isActive && (
                <div className='mx-5 lg:mx-6 grid grid-cols-2 gap-2'>
                    <div className='bg-zinc-50 border border-zinc-100 rounded-2xl p-4 flex items-center gap-3'>
                        <div className='w-9 h-9 rounded-xl bg-zinc-100 flex items-center justify-center flex-shrink-0'>
                            <Clock size={16} className="text-zinc-600" />
                        </div>
                        <div>
                            <p className='text-[10px] text-zinc-400 uppercase tracking-wider font-semibold'>ETA</p>
                            <p className='text-lg font-bold text-zinc-900 leading-none mt-0.5'>{displayEta > 0 ? `${Math.max(1, Math.round(displayEta))} min` : "—"}</p>
                            {displayDistance > 0 && <p className="mt-1 text-xs tabular-nums text-zinc-500">{displayDistance.toFixed(1)} km</p>}
                        </div>
                    </div>

                    <div className='bg-zinc-950 rounded-2xl p-4 flex items-center gap-3'>
                        <div className='w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0'>
                            <IndianRupee size={16} className="text-white" />
                        </div>
                        <div >
                            <p className='text-[10px] text-zinc-500 uppercase tracking-wider font-semibold'>Fare</p>
                            <p className='text-lg font-black text-white leading-none mt-0.5'>{booking.fare || "-"}</p>
                        </div>
                    </div>

                </div>
            )}

            {tripCode && (
                <div className="mx-5 flex items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 lg:mx-6">
                    <div>
                        <p className="text-sm font-semibold text-teal-950">{booking.bookingStatus === "confirmed" ? "Pickup code" : "Drop-off code"}</p>
                        <p className="mt-0.5 text-xs text-teal-800">Share it with your driver at the stop.</p>
                    </div>
                    <strong className="rounded-xl bg-white px-3 py-2 font-mono text-xl tracking-[0.22em] text-teal-950">{tripCode}</strong>
                </div>
            )}
            {(isRider ? booking.driver : booking.user) != null && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="mx-5 lg:mx-6"
                >
                    <div className='bg-[#102923] rounded-2xl p-4 flex items-center gap-4'>
                        <div className='relative flex-shrink-0'>
                            <div className='w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center'>
                                <User size={26} className="text-zinc-300" />
                            </div>
                        </div>
                        <div className='flex-1 min-w-0'>
                            <div className='flex items-center justify-between gap-2'>
                                <p className='text-white font-bold text-base truncate'>{isRider ? driverName : riderName}</p>
                                <div className='flex items-center gap-1 bg-white/10 px-2 py-1 rounded-full flex-shrink-0'>
                                    <IndianRupee size={10} className="text-amber-400" />
                                    <span className='text-white text-xs font-semibold'>{booking.fare}</span>

                                </div>
                            </div>

                            {booking.paymentStatus && (
                                <div className='flex items-center gap-2 mt-1.5'>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${paymentStatus.cls ?? "bg-zinc-700 text-zinc-300"}`}>{paymentStatus.label}</span>
                                </div>
                            )}

                        </div>
                    </div>

                    {isActive && (
                        <div className='flex gap-2 mt-2'>
                            {phone && (
                                <a
                                    href={`tel:${phone}`}
                                    className={`flex items-center justify-center gap-2 bg-zinc-100 hover:bg-zinc-200 active:scale-[0.97] transition-all text-zinc-900 py-3 rounded-xl text-sm font-semibold ${canChat ? "flex-1" : "w-full"}`}
                                >
                                    <Phone size={15} /> {isRider ? "Call driver" : "Call rider"}
                                </a>
                            )}
                            {canChat && (
                                <button
                                    onClick={onChatToggle}
                                    className={`flex-1 flex items-center justify-center gap-2 active:scale-[0.97] transition-all py-3 rounded-xl text-sm font-semibold ${chatOpen ? "bg-zinc-200 text-zinc-900" : "bg-zinc-900 hover:bg-zinc-800 text-white"}`}>
                                    <MessageCircle size={15} />
                                    {chatOpen ? "Close Chat" : "Message"}

                                </button>
                            )}
                        </div>
                    )}
                </motion.div>
            )}

            <AnimatePresence>
                {chatOpen && canChat && visiblePanel && (
                    <motion.div
                        key="chat"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="mx-5 lg:mx-6 overflow-hidden"
                    >
                        <div className='rounded-2xl overflow-hidden border border-zinc-100 h-[460px]'>
                            <RideChat currentRole={currentRole} bookingId={String(booking._id)} userName={riderName} driverName={driverName} />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {booking.vehicle != null && (
                <div className='mx-5 lg:mx-6'>
                    <div className='bg-zinc-50 border border-zinc-100 rounded-2xl p-4 flex items-center gap-3'>
                        <div className='w-11 h-11 rounded-xl bg-zinc-900 flex items-center justify-center flex-shrink-0'>
                            {getVehicleIcon(labelOf(booking.vehicle, "type"))}
                        </div>
                        <div className='flex-1 min-w-0'>
                            <p className='text-[10px] text-zinc-400 uppercase tracking-wider font-semibold'>Your Vehicle</p>
                            <p className='text-sm font-bold text-zinc-900 truncate'>{labelOf(booking.vehicle, "vehicleModel") ?? "Vehicle"}</p>
                        </div>
                        <div className='flex-shrink-0 bg-zinc-900 px-3 py-1.5 rounded-lg'>
                            <p className='text-white text-xs font-black tracking-widest font-mono'>{labelOf(booking.vehicle, "number") ?? "?"}</p>
                        </div>
                    </div>
                </div>
            )}

            <div className='mx-5 lg:mx-6'>
                <div className='bg-zinc-50 border border-zinc-100 rounded-2xl overflow-hidden'>
                    <div className='flex gap-3 p-4 border-b border-zinc-100'>
                        <div className='flex flex-col items-center flex-shrink-0 pt-1'>
                            <div className='w-3 h-3 rounded-full bg-zinc-900 border-2 border-white shadow-sm' />
                            <div className='w-px bg-zinc-200 mt-1" style={{ height: 20 }} ' />
                        </div>
                        <div className='flex-1 min-w-0'>
                           <p className='text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-0.5'>PickUp</p>
                           <p className='text-sm text-zinc-800 leading-snug'>{booking?.pickUpAddress}</p>
                        </div>
                    </div>
                     <div className='flex gap-3 p-4 border-b border-zinc-100'>
                        <div className='flex flex-col items-center flex-shrink-0 pt-1'>
                            <div className='w-3 h-3 rounded-full bg-zinc-900 border-2 border-white shadow-sm' />
                            <div className='w-px bg-zinc-200 mt-1" style={{ height: 20 }} ' />
                        </div>
                        <div className='flex-1 min-w-0'>
                           <p className='text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-0.5'>Drop</p>
                           <p className='text-sm text-zinc-800 leading-snug'>{booking?.dropAddress}</p>
                        </div>
                    </div>
                </div>
            </div>


        </div>
    )
}

export default PanelContent
