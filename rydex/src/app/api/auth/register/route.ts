import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import { sendMail } from "@/lib/sendMail";
import User from "@/models/user.model";

export async function POST(request: Request) {
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = body?.password;
    if (!name || !/^[^\s@]+@[^\s@]+$/.test(email)) {
        return NextResponse.json({ message: "Name and a valid email are required." }, { status: 400 });
    }
    if (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password) > 72) {
        return NextResponse.json({ message: "Password must be at least 6 characters and at most 72 bytes." }, { status: 400 });
    }

    try {
        await connectDb();
        const otp = randomInt(100000, 1000000).toString();
        const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
        const hashedPassword = await bcrypt.hash(password, 10);
        await User.findOneAndUpdate(
            { email, isEmailVerified: { $ne: true } },
            { $set: { name, password: hashedPassword, otp, otpExpiresAt } },
            { upsert: true, setDefaultsOnInsert: true },
        );
        await sendMail(
            email,
            "Your OTP for Email Verification",
            `<h2>Your Email Verification OTP is <strong>${otp}</strong></h2>`,
        );
        return NextResponse.json({ message: "Verification code sent." }, { status: 201 });
    } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 11000) {
            return NextResponse.json({ message: "Email already exists." }, { status: 400 });
        }
        return NextResponse.json({ message: "Could not send the verification code." }, { status: 500 });
    }
}
