import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import razorpay from "@/lib/razorpay";
import Booking from "@/models/booking.model";

export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user?.id) return Response.json({ message: "Sign in to pay for this ride." }, { status: 401 });
    const { bookingId } = await request.json().catch(() => null) ?? {};
    if (!mongoose.isObjectIdOrHexString(bookingId)) {
        return Response.json({ message: "Invalid booking ID." }, { status: 400 });
    }
    const pending = {
        _id: bookingId,
        user: session.user.id,
        bookingStatus: "awaiting_payment",
        paymentStatus: "pending",
        $or: [{ paymentDeadline: { $gt: new Date() } }, { paymentDeadline: null }],
    };
    const requestId = randomUUID();
    let reserved = false;
    try {
        await connectDb();
        const booking = await Booking.findOne(pending).select("fare razorpayOrderId");
        if (!booking) return Response.json({ message: "This ride is no longer awaiting payment." }, { status: 409 });
        const amount = Math.round(booking.fare * 100);
        if (booking.razorpayOrderId) return Response.json({ orderId: booking.razorpayOrderId, amount });
        const reservation = await Booking.updateOne({
            ...pending,
            razorpayOrderId: null,
            $and: [{ $or: [
                { razorpayOrderRequestedAt: null },
                { razorpayOrderRequestedAt: { $lt: new Date(Date.now() - 45_000) } },
            ] }],
        }, { $set: { razorpayOrderRequestId: requestId, razorpayOrderRequestedAt: new Date() } });
        if (!reservation.matchedCount) {
            return Response.json({ message: "Checkout is already being prepared. Try again." }, { status: 409 });
        }
        reserved = true;
        const order = await razorpay.orders.create({ amount, currency: "INR", receipt: String(booking._id) });
        const result = await Booking.updateOne({
            _id: bookingId, user: session.user.id, razorpayOrderRequestId: requestId,
            bookingStatus: "awaiting_payment", paymentStatus: "pending",
        }, {
            $set: { razorpayOrderId: order.id },
            $unset: { razorpayOrderRequestId: "", razorpayOrderRequestedAt: "" },
        });
        if (!result.matchedCount) return Response.json({ message: "This ride is no longer awaiting payment." }, { status: 409 });
        reserved = false;
        return Response.json({ orderId: order.id, amount });
    } catch {
        return Response.json({ message: "Could not open online checkout. Try again." }, { status: 502 });
    } finally {
        if (reserved) {
            await Booking.updateOne({ _id: bookingId, razorpayOrderRequestId: requestId }, {
                $unset: { razorpayOrderRequestId: "", razorpayOrderRequestedAt: "" },
            }).catch(() => undefined);
        }
    }
}
