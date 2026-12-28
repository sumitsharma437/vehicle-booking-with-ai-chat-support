import { auth } from "@/auth";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import mongoose from "mongoose";

export async function rideChatAccess(bookingId: unknown) {
    const session = await auth();
    if (!session?.user?.id) return { response: Response.json({ message: "Sign in to open ride chat." }, { status: 401 }) };
    if (typeof bookingId !== "string" || !mongoose.isObjectIdOrHexString(bookingId)) {
        return { response: Response.json({ message: "Invalid ride." }, { status: 400 }) };
    }
    await connectDb();
    const booking = await Booking.findOne({
        _id: bookingId, $or: [{ user: session.user.id }, { driver: session.user.id }],
    }).select("user driver bookingStatus");
    if (!booking) return { response: Response.json({ message: "Ride not found." }, { status: 404 }) };
    return {
        bookingId,
        sender: String(booking.user) === session.user.id ? "user" as const : "driver" as const,
        active: booking.bookingStatus === "confirmed" || booking.bookingStatus === "started",
    };
}
