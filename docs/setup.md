# Local setup and verification

Use Node.js 24 and npm. Install dependencies using `npm ci` in both `rydex/` and `socketServer/`. The root [quick start](../README.md#run-locally) has the commands.

Copy `rydex/.env.example` to `rydex/.env.local` and `socketServer/.env.example` to `socketServer/.env`. Keep the filled files local. Generate two independent secrets by running this command twice.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Use the first value for `AUTH_SECRET`. Use the second for `SOCKET_AUTH_SECRET` in both files. Restart the processes after editing variables.

## Configuration

| Feature | Environment variables | Notes |
| --- | --- | --- |
| Database | `MONGODB_URL` | Point both processes at the same database. For local development use a dedicated database, such as `movexa`. |
| Auth.js | `AUTH_SECRET` | Web server only. |
| Google sign-in | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Configure `http://localhost:3000/api/auth/callback/google` as a development redirect URI. Add the equivalent HTTPS callback for deployment. |
| Email verification and ride OTPs | `EMAIL`, `PASS` | The server uses Gmail SMTP. Configure a dedicated sender and supported app credentials. |
| Driver location and presence | `SOCKET_AUTH_SECRET`, `NEXT_PUBLIC_SOCKET_SERVER_URL`, `NEXT_BASE_URL`, `PORT` | `NEXT_BASE_URL` is the allowed web origin in the socket process. The browser uses `NEXT_PUBLIC_SOCKET_SERVER_URL` to connect. |
| Maps, geocoding and routes | `NEXT_PUBLIC_GEOAPIFY_API_KEY`, `GEOAPIFY_MAPS_API_KEY` | Use a browser-restricted key for address search. The server uses `GEOAPIFY_MAPS_API_KEY` where configured. |
| Online checkout | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Use matching Razorpay test-mode server credentials and public key ID for local checkout. |
| Partner uploads | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Server-side document and vehicle image uploads. |
| Video KYC | `ZEGO_APP_ID`, `ZEGO_SERVER_SECRET` | Used by the web server to create video-room tokens. |
| AI reply drafts | `GEMINI_API_URL`, `GEMINI_API_KEY` | Server-side Gemini Developer API credentials. Choose an enabled model and keep the endpoint free of credentials. [Gemini setup](ai-chat.md) |

MongoDB change streams need a replica set or sharded cluster. The app can poll for updates when the stream is unavailable. For a local database with MongoDB binaries installed, use your existing MongoDB instance or run a separate development instance. Avoid pointing verification at a production database.

The socket readiness check returns `200` with `{"status":"ok","database":"connected"}` after a successful database ping. It returns `503` when the listener is running but the database is unavailable. The process exits if it cannot connect during startup.

## Verification

```bash
npm --prefix rydex run typecheck
npm --prefix rydex test
npm --prefix socketServer run check
npm --prefix rydex run build
```

- Route tests use local fixtures for booking transitions and Gemini responses. They send no provider requests.
- CI builds and starts the app, starts the socket process against an ephemeral MongoDB service, checks database readiness and verifies unauthenticated booking/chat requests are rejected.
- CI lints the booking and chat paths covered by the tests. `npm --prefix rydex run lint` runs the broader lint report, including legacy warnings and errors outside that scope.
- The build currently initializes the Razorpay SDK while importing routes. CI supplies placeholder constructor values. Real checkout needs valid, matching test credentials.

For a manual local check, use a synthetic rider and an approved test partner. Enter an address pair, list a vehicle, request a ride, accept as the partner, choose the appropriate checkout path, and open chat as each participant. Send a sample message, ask for AI drafts and verify that selecting one only populates the composer. Use test-mode Razorpay or cash and a development MongoDB instance. Keep real identity documents and payment details out of fixtures.
