import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import mongoose from "mongoose";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
    try {
        const session = await auth();
        if (session?.user?.role !== "admin") {
            return Response.json({ message: "Admin access is required." }, { status: 403 });
        }
        const { id } = await context.params;
        if (!mongoose.isObjectIdOrHexString(id)) {
            return Response.json({ message: "Invalid partner ID." }, { status: 400 });
        }
        await connectDb();
        const roomId = `kyc-${id}-${Date.now()}`;
        const partner = { _id: id, role: "partner", partnerStatus: "approved" };
        const started = await User.findOneAndUpdate(
            { ...partner, videoKycStatus: "pending" },
            { $set: { videoKycRoomId: roomId, videoKycStatus: "in_progress" } },
            { returnDocument: "after" },
        ).select("videoKycRoomId");
        const activeRoom = started ?? await User.findOne({ ...partner, videoKycStatus: "in_progress" }).select("videoKycRoomId");
        if (!activeRoom?.videoKycRoomId) {
            return Response.json({ message: "This partner is not waiting for Video KYC." }, { status: 409 });
        }
        return Response.json({ roomId: activeRoom.videoKycRoomId }, { headers: { "Cache-Control": "no-store" } });
    } catch {
        return Response.json({ message: "Could not start Video KYC." }, { status: 500 });
    }
}
