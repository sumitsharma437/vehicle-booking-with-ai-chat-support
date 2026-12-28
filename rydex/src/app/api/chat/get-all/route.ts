import { rideChatAccess } from "@/lib/rideChatAccess";
import ChatMessage from "@/models/chatMessage.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        const { bookingId } = await req.json().catch(() => null) ?? {}
        const access = await rideChatAccess(bookingId)
        if (access.response) return access.response
        const msgs = await ChatMessage.find({ bookingId: access.bookingId }).sort({ createdAt: 1, _id: 1 })
        return NextResponse.json(
            msgs,
            { headers: { "Cache-Control": "no-store" } }
        )
    } catch {
          return NextResponse.json(
            {message:"Could not load ride messages."},
            {status:500}
        )
    }
}
