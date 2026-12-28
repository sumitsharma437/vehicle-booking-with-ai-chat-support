import axios from "axios";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req:NextRequest) {
    try {
        const configuredUrl = process.env.GEMINI_API_URL;
        const geminiUrl = configuredUrl ? new URL(configuredUrl) : null;
        const key = process.env.GEMINI_API_KEY || geminiUrl?.searchParams.get("key");
        if (geminiUrl?.origin !== "https://generativelanguage.googleapis.com" || !key) {
            return NextResponse.json({ message: "AI suggestions are unavailable" }, { status: 503 });
        }
        geminiUrl.searchParams.delete("key");
        const {lastMessage,role}=await req.json()
    
        const prompt=`You are an AI reply suggestion system for a vehicle booking chat app.

Generate short, smart, human-like quick reply suggestions based on:
- ROLE (DRIVER or USER)
- RECENT_MESSAGE

Rules:
- Return exactly 3 suggestions
- Keep replies short (3–12 words)
- Match the conversation context and tone
- Driver replies should sound professional and helpful
- User replies should sound natural and realistic
- Avoid repetition
- Return ONLY valid JSON

Output format:
{
  "suggestions": [
    "Reply 1",
    "Reply 2",
    "Reply 3"
  ]
}

Input:
ROLE:${role}
RECENT_MESSAGE: ${lastMessage}`

        const response=await axios.post(geminiUrl.toString(),{
    "contents": [
      {
        "parts": [
          {
            "text": `${prompt}`
          }
        ]
      }
    ]
        }, { headers: { "x-goog-api-key": key }, timeout: 10000, maxRedirects: 0 })

  const suggestions=response.data.candidates[0].content.parts[0].text

   return NextResponse.json(
            suggestions,
            {status:200}
        )
       
    } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        console.error("AI suggestions request failed", status ?? "");
        return NextResponse.json({ message: "Could not generate AI suggestions" }, { status: 502 });
    }
}
