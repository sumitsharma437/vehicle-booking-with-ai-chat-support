import { auth } from "@/auth";
import connectDb from "@/lib/db";
import { createZegoRoomToken } from "@/lib/zego";
import User from "@/models/user.model";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id || !session.user.email) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "admin" && session.user.role !== "partner") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const roomId = body?.roomId;
    if (typeof roomId !== "string" || !/^kyc-[a-f0-9]{24}-\d{13}$/.test(roomId)) {
      return NextResponse.json({ message: "Invalid video KYC room" }, { status: 400 });
    }

    const appId = Number(process.env.ZEGO_APP_ID);
    const secret = process.env.ZEGO_SERVER_SECRET;
    if (!Number.isSafeInteger(appId) || appId <= 0 || !secret || Buffer.byteLength(secret) !== 32) {
      return NextResponse.json({ message: "Video KYC is unavailable" }, { status: 503 });
    }

    await connectDb();
    const currentUser = await User.findOne({ email: session.user.email }).select("name email role");
    if (!currentUser || currentUser.role !== session.user.role) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }
    const partner = await User.findOne({
      role: "partner",
      videoKycRoomId: roomId,
      videoKycStatus: "in_progress",
      ...(currentUser.role === "partner" ? { _id: currentUser._id } : {}),
    }).select("_id");
    if (!partner) {
      return NextResponse.json({ message: "Video KYC room unavailable" }, { status: 404 });
    }

    const userId = currentUser._id.toString();
    return NextResponse.json({
      appId,
      token: createZegoRoomToken(appId, secret, userId, roomId),
      userId,
      displayName: currentUser.role === "admin" ? "Admin" : `${currentUser.name} (${currentUser.email})`,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Could not start the video KYC call" }, { status: 500 });
  }
}
