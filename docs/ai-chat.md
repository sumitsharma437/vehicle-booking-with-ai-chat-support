# AI reply suggestions

Movexa's AI chat feature is a quick-reply assistant inside rider–driver chat. Pressing the sparkle button sends the latest displayed message and the current participant role to the Next.js suggestion route. The server asks Gemini for three short responses. The user picks a draft, can change it, and sends it using the ordinary chat control.

![Movexa ride chat component with three sample reply suggestions](assets/ride-chat-fixture.webp)

The screenshot shows the actual chat component with synthetic messages and example provider responses.

## Provider setup

Set `GEMINI_API_KEY` on the web server. Set `GEMINI_API_URL` to the `generateContent` endpoint for a model enabled on your account. The [Gemini Developer API reference](https://ai.google.dev/api/generate-content) has the endpoint format. The server passes the key in the `x-goog-api-key` header and removes a legacy `key` query parameter before making the outbound request.

```mermaid
sequenceDiagram
    participant User as Ride participant
    participant Web as Next.js suggestion route
    participant AI as Google Gemini
    User->>Web: Request drafts with the recent message and role
    Web->>AI: Prompt using server-side key
    AI-->>Web: Candidate response text
    Web-->>User: Reply options
    User->>User: Choose and edit a draft
    User->>Web: Send through the ride chat API
```

## Current safeguards and limits

- The Next.js proxy requires a session before reaching chat APIs. The message read and send routes also enforce booking membership. Sending is limited to active rides and messages of up to 500 characters.
- The suggestion route restricts the outbound origin to `generativelanguage.googleapis.com`, disables redirects and sets a 10-second timeout. Its request body uses client-supplied context. Per-ride authorization, quota controls and stricter structured output validation for this endpoint are roadmap items.
- The suggestion prompt sends one user-visible chat message and a role to Gemini. Treat chat text as potentially sensitive and avoid including personal data in sample conversations or screenshots.
- The ordinary message composer is available without Gemini. CI exercises the provider request/response contract with local fixtures.
