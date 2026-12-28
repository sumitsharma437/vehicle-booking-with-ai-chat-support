import { rideChatAccess } from "@/lib/rideChatAccess";
import ChatMessage from "@/models/chatMessage.model";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        const { bookingId, text } = await req.json().catch(() => null) ?? {}
        const content = typeof text === "string" ? text.trim() : ""
        if (!content || content.length > 500) {
            return NextResponse.json({ message: "Enter a message of up to 500 characters." }, { status: 400 })
        }
        const access = await rideChatAccess(bookingId)
        if (access.response) return access.response
        if (!access.active) return NextResponse.json({ message: "This ride chat is closed." }, { status: 409 })
        const msg = await ChatMessage.create({ bookingId: access.bookingId, sender: access.sender, text: content })
        return NextResponse.json(
            msg,
            {status:201}
        )
    } catch {
          return NextResponse.json(
            {message:"Could not send your message."},
            {status:500}
        )
    }
}
