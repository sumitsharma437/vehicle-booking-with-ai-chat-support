import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import mongoose from "mongoose";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const session = await auth();
        const { id } = await context.params;
        if (!session?.user?.id) return Response.json({ message: "Sign in first." }, { status: 401 });
        if (!mongoose.isObjectIdOrHexString(id)) return Response.json({ message: "Invalid ride ID." }, { status: 400 });
        await connectDb();
        const ownRide = { _id: id, user: session.user.id };
        const result = await Booking.updateOne({
            ...ownRide,
            bookingStatus: "awaiting_payment",
            paymentStatus: "pending",
            razorpayOrderId: null,
            razorpayOrderRequestedAt: null,
            $or: [{ paymentDeadline: { $gt: new Date() } }, { paymentDeadline: null }],
        }, { $set: { bookingStatus: "confirmed", paymentStatus: "cash" } });
        if (result.matchedCount || await Booking.exists({ ...ownRide, bookingStatus: "confirmed", paymentStatus: "cash" })) {
            return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
        }
        return Response.json({ message: "Cash confirmation is unavailable for this ride. If you started online checkout, continue there." }, { status: 409 });
    } catch {
        return Response.json({ message: "Could not confirm the cash ride." }, { status: 500 });
    }
}
