import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { geoPoint } from "@/lib/geoapify";
import { getDrivingRoute } from "@/lib/drivingRoute";
import { nearbyPartners } from "@/lib/nearbyPartners";
import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        await connectDb()
        const session = await auth()
        if (!session?.user?.id) {
            return NextResponse.json(
                { message: "unauthorize" },
                { status: 400 }
            )
        }

        const {
            driverId,
            vehicleId,
            pickUpAddress,
            dropAddress,
            pickUpLocation,
            dropLocation,
            mobileNumber,
        } = await req.json().catch(() => null) ?? {}


        const pickup = geoPoint(pickUpLocation?.coordinates?.[1], pickUpLocation?.coordinates?.[0])
        const drop = geoPoint(dropLocation?.coordinates?.[1], dropLocation?.coordinates?.[0])
        if (!mongoose.isObjectIdOrHexString(driverId) || !mongoose.isObjectIdOrHexString(vehicleId) || !pickup || !drop ||
            typeof pickUpAddress !== "string" || !pickUpAddress.trim() || typeof dropAddress !== "string" || !dropAddress.trim() ||
            typeof mobileNumber !== "string" || !/^\d{10}$/.test(mobileNumber)) {
            return NextResponse.json(
                { message: "missing required details" },
                { status: 400 }
            )
        }
        const user = await User.findById(session.user.id).select("_id")
        if (!user) return NextResponse.json({ message: "Account not found." }, { status: 401 })

        const existing = await Booking.findOne({
            user: user._id,
            bookingStatus: {
                $in: ["requested", "awaiting_payment", "confirmed", "started"]
            }
        })

        if (existing) {
            return NextResponse.json(
                existing
            )
        }

        const [driver, vehicle] = await Promise.all([
            User.findOne({ _id: driverId, ...nearbyPartners(pickup) }).select("mobileNumber"),
            Vehicle.findOne({ _id: vehicleId, owner: driverId, status: "approved", isActive: true }).select("baseFare pricePerKM"),
        ])
        if (!driver?.mobileNumber || !vehicle || typeof vehicle.baseFare !== "number" || typeof vehicle.pricePerKM !== "number") {
            return NextResponse.json({ message: "This vehicle is no longer available. Try another ride." }, { status: 409 })
        }
        const route = await getDrivingRoute(pickup, drop, req.signal).catch(() => null)
        if (!route) return NextResponse.json({ message: "The route could not be priced. Try again." }, { status: 503 })
        const fare = Math.round(vehicle.baseFare + vehicle.pricePerKM * Number(route.distanceKm.toFixed(2)))
        if (!Number.isFinite(fare) || fare < 0) {
            return NextResponse.json({ message: "This vehicle’s pricing is unavailable." }, { status: 409 })
        }
        const booking = await Booking.create({
            user:  user._id,
            driver: driver._id,
            vehicle: vehicleId,
            pickUpAddress: pickUpAddress.trim(),
            dropAddress: dropAddress.trim(),
            pickUpLocation: { type: "Point", coordinates: [pickup[1], pickup[0]] },
            dropLocation: { type: "Point", coordinates: [drop[1], drop[0]] },

            fare,

            userMobileNumber: mobileNumber,
            driverMobileNumber: driver.mobileNumber,

            bookingStatus: "requested"
        })

 return NextResponse.json(
                booking,{status:200}
            )


    } catch {
 return NextResponse.json(
               {message:"Could not request this ride."},
               {status:500}
            )
    }
}
