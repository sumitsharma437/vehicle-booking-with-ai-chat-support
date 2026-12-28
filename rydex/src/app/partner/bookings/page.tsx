"use client"
import type { BookingStatus, PaymentStatus } from '@/models/booking.model'
import type { IVehicle } from '@/models/vehicle.model'
import axios from 'axios'
import { Bike, Calendar, Car, ChevronRightIcon, IndianRupee, Loader2, MapPin, Phone, Truck, User } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import useLiveRefresh from '@/hooks/useLiveRefresh'
import { motion } from "motion/react"
import { useRouter } from 'next/navigation'
import PartnerAvailability from '@/components/PartnerAvailability'
interface IBooking {
    _id: string
    user?: { name?: string } | null
    vehicle?: Pick<IVehicle, "type" | "vehicleModel" | "number"> | null
    pickUpAddress: string
    dropAddress: string
    fare: number
    userMobileNumber: string
    bookingStatus: BookingStatus
    paymentStatus: PaymentStatus
    createdAt?: string
}
function PartnerBookingsPage() {
    const [bookings, setBookings] = useState<IBooking[]>([])
    const [selectStatus, setSelectStatus] = useState("All")
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const router = useRouter()
    useLiveRefresh(["bookings"], async signal => {
        try {
            const { data } = await axios.get<IBooking[]>("/api/partner/bookings", { signal })
            if (signal.aborted) return
            setBookings(data)
            setLoadError(false)
        } catch {
            if (!signal.aborted) setLoadError(true)
        } finally {
            if (!signal.aborted) setLoading(false)
        }
    }, { key: attempt, fallbackMs: 4000 })

    const pendingCount = bookings.filter(booking => booking.bookingStatus === "requested").length

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        }).replace(',', '');
    };

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = {
            confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
            completed: "bg-teal-50 text-teal-700 border-teal-200",
            requested: "bg-amber-50 text-amber-700 border-amber-200",
            awaiting_payment: "bg-blue-50 text-blue-700 border-blue-200",
            cancelled: "bg-rose-50 text-rose-700 border-rose-200",
            rejected: "bg-red-50 text-red-700 border-red-200",
            expired: "bg-gray-50 text-gray-700 border-gray-200",
        };
        return colors[status] || "bg-gray-50 text-gray-700 border-gray-200";
    };


    const getVehicleIcon = (vehicleType?: string) => {
        switch (vehicleType?.toLowerCase()) {
            case 'bike':
                return <Bike className="w-4 h-4 text-gray-400" />;
            case 'auto':
                return <Car className="w-4 h-4 text-gray-400" />; // You can add Auto icon if available
            case 'truck':
                return <Truck className="w-4 h-4 text-gray-400" />;
            case 'loading':
            case 'car':
            default:
                return <Car className="w-4 h-4 text-gray-400" />;
        }
    };


    const filterBookings = selectStatus === "All"
        ? bookings
        : bookings.filter(b => b.bookingStatus === selectStatus.toLowerCase());

    return (
        <div className='min-h-screen bg-gray-50'>

            <div className='bg-white border-b border-gray-200'>
                <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'>
                    <div className='max-w-3xl mx-auto py-6'>
                        <div className='flex items-center gap-3'>
                            <div className='bg-blue-100 p-2 rounded-lg'>
                                <Car className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                                <h1 className='text-2xl font-semibold text-gray-900'>Partner Bookings</h1>
                                {!loading && !loadError && <p className='text-gray-500 text-sm mt-1'> {bookings.length} {bookings.length === 1 ? 'ride' : 'rides'} assigned to you</p>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6'>
                <div className='max-w-3xl mx-auto'>

                    <div className="mb-4"><PartnerAvailability /></div>
                    <Link href="/partner/pending-requests"
                        className="mb-6 flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                        <span aria-live="polite">{pendingCount ? `${pendingCount} pending ride ${pendingCount === 1 ? "request" : "requests"}` : "View ride requests"}</span>
                        <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {loadError && (
                        <div role="alert" className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-white px-4 py-3 text-sm text-red-700">
                            Could not load your bookings.
                            <button type="button" onClick={() => setAttempt(value => value + 1)} className="font-semibold underline">Retry</button>
                        </div>
                    )}
                    <div className='flex justify-between items-center mb-6'>
                        <div className='text-sm text-gray-500'>
                            {!loading && !loadError && `Showing ${filterBookings.length} bookings`}
                        </div>
                        <select
                            aria-label="Filter bookings by status"
                            value={selectStatus}
                            onChange={(e) => setSelectStatus(e.target.value)}
                            className='bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500'
                        >
                            <option>All</option>
                            <option>requested</option>
                            <option>awaiting_payment</option>
                            <option>confirmed</option>
                            <option>started</option>
                            <option>completed</option>
                            <option>cancelled</option>
                            <option>rejected</option>
                            <option>expired</option>

                        </select>
                    </div>

                    {loading && (
                        <div className='flex justify-center py-16'>
                            <Loader2 className='animate-spin w-8 h-8 text-black' />
                        </div>
                    )}

                    {!loading && !loadError && filterBookings.length === 0 && (
                        <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                            <Car className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                            <h2 className='text-lg font-medium text-gray-900'>{bookings.length ? "No bookings match this filter" : "No bookings yet"}</h2>
                            {!bookings.length && <p className='text-gray-500 text-sm mt-1'>Ride requests from nearby pickups will appear here as customers send them.</p>}
                        </div>
                    )}

                    {!loading && filterBookings.length > 0 && (
                        <div className='space-y-4'>
                            {filterBookings.map((b, i) => (
                                <motion.div
                                    key={b._id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.05 }}
                                >
                                    <div className='bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all overflow-hidden'>
                                        <div className='flex items-center gap-3 p-4 bg-linear-to-r from-blue-50 to-indigo-50 border-b border-gray-20'>
                                            <div className='w-12 h-12 rounded-full overflow-hidden bg-blue-200 flex-shrink-0 border-2 border-white shadow-sm flex items-center justify-center'>
                                                <User className="w-6 h-6 text-blue-600" />
                                            </div>
                                            <div className='flex-1'>
                                                <div className='flex items-center justify-between'>
                                                    <h3 className='font-semibold text-gray-900'>{b.user?.name?.toUpperCase() || "Customer"}</h3>
                                                    <span
                                                        className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(b.bookingStatus)}`}
                                                    >
                                                        {b.bookingStatus || "-"}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 mt-1 text-xs text-gray-600">
                                                    <Phone className="w-3 h-3" />
                                                    <span>{b.userMobileNumber}</span>
                                                </div>

                                            </div>
                                        </div>

                                        <div className='px-4 pt-3'>
                                            <div className='bg-gray-50 rounded-lg p-2 flex items-center gap-2'>
                                                {getVehicleIcon(b.vehicle?.type)}
                                                <div className='text-xs text-gray-600'>
                                                    {b.vehicle ? [b.vehicle.vehicleModel, b.vehicle.number].filter(Boolean).join(" · ") : "Vehicle unavailable"}
                                                </div>

                                            </div>
                                        </div>

                                        <div className='p-4 space-y-3'>
                                            <div className='flex items-start gap-3'>
                                                <div className='flex-shrink-0 w-6 h-6 bg-green-100 rounded-full flex items-center justify-center'>
                                                    <MapPin className="w-3 h-3 text-green-600" />
                                                </div>
                                                <div className='flex-1'>
                                                    <span className="text-xs font-medium text-green-600 uppercase tracking-wider">PICK UP</span>
                                                    <p className='text-sm text-gray-700 mt-0.5 leading-relaxed'>
                                                        {b.pickUpAddress}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className='flex items-start gap-3'>
                                                <div className='flex-shrink-0 w-6 h-6 bg-red-100 rounded-full flex items-center justify-center'>
                                                    <MapPin className="w-3 h-3 text-red-600" />
                                                </div>
                                                <div className='flex-1'>
                                                    <span className="text-xs font-medium text-red-600 uppercase tracking-wider">DROP</span>
                                                    <p className='text-sm text-gray-700 mt-0.5 leading-relaxed'>
                                                        {b.dropAddress}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className='flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-200'>
                                            {b.createdAt && <div className='flex items-center gap-2 text-sm text-gray-600'>
                                                <Calendar className="w-4 h-4 text-gray-400" />
                                                <span>{formatDate(b.createdAt)}</span>
                                            </div>}
                                            <div className="flex items-center gap-1 font-semibold text-gray-900">
                                                <IndianRupee className="w-4 h-4" />
                                                <span>{b.fare}</span>
                                            </div>
                                        </div>

                                        <div className='flex items-center justify-between px-4 py-3 border-t border-gray-200'>
                                            <div className='flex items-center gap-2'>
                                                <span className='text-xs text-gray-500'>Payment:</span>
                                                <span className={`text-xs px-2 py-1 rounded-full ${b.paymentStatus === 'paid'
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-yellow-100 text-yellow-700'
                                                    }`}>{b.paymentStatus}</span>

                                            </div>
                                        {b.bookingStatus === "requested" && (
                                            <Link href="/partner/pending-requests" className="px-2 text-sm font-semibold text-blue-700 hover:underline">
                                                Review ride request
                                            </Link>
                                        )}
                                        {(b.bookingStatus === "completed" || b.bookingStatus === "confirmed" || b.bookingStatus === "started") && (
                                            <div className='flex items-center gap-2'>
                                                <button
                                            onClick={()=>router.push("/partner/active-ride")}
                                                    className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-4 py-1.5 rounded-lg transition-colors"
                                                >
                                                    <span>Details</span>
                                                    <ChevronRightIcon className="w-4 h-4"/>
                                                </button>
                                            </div>

                                        )}
                                        </div>


                                    </div>

                                </motion.div>
                            ))}
                        </div>
                    )}

                </div>
            </div>
        </div>
    )
}

export default PartnerBookingsPage
