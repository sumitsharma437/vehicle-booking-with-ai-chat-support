import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";
import mongoose from "mongoose";

export async function GET(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) return Response.json({ message: "Sign in to view your booking." }, { status: 401 });
        const bookingId = new URL(request.url).searchParams.get("bookingId");
        if (bookingId && !mongoose.isObjectIdOrHexString(bookingId)) {
            return Response.json({ message: "Invalid booking ID." }, { status: 400 });
        }
        await connectDb();
        if (!await User.exists({ _id: session.user.id })) {
            return Response.json({ message: "Account not found." }, { status: 401 });
        }
        const owner = { user: session.user.id };
        let booking = await Booking.findOne({
            ...owner,
            ...(bookingId ? { _id: bookingId } : {
                bookingStatus: { $in: ["requested", "awaiting_payment", "confirmed", "started"] },
            }),
        }).select("_id bookingStatus paymentDeadline fare").sort({ createdAt: -1 });
        if (booking?.bookingStatus === "awaiting_payment" && booking.paymentDeadline?.getTime() <= Date.now()) {
            await Booking.updateOne({ ...owner, _id: booking._id, bookingStatus: "awaiting_payment" }, {
                $set: { bookingStatus: "expired" },
            });
            booking = await Booking.findOne({ ...owner, _id: booking._id }).select("_id bookingStatus fare");
        }
        return Response.json({ booking: booking ?? "idle" }, { headers: { "Cache-Control": "no-store" } });
    } catch {
        return Response.json({ message: "Could not load your booking." }, { status: 500 });
    }
}
