import { createHmac } from "node:crypto";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";

export async function GET() {
    const session = await auth();
    if (!session?.user?.id) return new Response(null, { status: 401 });
    const secret = process.env.SOCKET_AUTH_SECRET;
    if (!secret || secret.length < 32) return new Response(null, { status: 503 });
    await connectDb();
    const user = await User.findById(session.user.id).select("_id");
    if (!user) return new Response(null, { status: 401 });
    const body = Buffer.from(JSON.stringify({ sub: String(user._id), expires: Date.now() + 90_000 })).toString("base64url");
    const signature = createHmac("sha256", secret).update(body).digest("base64url");
    return Response.json({ token: `${body}.${signature}` }, { headers: { "Cache-Control": "no-store" } });
}
