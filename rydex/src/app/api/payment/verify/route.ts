import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import razorpay from "@/lib/razorpay";
import Booking from "@/models/booking.model";

export async function POST(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.id) return Response.json({ success: false, message: "Sign in to verify payment." }, { status: 401 });
        const { bookingId, razorpay_payment_id: paymentId, razorpay_signature: signature, razorpay_order_id: presentedOrderId } =
            await request.json().catch(() => null) ?? {};
        if (!mongoose.isObjectIdOrHexString(bookingId) || typeof paymentId !== "string" || !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
            typeof presentedOrderId !== "string" || !/^order_[A-Za-z0-9]+$/.test(presentedOrderId) ||
            typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) {
            return Response.json({ success: false, message: "Invalid payment response." }, { status: 400 });
        }
        await connectDb();
        const ownRide = { _id: bookingId, user: session.user.id };
        const booking = await Booking.findOne(ownRide);
        if (!booking) return Response.json({ success: false, message: "Booking not found." }, { status: 404 });
        const amount = Math.round(booking.fare * 100);
        if (!booking.razorpayOrderId && booking.bookingStatus !== "awaiting_payment") {
            return Response.json({ success: false, message: "This ride is no longer awaiting payment." }, { status: 409 });
        }
        const order = booking.razorpayOrderId ? null : await razorpay.orders.fetch(presentedOrderId);
        const orderId = booking.razorpayOrderId ?? (order?.receipt === String(booking._id) && Number(order.amount) === amount &&
            order.currency === "INR" ? order.id : null);
        const secret = process.env.RAZORPAY_KEY_SECRET;
        if (!secret || !orderId || orderId !== presentedOrderId) {
            return Response.json({ success: false, message: "The payment order does not match this ride." }, { status: 400 });
        }
        const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest();
        if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) {
            return Response.json({ success: false, message: "Payment signature could not be verified." }, { status: 400 });
        }
        if (booking.paymentStatus === "paid" && booking.razorpayPaymentId === paymentId) {
            return Response.json({ success: true });
        }
        const payment = await razorpay.payments.fetch(paymentId);
        if (payment.status !== "captured" || payment.order_id !== orderId || Number(payment.amount) !== amount || payment.currency !== "INR") {
            return Response.json({ success: false, message: "Razorpay has not confirmed this payment." }, { status: 409 });
        }
        const commission = Math.round(amount * 0.1);
        const result = await Booking.updateOne({
            ...ownRide, bookingStatus: "awaiting_payment", paymentStatus: "pending",
            razorpayOrderId: booking.razorpayOrderId ?? null,
        }, { $set: {
            adminCommission: commission / 100, partnerAmount: (amount - commission) / 100,
            razorpayOrderId: orderId, razorpayPaymentId: paymentId, paymentStatus: "paid", bookingStatus: "confirmed",
        } });
        if (result.matchedCount || await Booking.exists({ ...ownRide, paymentStatus: "paid", razorpayPaymentId: paymentId })) {
            return Response.json({ success: true });
        }
        return Response.json({ success: false, message: "Could not apply payment to this ride. Check its current status." }, { status: 409 });
    } catch {
        return Response.json({ success: false, message: "Could not verify online payment. Try again." }, { status: 502 });
    }
}
