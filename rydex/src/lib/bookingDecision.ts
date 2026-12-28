import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import mongoose from "mongoose";

export async function respondToRideRequest(bookingId: string, action: "accept" | "reject") {
    try {
        const session = await auth();
        if (!session?.user?.id) return Response.json({ message: "Sign in first." }, { status: 401 });
        if (session.user.role !== "partner") return Response.json({ message: "Partner access is required." }, { status: 403 });
        if (!mongoose.isObjectIdOrHexString(bookingId)) {
            return Response.json({ message: "Invalid ride request." }, { status: 400 });
        }
        await connectDb();
        if (!await User.exists({ _id: session.user.id, role: "partner" })) {
            return Response.json({ message: "Partner access is required." }, { status: 403 });
        }
        const decision = action === "accept"
            ? { bookingStatus: "awaiting_payment", paymentDeadline: new Date(Date.now() + 5 * 60_000) }
            : { bookingStatus: "rejected" };
        const result = await Booking.updateOne({
            _id: bookingId, driver: session.user.id, bookingStatus: "requested",
        }, { $set: decision });
        if (!result.matchedCount) {
            return Response.json({ message: "This ride request is no longer available." }, { status: 409 });
        }
        return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
    } catch {
        return Response.json({ message: "Could not update the ride request." }, { status: 500 });
    }
}
