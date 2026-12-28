import { randomInt } from "node:crypto";
import { after } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import Booking from "@/models/booking.model";
import User from "@/models/user.model";

const stages = {
    pickup: { status: "confirmed", code: "pickUpOtp", expiry: "pickUpOtpExpires", attempts: "pickUpOtpAttempts", label: "Pickup" },
    drop: { status: "started", code: "dropOtp", expiry: "dropOtpExpires", attempts: "dropOtpAttempts", label: "Drop-off" },
} as const;

export async function rideCode(request: Request, stage: keyof typeof stages, action: "send" | "verify") {
    try {
        const session = await auth();
        if (session?.user?.role !== "partner" || !session.user.id) {
            return Response.json({ message: "Only the assigned driver can manage ride codes." }, { status: 403 });
        }
        const { bookingId, otp } = await request.json().catch(() => null) ?? {};
        if (!mongoose.isObjectIdOrHexString(bookingId) || (action === "verify" && (typeof otp !== "string" || !/^\d{4}$/.test(otp)))) {
            return Response.json({ message: "Enter a valid ride and four-digit code." }, { status: 400 });
        }
        await connectDb();
        if (!await User.exists({ _id: session.user.id, role: "partner" })) {
            return Response.json({ message: "Driver account unavailable." }, { status: 403 });
        }
        const { status, code, expiry, attempts, label } = stages[stage];
        const criteria = { _id: bookingId, driver: session.user.id, bookingStatus: status };
        const booking = await Booking.findOne(criteria);
        if (!booking) return Response.json({ message: "This ride is not ready for that step." }, { status: 409 });
        const now = new Date();

        if (action === "send") {
            const resendBefore = new Date(now.getTime() + 4 * 60_000);
            const currentExpiry = booking.get(expiry) as Date | undefined;
            if (currentExpiry && currentExpiry > resendBefore) {
                return Response.json({ message: `${label} code is ready in the rider’s app.` });
            }
            const value = String(randomInt(1000, 10000));
            const result = await Booking.updateOne({
                ...criteria, $or: [{ [expiry]: null }, { [expiry]: { $lte: resendBefore } }],
            }, { $set: { [code]: value, [expiry]: new Date(now.getTime() + 5 * 60_000), [attempts]: 0 } });
            if (!result.matchedCount) return Response.json({ message: "The ride changed. Ask the rider to check their app." }, { status: 409 });
            const rider = await User.findById(booking.user).select("email");
            if (rider?.email) {
                after(async () => {
                    try {
                        await sendMail(rider.email, `Your ${label.toLowerCase()} code – MOVEXA`,
                            `<p>Your ${label.toLowerCase()} code is <strong>${value}</strong>. It expires in five minutes.</p>`);
                    } catch {
                        console.error("Ride code email could not be delivered.");
                    }
                });
            }
            return Response.json({ message: `${label} code is ready in the rider’s app.` });
        }

        const available = {
            ...criteria, [expiry]: { $gt: now },
            $or: [{ [attempts]: { $exists: false } }, { [attempts]: { $lt: 5 } }],
        };
        const commission = Math.round(booking.fare * 10) / 100;
        const nextStatus = stage === "pickup" ? { bookingStatus: "started" } : {
            bookingStatus: "completed",
            ...(booking.paymentStatus === "cash" ? {
                paymentStatus: "paid", adminCommission: commission, partnerAmount: booking.fare - commission,
            } : {}),
        };
        const result = await Booking.updateOne({ ...available, [code]: otp }, {
            $set: nextStatus,
            $unset: { [code]: "", [expiry]: "", [attempts]: "" },
        });
        if (!result.matchedCount) {
            await Booking.updateOne({ ...available, [code]: { $ne: otp } }, { $inc: { [attempts]: 1 } });
            return Response.json({ message: "The code is incorrect, expired, or locked. Request a new code if needed." }, { status: 400 });
        }
        return Response.json({ message: `${label} code verified.` });
    } catch {
        return Response.json({ message: "Could not update the ride code. Try again." }, { status: 500 });
    }
}
