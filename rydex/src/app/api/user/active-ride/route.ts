import { auth } from "@/auth"
import connectDb from "@/lib/db"
import Booking from "@/models/booking.model"
import User from "@/models/user.model"
import Vehicle from "@/models/vehicle.model"
import { NextRequest, NextResponse } from "next/server"
import mongoose from "mongoose"

export async function POST(req:NextRequest) {
    try {
        const session = await auth()
        if (!session?.user?.id || !session.user.email) {
            return NextResponse.json({ message: "Sign in to view this ride." }, { status: 401 })
        }
        const { bookingId } = await req.json().catch(() => null) ?? {}
        if (!mongoose.isObjectIdOrHexString(bookingId)) {
            return NextResponse.json({ message: "Invalid ride ID." }, { status: 400 })
        }
        await connectDb()
        if (!await User.exists({ _id: session.user.id, email: session.user.email })) {
            return NextResponse.json({ message: "Sign in to view this ride." }, { status: 401 })
        }
        const booking = await Booking.findOne({ _id: bookingId, user: session.user.id })
            .select("-razorpayOrderRequestId -pickUpOtpAttempts -dropOtpAttempts")
            .populate("user driver", "name")
            .populate({ path: "vehicle", model: Vehicle, select: "type vehicleModel number" })
        if (!booking) return NextResponse.json({ message: "Ride not found." }, { status: 404 })
        const details = booking.toObject()
        if (!details.pickUpOtpExpires || details.pickUpOtpExpires.getTime() <= Date.now()) delete details.pickUpOtp
        if (!details.dropOtpExpires || details.dropOtpExpires.getTime() <= Date.now()) delete details.dropOtp
        return NextResponse.json(details, { headers: { "Cache-Control": "no-store" } })
    } catch {
        return NextResponse.json({ message: "Could not load the ride." }, { status: 500 })
    }
}
