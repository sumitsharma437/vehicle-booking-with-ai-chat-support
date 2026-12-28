import connectDb from "@/lib/db";
import User from "@/models/user.model";

export async function POST(request: Request) {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const otp = body?.otp;
    if (!email || typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
        return Response.json({ message: "Email and a six-digit code are required." }, { status: 400 });
    }

    try {
        await connectDb();
        const user = await User.findOneAndUpdate(
            { email, otp, isEmailVerified: { $ne: true }, otpExpiresAt: { $gt: new Date() } },
            { $set: { isEmailVerified: true }, $unset: { otp: "", otpExpiresAt: "" } },
        ).select("_id");
        if (!user) {
            return Response.json({ message: "The verification code is invalid or expired." }, { status: 400 });
        }
        return Response.json({ message: "Email is verified." });
    } catch {
        return Response.json({ message: "Could not verify email." }, { status: 500 });
    }
}
