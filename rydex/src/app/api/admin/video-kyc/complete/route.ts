import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";

export async function POST(request: Request) {
    try {
        const session = await auth();
        if (!session?.user?.email || session.user.role !== "admin") {
            return Response.json({ message: "Admin access is required." }, { status: 403 });
        }

        const { roomId, action, reason } = await request.json().catch(() => null) ?? {};
        if (typeof roomId !== "string" || !/^kyc-[a-f0-9]{24}-\d{13}$/.test(roomId)) {
            return Response.json({ message: "A valid Video KYC room is required." }, { status: 400 });
        }
        if (action !== "approved" && action !== "rejected") {
            return Response.json({ message: "Invalid KYC decision." }, { status: 400 });
        }
        const rejectionReason = typeof reason === "string" ? reason.trim() : "";
        if (action === "rejected" && !rejectionReason) {
            return Response.json({ message: "Enter a reason for rejecting Video KYC." }, { status: 400 });
        }

        await connectDb();
        const room = { videoKycRoomId: roomId, role: "partner", partnerStatus: "approved" };
        const decision = action === "approved"
            ? {
                $set: { videoKycStatus: action },
                $unset: { videoKycRejectionReason: "" },
                $max: { partnerOnBoardingSteps: 5 },
            }
            : { $set: { videoKycStatus: action, videoKycRejectionReason: rejectionReason } };
        const partner = await User.findOneAndUpdate(
            { ...room, videoKycStatus: "in_progress" },
            decision,
            { returnDocument: "after" },
        ).select("_id");
        if (partner || await User.exists({ ...room, videoKycStatus: action })) {
            return Response.json({ status: action });
        }
        return Response.json({ message: "This KYC room is no longer awaiting a decision." }, { status: 409 });
    } catch {
        return Response.json({ message: "Could not save the Video KYC decision. Try again." }, { status: 500 });
    }
}
