import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import Vehicle from "@/models/vehicle.model";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ message: "Sign in to view your bookings." }, { status: 401 });
        }
        await connectDb();
        if (!await User.exists({ _id: session.user.id, role: "partner" })) {
            return NextResponse.json({ message: "A partner account is required." }, { status: 403 });
        }

        const bookings = await Booking.find({ driver: session.user.id })
            .select("user vehicle pickUpAddress dropAddress fare userMobileNumber bookingStatus paymentStatus createdAt")
            .populate({ path: "user", model: User, select: "name" })
            .populate({ path: "vehicle", model: Vehicle, select: "type vehicleModel number" })
            .sort({ createdAt: -1 })
            .lean();
        return NextResponse.json(bookings, { headers: { "Cache-Control": "no-store" } });
    } catch {
        return NextResponse.json({ message: "Could not load your bookings." }, { status: 500 });
    }
}
