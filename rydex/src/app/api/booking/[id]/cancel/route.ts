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
        const result = await Booking.updateOne({ _id: id, user: session.user.id, bookingStatus: "requested" }, {
            $set: { bookingStatus: "cancelled" },
        });
        return result.matchedCount
            ? Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } })
            : Response.json({ message: "This request can no longer be cancelled here." }, { status: 409 });
    } catch {
        return Response.json({ message: "Could not cancel the request." }, { status: 500 });
    }
}
